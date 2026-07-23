"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Category, MenuItem, Table } from "@/lib/types";

type BillItem = {
  id: string;
  name_snapshot: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  note: string | null;
};
type BillOrder = {
  id: string;
  status: string;
  created_at: string;
  order_items: BillItem[];
};
type OpenSession = {
  id: string;
  table_id: string;
  opened_at: string;
  tables: { table_number: number } | null;
  orders: BillOrder[];
};

const SELECT = `
  id, table_id, opened_at,
  tables ( table_number ),
  orders ( id, status, created_at,
    order_items ( id, name_snapshot, unit_price, quantity, line_total, note )
  )
`;

const baht = (n: number) => `฿${Number(n).toLocaleString("th-TH")}`;
const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  });

const STATUS_LABEL: Record<string, string> = {
  pending: "รอครัวรับ",
  preparing: "กำลังทำ",
  served: "เสิร์ฟแล้ว",
};

// เฉพาะออเดอร์ที่ไม่ถูกยกเลิก
const liveOrders = (s: OpenSession) =>
  (s.orders ?? [])
    .filter((o) => o.status !== "cancelled")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

const total = (s: OpenSession) =>
  liveOrders(s).reduce(
    (sum, o) =>
      sum + o.order_items.reduce((t, it) => t + Number(it.line_total), 0),
    0
  );

const count = (s: OpenSession) =>
  liveOrders(s).reduce(
    (sum, o) => sum + o.order_items.reduce((t, it) => t + it.quantity, 0),
    0
  );

export default function BillsPage() {
  const [sessions, setSessions] = useState<OpenSession[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picker, setPicker] = useState(false); // เปิดหน้าเลือกเมนู
  const [cart, setCart] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [openTablePicker, setOpenTablePicker] = useState(false);

  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchSessions = useCallback(async () => {
    const { data } = await supabase
      .from("sessions")
      .select(SELECT)
      .eq("status", "open")
      .order("opened_at");
    setSessions((data as unknown as OpenSession[]) ?? []);
    setLoading(false);
  }, []);

  const fetchStatic = useCallback(async () => {
    const [{ data: t }, { data: m }, { data: c }] = await Promise.all([
      supabase.from("tables").select("*").order("table_number"),
      supabase
        .from("menu_items")
        .select("*")
        .eq("is_available", true)
        .order("sort_order"),
      supabase.from("categories").select("*").order("sort_order"),
    ]);
    setTables((t as Table[]) ?? []);
    setMenu((m as MenuItem[]) ?? []);
    setCategories((c as Category[]) ?? []);
  }, []);

  const scheduleRefetch = useCallback(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(fetchSessions, 200);
  }, [fetchSessions]);

  useEffect(() => {
    fetchSessions();
    fetchStatic();

    const channel = supabase
      .channel(`bills-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        scheduleRefetch
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_items" },
        scheduleRefetch
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sessions" },
        scheduleRefetch
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchSessions, fetchStatic, scheduleRefetch]);

  const selected = sessions.find((s) => s.id === selectedId) ?? null;
  const openTableIds = new Set(sessions.map((s) => s.table_id));
  const freeTables = tables.filter(
    (t) => t.is_active && !openTableIds.has(t.id)
  );

  // ---------- actions ----------

  // เปิดโต๊ะเอง (ลูกค้าเดินมาสั่งที่เคาน์เตอร์)
  const openTable = async (tableId: string) => {
    setBusy(true);
    const { data } = await supabase
      .from("sessions")
      .insert({ table_id: tableId })
      .select("id")
      .single();
    setBusy(false);
    setOpenTablePicker(false);
    await fetchSessions();
    if (data) {
      setSelectedId(data.id);
      setPicker(true); // เปิดหน้าเลือกเมนูให้เลย
    }
  };

  // เพิ่มรายการเข้าบิล
  const addItems = async () => {
    if (!selected) return;
    const lines = Object.entries(cart);
    if (lines.length === 0) return;
    setBusy(true);

    const { data: order } = await supabase
      .from("orders")
      .insert({ session_id: selected.id })
      .select("id")
      .single();

    if (order) {
      const rows = lines.map(([id, qty]) => {
        const mi = menu.find((m) => m.id === id)!;
        return {
          order_id: order.id,
          menu_item_id: mi.id,
          name_snapshot: mi.name,
          unit_price: mi.price,
          quantity: qty,
        };
      });
      await supabase.from("order_items").insert(rows);
    }

    setCart({});
    setPicker(false);
    setBusy(false);
    fetchSessions();
  };

  // ลบรายการเดี่ยว
  const removeItem = async (orderId: string, itemId: string) => {
    setBusy(true);
    await supabase.from("order_items").delete().eq("id", itemId);
    // ถ้าออเดอร์นั้นไม่เหลือรายการแล้ว ลบออเดอร์ทิ้ง
    const { data: left } = await supabase
      .from("order_items")
      .select("id")
      .eq("order_id", orderId);
    if (!left || left.length === 0) {
      await supabase.from("orders").delete().eq("id", orderId);
    }
    setBusy(false);
    fetchSessions();
  };

  // ยกเลิกทั้งออเดอร์ (รอบนั้น)
  const cancelOrder = async (orderId: string) => {
    if (!confirm("ยกเลิกออเดอร์รอบนี้?")) return;
    setBusy(true);
    await supabase
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", orderId);
    setBusy(false);
    fetchSessions();
  };

  const closeBill = async (s: OpenSession) => {
    const no = s.tables?.table_number ?? "?";
    if (!confirm(`ปิดบิลโต๊ะ ${no} ยอด ${baht(total(s))} ?`)) return;
    setBusy(true);
    await supabase
      .from("sessions")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", s.id);
    setBusy(false);
    setSelectedId(null);
    fetchSessions();
  };

  const setQty = (id: string, qty: number) =>
    setCart((c) => {
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });

  const cartTotal = Object.entries(cart).reduce((s, [id, q]) => {
    const mi = menu.find((m) => m.id === id);
    return s + (mi ? mi.price * q : 0);
  }, 0);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-muted">
        กำลังโหลด...
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-5">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="font-display text-xl">โต๊ะที่เปิดอยู่</h1>
        <button
          onClick={() => setOpenTablePicker(true)}
          className="rounded-full border-2 border-ink bg-accent px-4 py-2 font-display text-sm text-paper shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
        >
          + เปิดโต๊ะ
        </button>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-2xl border-2 border-ink/15 bg-paper p-12 text-center text-muted">
          ยังไม่มีโต๊ะที่เปิดอยู่
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelectedId(s.id)}
              className="rounded-2xl border-2 border-ink/15 bg-paper p-4 text-left transition active:border-ink"
            >
              <div className="flex items-baseline justify-between">
                <span className="font-display text-lg">
                  โต๊ะ {s.tables?.table_number ?? "?"}
                </span>
                <span className="text-xs text-muted">{hhmm(s.opened_at)}</span>
              </div>
              <p className="mt-2 text-sm text-muted">{count(s)} รายการ</p>
              <p className="font-display text-xl text-accent">{baht(total(s))}</p>
            </button>
          ))}
        </div>
      )}

      {/* ---------- เลือกโต๊ะที่จะเปิด ---------- */}
      {openTablePicker && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40 sm:items-center"
          onClick={() => setOpenTablePicker(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border-t-2 border-ink bg-cream p-5 sm:rounded-3xl sm:border-2"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-4 font-display text-lg">เปิดโต๊ะใหม่</h2>
            {freeTables.length === 0 ? (
              <p className="py-6 text-center text-muted">
                ทุกโต๊ะเปิดอยู่แล้ว
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-3">
                {freeTables.map((t) => (
                  <button
                    key={t.id}
                    disabled={busy}
                    onClick={() => openTable(t.id)}
                    className="rounded-2xl border-2 border-ink bg-paper py-4 font-display shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
                  >
                    {t.table_number}
                  </button>
                ))}
              </div>
            )}
            <button
              onClick={() => setOpenTablePicker(false)}
              className="mt-5 w-full rounded-2xl border-2 border-ink/20 bg-paper py-3 font-display text-muted"
            >
              ปิด
            </button>
          </div>
        </div>
      )}

      {/* ---------- รายละเอียดบิล ---------- */}
      {selected && !picker && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40 sm:items-center"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl border-t-2 border-ink bg-cream sm:rounded-3xl sm:border-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-line px-5 py-4">
              <h2 className="font-display text-lg">
                โต๊ะ {selected.tables?.table_number ?? "?"}
              </h2>
              <button
                onClick={() => setSelectedId(null)}
                className="text-sm text-muted hover:text-ink"
              >
                ปิด
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {liveOrders(selected).length === 0 && (
                <p className="py-8 text-center text-muted">
                  ยังไม่มีรายการ กด &ldquo;เพิ่มรายการ&rdquo; ด้านล่าง
                </p>
              )}

              {liveOrders(selected).map((order, idx) => (
                <div
                  key={order.id}
                  className="rounded-2xl border-2 border-ink/15 bg-paper p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-display text-sm text-muted">
                      รอบ {idx + 1} · {hhmm(order.created_at)} ·{" "}
                      {STATUS_LABEL[order.status] ?? order.status}
                    </span>
                    <button
                      onClick={() => cancelOrder(order.id)}
                      disabled={busy}
                      className="shrink-0 text-xs text-accent underline underline-offset-2"
                    >
                      ยกเลิกรอบนี้
                    </button>
                  </div>

                  {order.order_items.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-start justify-between gap-2 border-t border-line py-2 first:border-0"
                    >
                      <div className="min-w-0">
                        <span className="font-display text-accent">
                          {it.quantity}×
                        </span>{" "}
                        {it.name_snapshot}
                        {it.note && (
                          <span className="block text-sm text-muted">
                            — {it.note}
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="tabular-nums text-muted">
                          {baht(Number(it.line_total))}
                        </span>
                        <button
                          onClick={() => removeItem(order.id, it.id)}
                          disabled={busy}
                          aria-label="ลบรายการ"
                          className="h-7 w-7 rounded-full border-2 border-ink/20 text-muted active:border-ink active:text-ink"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t-2 border-line px-5 py-4">
              <button
                onClick={() => {
                  setCart({});
                  setPicker(true);
                }}
                className="w-full rounded-2xl border-2 border-ink bg-paper py-3 font-display shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                + เพิ่มรายการ
              </button>

              <div className="flex items-center justify-between">
                <span className="text-muted">ยอดรวม</span>
                <span className="font-display text-2xl tabular-nums">
                  {baht(total(selected))}
                </span>
              </div>

              <button
                onClick={() => closeBill(selected)}
                disabled={busy}
                className="w-full rounded-2xl border-2 border-ink bg-accent py-3.5 font-display text-paper shadow-ink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
              >
                {busy ? "กำลังทำ..." : "รับเงินแล้ว · ปิดบิล"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- เลือกเมนูเพิ่มเข้าบิล ---------- */}
      {selected && picker && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40 sm:items-center">
          <div className="flex max-h-[88vh] w-full max-w-md flex-col rounded-t-3xl border-t-2 border-ink bg-cream sm:rounded-3xl sm:border-2">
            <div className="flex items-center justify-between border-b-2 border-line px-5 py-4">
              <h2 className="font-display text-lg">
                เพิ่มรายการ · โต๊ะ {selected.tables?.table_number ?? "?"}
              </h2>
              <button
                onClick={() => {
                  setPicker(false);
                  setCart({});
                }}
                className="text-sm text-muted hover:text-ink"
              >
                ยกเลิก
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5">
              {categories.map((cat) => {
                const items = menu.filter((m) => m.category_id === cat.id);
                if (items.length === 0) return null;
                return (
                  <section key={cat.id} className="pt-4">
                    <h3 className="mb-2 font-display text-sm text-muted">
                      {cat.name}
                    </h3>
                    <ul className="space-y-2">
                      {items.map((item) => {
                        const qty = cart[item.id] ?? 0;
                        return (
                          <li
                            key={item.id}
                            className={`flex items-center justify-between gap-3 rounded-xl border-2 bg-paper px-3 py-2.5 ${
                              qty > 0 ? "border-accent" : "border-ink/10"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-display text-sm">
                                {item.name}
                              </p>
                              <p className="text-sm text-muted">
                                {baht(item.price)}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {qty > 0 && (
                                <>
                                  <button
                                    onClick={() => setQty(item.id, qty - 1)}
                                    className="h-8 w-8 rounded-full border-2 border-ink bg-paper text-lg leading-none"
                                  >
                                    −
                                  </button>
                                  <span className="w-5 text-center font-display tabular-nums">
                                    {qty}
                                  </span>
                                </>
                              )}
                              <button
                                onClick={() => setQty(item.id, qty + 1)}
                                className="h-8 w-8 rounded-full border-2 border-ink bg-accent text-lg leading-none text-paper"
                              >
                                +
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
              <div className="h-4" />
            </div>

            <div className="border-t-2 border-line px-5 py-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-muted">เพิ่มทั้งหมด</span>
                <span className="font-display text-xl tabular-nums">
                  {baht(cartTotal)}
                </span>
              </div>
              <button
                onClick={addItems}
                disabled={busy || Object.keys(cart).length === 0}
                className="w-full rounded-2xl border-2 border-ink bg-accent py-3.5 font-display text-paper shadow-ink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
              >
                {busy ? "กำลังเพิ่ม..." : "เพิ่มเข้าบิล · ส่งเข้าครัว"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}