"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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

// นาทีที่ผ่านมาตั้งแต่สั่ง
function minsAgo(iso: string, now: number) {
  const m = Math.floor((now - new Date(iso).getTime()) / 60000);
  return m <= 0 ? "เพิ่งสั่ง" : `${m} นาที`;
}

export default function KitchenPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(Date.now());
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ดึงออเดอร์ที่ยัง active (pending/preparing) ของโต๊ะที่เปิดอยู่
  const fetchOrders = useCallback(async () => {
    const { data } = await supabase
      .from("orders")
      .select(SELECT)
      .in("status", ["pending", "preparing"])
      .eq("sessions.status", "open")
      .order("created_at", { ascending: true });
    // แก้เป็น
        setOrders((data as unknown as KitchenOrder[]) ?? []);
  }, []);

  // รวบ event หลายอันให้ refetch ครั้งเดียว (กัน order กับ order_items ยิงซ้อน)
  const scheduleRefetch = useCallback(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(fetchOrders, 150);
  }, [fetchOrders]);

  useEffect(() => {
    let mounted = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return; // ← กันรอบแรกของ StrictMode ที่ถูก cleanup ไปแล้ว
      if (!data.session) {
        router.replace("/admin/login");
        return;
      }
      setReady(true);
      fetchOrders();

      // ชื่อ channel ไม่ซ้ำ กันไปเจอตัวที่ subscribe ไปแล้ว
      channel = supabase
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
    };

    init();

    const tick = setInterval(() => setNow(Date.now()), 20000);

    return () => {
      mounted = false;
      if (channel) supabase.removeChannel(channel);
      clearInterval(tick);
    };
  }, [router, fetchOrders, scheduleRefetch]);

  // เปลี่ยนสถานะ
  const advance = async (id: string, to: OrderStatus) => {
    // optimistic: เอาออก/อัปเดตก่อนเลยให้ลื่น
    if (to === "served") {
      setOrders((o) => o.filter((x) => x.id !== id));
    } else {
      setOrders((o) => o.map((x) => (x.id === id ? { ...x, status: to } : x)));
    }
    await supabase.from("orders").update({ status: to }).eq("id", id);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  };

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-stone-100 text-stone-400">
        กำลังโหลด...
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-stone-100">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-3">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-semibold text-stone-900">ครัว · มีไรกิน</h1>
          <span className="flex items-center gap-1.5 text-xs text-stone-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            เรียลไทม์
          </span>
        </div>
        <button
          onClick={logout}
          className="text-sm text-stone-500 hover:text-stone-800"
        >
          ออกจากระบบ
        </button>
      </header>

      <div className="p-4">
        {orders.length === 0 ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center text-center text-stone-400">
            <p className="text-4xl">🍳</p>
            <p className="mt-2">ยังไม่มีออเดอร์ รอออเดอร์ใหม่เข้ามา...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {orders.map((order) => {
              const isPending = order.status === "pending";
              return (
                <div
                  key={order.id}
                  className={`flex flex-col rounded-2xl border bg-white shadow-sm ${
                    isPending ? "border-amber-300" : "border-blue-300"
                  }`}
                >
                  {/* หัวการ์ด */}
                  <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
                    <span className="text-lg font-bold text-stone-900">
                      โต๊ะ {order.sessions?.tables?.table_number ?? "?"}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-stone-400">
                        {minsAgo(order.created_at, now)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          isPending
                            ? "bg-amber-100 text-amber-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {isPending ? "ใหม่" : "กำลังทำ"}
                      </span>
                    </div>
                  </div>

                  {/* รายการ */}
                  <ul className="flex-1 space-y-2 px-4 py-3">
                    {order.order_items.map((it) => (
                      <li key={it.id} className="flex gap-2 text-stone-800">
                        <span className="font-bold tabular-nums text-emerald-700">
                          {it.quantity}×
                        </span>
                        <span>
                          {it.name_snapshot}
                          {it.note && (
                            <span className="block text-sm text-amber-600">
                              — {it.note}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.note && (
                    <p className="px-4 pb-2 text-sm text-amber-700">
                      📝 {order.note}
                    </p>
                  )}

                  {/* ปุ่มเปลี่ยนสถานะ */}
                  <div className="p-3 pt-0">
                    {isPending ? (
                      <button
                        onClick={() => advance(order.id, "preparing")}
                        className="w-full rounded-xl bg-amber-500 py-3 font-semibold text-white active:bg-amber-600"
                      >
                        รับออเดอร์
                      </button>
                    ) : (
                      <button
                        onClick={() => advance(order.id, "served")}
                        className="w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white active:bg-emerald-700"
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
      </div>
    </main>
  );
}