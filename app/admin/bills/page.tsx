"use client";

export const dynamic = "force-dynamic";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";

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
  opened_at: string;
  tables: { table_number: number } | null;
  orders: BillOrder[];
};

const SELECT = `
  id, opened_at,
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

// รวมทุก order_items ในโต๊ะ
const allLines = (s: OpenSession) =>
  s.orders
    .flatMap((o) => o.order_items.map((it) => ({ ...it, at: o.created_at })))
    .sort((a, b) => a.at.localeCompare(b.at));

const total = (s: OpenSession) =>
  s.orders.reduce(
    (sum, o) =>
      sum + o.order_items.reduce((t, it) => t + Number(it.line_total), 0),
    0
  );

const count = (s: OpenSession) =>
  s.orders.reduce(
    (sum, o) => sum + o.order_items.reduce((t, it) => t + it.quantity, 0),
    0
  );

export default function BillsPage() {
  const [sessions, setSessions] = useState<OpenSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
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

  const scheduleRefetch = useCallback(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(fetchSessions, 200);
  }, [fetchSessions]);

  useEffect(() => {
    let mounted = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    fetchSessions();

    channel = supabase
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
      mounted = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [fetchSessions, scheduleRefetch]);

  const selected = sessions.find((s) => s.id === selectedId) ?? null;

  const closeBill = async (s: OpenSession) => {
    const tableNo = s.tables?.table_number ?? "?";
    if (!confirm(`ปิดบิลโต๊ะ ${tableNo} ยอด ${baht(total(s))} ?`)) return;
    setClosing(true);
    await supabase
      .from("sessions")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", s.id);
    setClosing(false);
    setSelectedId(null);
    fetchSessions();
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-stone-400">
        กำลังโหลด...
      </div>
    );
  }

  return (
    <main className="min-h-dvh bg-stone-100">
      <div className="mx-auto max-w-3xl p-5">
        <h1 className="mb-4 text-lg font-semibold text-stone-900">
          ปิดบิล · โต๊ะที่เปิดอยู่
        </h1>

        {sessions.length === 0 ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center text-center text-stone-400">
            <p className="text-4xl">🧾</p>
            <p className="mt-2">ยังไม่มีโต๊ะที่เปิดอยู่</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className="rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm active:bg-stone-50"
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-bold text-stone-900">
                    โต๊ะ {s.tables?.table_number ?? "?"}
                  </span>
                  <span className="text-xs text-stone-400">
                    {hhmm(s.opened_at)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-stone-500">{count(s)} รายการ</p>
                <p className="text-xl font-bold text-emerald-800">
                  {baht(total(s))}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* รายละเอียดบิล */}
      {selected && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl bg-white sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
              <h2 className="text-lg font-semibold text-stone-900">
                โต๊ะ {selected.tables?.table_number ?? "?"}
              </h2>
              <button
                onClick={() => setSelectedId(null)}
                className="text-sm text-stone-400 hover:text-stone-700"
              >
                ปิด
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              {allLines(selected).map((it) => (
                <div
                  key={it.id}
                  className="flex justify-between gap-3 border-b border-stone-100 py-2.5 last:border-0"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-stone-800">
                      <span className="text-emerald-700">{it.quantity}×</span>{" "}
                      {it.name_snapshot}
                    </span>
                    {it.note && (
                      <span className="block text-sm text-amber-600">
                        — {it.note}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 tabular-nums text-stone-600">
                    {baht(Number(it.line_total))}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-stone-100 px-5 py-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-stone-500">ยอดรวม</span>
                <span className="text-2xl font-bold tabular-nums text-stone-900">
                  {baht(total(selected))}
                </span>
              </div>
              <button
                onClick={() => closeBill(selected)}
                disabled={closing}
                className="w-full rounded-xl bg-emerald-700 py-3.5 font-semibold text-emerald-50 active:bg-emerald-800 disabled:opacity-60"
              >
                {closing ? "กำลังปิดบิล..." : "รับเงินแล้ว · ปิดบิล"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}