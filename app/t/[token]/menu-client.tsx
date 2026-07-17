"use client";

import { useState, useTransition } from "react";
import type { Category, MenuItem } from "@/lib/types";
import { placeOrder } from "./actions";

type GroupedCategory = Category & { items: MenuItem[] };

type Props = {
  token: string;
  tableNumber: number;
  grouped: GroupedCategory[];
};

const baht = (n: number) => `฿${Number(n).toLocaleString("th-TH")}`;

export default function MenuClient({ token, tableNumber, grouped }: Props) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allItems = grouped.flatMap((g) => g.items);
  const itemById = new Map(allItems.map((i) => [i.id, i]));

  const setQty = (id: string, qty: number) =>
    setCart((c) => {
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });

  const entries = Object.entries(cart);
  const totalCount = entries.reduce((s, [, q]) => s + q, 0);
  const totalPrice = entries.reduce((s, [id, q]) => {
    const item = itemById.get(id);
    return s + (item ? item.price * q : 0);
  }, 0);

  const submit = () => {
    setError(null);
    const lines = entries.map(([id, q]) => ({
      menu_item_id: id,
      quantity: q,
      note: notes[id]?.trim() || undefined,
    }));
    startTransition(async () => {
      const res = await placeOrder(token, lines);
      if (res.ok) {
        setCart({});
        setNotes({});
        setCartOpen(false);
        setDone(true);
      } else {
        setError(res.error);
      }
    });
  };

  // ---------- หน้าสำเร็จ ----------
  if (done) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-stone-50 px-8 text-center">
        <p className="text-5xl">🎉</p>
        <h1 className="text-xl font-semibold text-stone-800">ส่งออเดอร์แล้ว!</h1>
        <p className="text-sm text-stone-500">
          ครัวกำลังเตรียมอาหารให้ โต๊ะ {tableNumber} รอสักครู่นะครับ
        </p>
        <button
          onClick={() => setDone(false)}
          className="mt-2 rounded-full bg-emerald-700 px-6 py-2.5 text-sm font-medium text-emerald-50 active:bg-emerald-800"
        >
          สั่งเพิ่ม
        </button>
      </main>
    );
  }

  // ---------- หน้าเมนู ----------
  return (
    <main className="min-h-dvh bg-stone-50 pb-28 text-stone-900">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-stone-50/90 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-baseline justify-between px-5 py-4">
          <h1 className="text-xl font-semibold tracking-tight">มีไรกิน</h1>
          <span className="rounded-full bg-emerald-700 px-3 py-1 text-sm font-medium text-emerald-50">
            โต๊ะ {tableNumber}
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-lg px-5">
        {grouped.length === 0 && (
          <p className="py-20 text-center text-sm text-stone-400">
            ตอนนี้ยังไม่มีเมนูพร้อมขาย
          </p>
        )}

        {grouped.map((cat) => (
          <section key={cat.id} className="pt-8">
            <h2 className="mb-1 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-emerald-800">
              {cat.name}
              <span className="h-px flex-1 bg-stone-200" />
            </h2>

            <ul>
              {cat.items.map((item) => {
                const qty = cart[item.id] ?? 0;
                return (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-4 border-b border-stone-100 py-4"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-stone-900">{item.name}</p>
                      {item.description && (
                        <p className="mt-0.5 text-sm text-stone-500">
                          {item.description}
                        </p>
                      )}
                      <p className="mt-1 text-sm font-semibold text-emerald-800">
                        {baht(item.price)}
                      </p>
                    </div>

                    {qty === 0 ? (
                      <button
                        onClick={() => setQty(item.id, 1)}
                        aria-label={`เพิ่ม ${item.name}`}
                        className="mt-1 h-9 w-9 shrink-0 rounded-full border border-emerald-700 text-lg font-semibold text-emerald-700 active:bg-emerald-50"
                      >
                        +
                      </button>
                    ) : (
                      <div className="mt-1 flex shrink-0 items-center gap-3">
                        <button
                          onClick={() => setQty(item.id, qty - 1)}
                          aria-label={`ลด ${item.name}`}
                          className="h-9 w-9 rounded-full border border-stone-300 text-lg font-semibold text-stone-600 active:bg-stone-100"
                        >
                          −
                        </button>
                        <span className="w-5 text-center font-semibold tabular-nums">
                          {qty}
                        </span>
                        <button
                          onClick={() => setQty(item.id, qty + 1)}
                          aria-label={`เพิ่ม ${item.name}`}
                          className="h-9 w-9 rounded-full bg-emerald-700 text-lg font-semibold text-emerald-50 active:bg-emerald-800"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {/* แถบล่าง — แตะเพื่อเปิดตะกร้า */}
      {totalCount > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 backdrop-blur">
          <div className="mx-auto max-w-lg px-5 py-3">
            <button
              onClick={() => setCartOpen(true)}
              className="flex w-full items-center justify-between rounded-xl bg-emerald-700 px-5 py-3.5 font-semibold text-emerald-50 active:bg-emerald-800"
            >
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-sm tabular-nums">
                  {totalCount}
                </span>
                ดูตะกร้า
              </span>
              <span className="tabular-nums">{baht(totalPrice)}</span>
            </button>
          </div>
        </div>
      )}

      {/* ตะกร้า (bottom sheet) */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-black/40"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-2xl bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* หัวตะกร้า */}
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
              <h2 className="text-lg font-semibold text-stone-900">
                ตะกร้า · โต๊ะ {tableNumber}
              </h2>
              <button
                onClick={() => setCartOpen(false)}
                className="text-sm text-stone-400 hover:text-stone-700"
              >
                ปิด
              </button>
            </div>

            {/* รายการในตะกร้า */}
            <div className="flex-1 overflow-y-auto px-5">
              {totalCount === 0 ? (
                <p className="py-16 text-center text-sm text-stone-400">
                  ตะกร้าว่าง เลือกเมนูก่อนนะครับ
                </p>
              ) : (
                entries.map(([id, q]) => {
                  const item = itemById.get(id);
                  if (!item) return null;
                  return (
                    <div
                      key={id}
                      className="border-b border-stone-100 py-4 last:border-0"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-stone-900">
                            {item.name}
                          </p>
                          <p className="text-sm text-stone-500">
                            {baht(item.price)}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            onClick={() => setQty(id, q - 1)}
                            className="h-8 w-8 rounded-full border border-stone-300 text-lg font-semibold text-stone-600 active:bg-stone-100"
                          >
                            −
                          </button>
                          <span className="w-5 text-center font-semibold tabular-nums">
                            {q}
                          </span>
                          <button
                            onClick={() => setQty(id, q + 1)}
                            className="h-8 w-8 rounded-full bg-emerald-700 text-lg font-semibold text-emerald-50 active:bg-emerald-800"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* หมายเหตุรายเมนู */}
                      <input
                        value={notes[id] ?? ""}
                        onChange={(e) =>
                          setNotes((n) => ({ ...n, [id]: e.target.value }))
                        }
                        placeholder="หมายเหตุ เช่น หวานน้อย ไม่ใส่ผัก"
                        className="mt-2 w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                      />
                    </div>
                  );
                })
              )}
            </div>

            {/* สรุป + ยืนยัน */}
            <div className="border-t border-stone-100 px-5 py-4">
              {error && (
                <p className="mb-2 text-center text-sm text-red-600">{error}</p>
              )}
              <div className="mb-3 flex items-center justify-between">
                <span className="text-stone-500">รวมทั้งหมด</span>
                <span className="text-lg font-bold tabular-nums text-stone-900">
                  {baht(totalPrice)}
                </span>
              </div>
              <button
                onClick={submit}
                disabled={isPending || totalCount === 0}
                className="w-full rounded-xl bg-emerald-700 py-3.5 font-semibold text-emerald-50 active:bg-emerald-800 disabled:opacity-60"
              >
                {isPending ? "กำลังส่ง..." : "ยืนยันสั่งอาหาร"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
} 