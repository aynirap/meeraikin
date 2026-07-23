"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { OrderStatus } from "@/lib/types";

type KitchenOrder = {
  id: string;
  status: OrderStatus;
  created_at: string;
  note: string | null;
  order_items: {
    id: string;
    name_snapshot: string;
    quantity: number;
    note: string | null;
  }[];
  sessions: { tables: { table_number: number } | null } | null;
};

const SELECT = `
  id, status, created_at, note,
  order_items ( id, name_snapshot, quantity, note ),
  sessions!inner ( status, tables ( table_number ) )
`;

function minsAgo(iso: string, now: number) {
  const m = Math.floor((now - new Date(iso).getTime()) / 60000);
  return m <= 0 ? "เพิ่งสั่ง" : `${m} นาที`;
}

export default function KitchenPage() {
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [now, setNow] = useState(Date.now());
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchOrders = useCallback(async () => {
    const { data } = await supabase
      .from("orders")
      .select(SELECT)
      .in("status", ["pending", "preparing"])
      .eq("sessions.status", "open")
      .order("created_at", { ascending: true });
    setOrders((data as unknown as KitchenOrder[]) ?? []);
  }, []);

  const scheduleRefetch = useCallback(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(fetchOrders, 150);
  }, [fetchOrders]);

  useEffect(() => {
    fetchOrders();

    const channel = supabase
      .channel(`kitchen-${Math.random().toString(36).slice(2)}`)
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
      .subscribe();

    const tick = setInterval(() => setNow(Date.now()), 20000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(tick);
    };
  }, [fetchOrders, scheduleRefetch]);

  const advance = async (id: string, to: OrderStatus) => {
    if (to === "served") {
      setOrders((o) => o.filter((x) => x.id !== id));
    } else {
      setOrders((o) => o.map((x) => (x.id === id ? { ...x, status: to } : x)));
    }
    await supabase.from("orders").update({ status: to }).eq("id", id);
  };

  return (
    <main className="p-4">
      <div className="mb-4 flex items-center gap-2 px-1">
        <h1 className="font-display text-xl">ครัว</h1>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span className="h-2 w-2 rounded-full bg-accent" />
          เรียลไทม์
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-ink/20 text-center text-muted">
          <p className="font-display text-lg">ยังไม่มีออเดอร์</p>
          <p className="mt-1 text-sm">รอออเดอร์ใหม่เข้ามา...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {orders.map((order) => {
            const isPending = order.status === "pending";
            return (
              <div
                key={order.id}
                className={`flex flex-col rounded-2xl border-2 bg-paper ${
                  isPending ? "border-accent shadow-ink" : "border-ink/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b-2 border-line px-4 py-3">
                  <span className="font-display text-lg">
                    โต๊ะ {order.sessions?.tables?.table_number ?? "?"}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">
                      {minsAgo(order.created_at, now)}
                    </span>
                    <span
                      className={`rounded-full border-2 px-2.5 py-0.5 font-display text-xs ${
                        isPending
                          ? "border-ink bg-accent text-paper"
                          : "border-ink bg-ink text-paper"
                      }`}
                    >
                      {isPending ? "ใหม่" : "กำลังทำ"}
                    </span>
                  </div>
                </div>

                <ul className="flex-1 space-y-2 px-4 py-3">
                  {order.order_items.map((it) => (
                    <li key={it.id} className="flex gap-2">
                      <span className="font-display tabular-nums text-accent">
                        {it.quantity}×
                      </span>
                      <span>
                        {it.name_snapshot}
                        {it.note && (
                          <span className="block text-sm text-accent">
                            — {it.note}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.note && (
                  <p className="px-4 pb-2 text-sm text-accent">📝 {order.note}</p>
                )}

                <div className="p-3 pt-0">
                  {isPending ? (
                    <button
                      onClick={() => advance(order.id, "preparing")}
                      className="w-full rounded-xl border-2 border-ink bg-accent py-3 font-display text-paper shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                    >
                      รับออเดอร์
                    </button>
                  ) : (
                    <button
                      onClick={() => advance(order.id, "served")}
                      className="w-full rounded-xl border-2 border-ink bg-ink py-3 font-display text-paper active:opacity-80"
                    >
                      เสิร์ฟแล้ว
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}