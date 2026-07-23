"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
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
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  // ความสูงของหัวเว็บ (โลโก้ + แถบหมวด) ใช้เผื่อตอนเลื่อน
  const HEADER_OFFSET = 124;

  // เลื่อนไปหมวดที่กด
  const goToCat = (id: string) => {
    const el = sectionRefs.current[id];
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
    window.scrollTo({ top, behavior: "smooth" });
  };

  // ไฮไลต์หมวดที่กำลังดูอยู่
  useEffect(() => {
    const onScroll = () => {
      let current: string | null = null;
      for (const cat of grouped) {
        const el = sectionRefs.current[cat.id];
        if (!el) continue;
        if (el.getBoundingClientRect().top - HEADER_OFFSET <= 8) current = cat.id;
      }
      setActiveCat(current ?? grouped[0]?.id ?? null);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [grouped]);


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
      <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-cream px-8 text-center">
        <Image
          src="/logo.png"
          alt="มีไรกิน"
          width={150}
          height={165}
          className="w-32"
          priority
        />
        <div>
          <h1 className="font-display text-2xl text-ink">ส่งออเดอร์แล้ว!</h1>
          <p className="mt-2 text-muted">
            ครัวกำลังเตรียมให้ โต๊ะ {tableNumber} รอสักครู่นะครับ
          </p>
        </div>
        <button
          onClick={() => setDone(false)}
          className="rounded-full border-2 border-ink bg-accent px-7 py-3 font-display text-paper shadow-ink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
        >
          สั่งเพิ่ม
        </button>
      </main>
    );
  }

  // ---------- หน้าเมนู ----------
  return (
    <main className="min-h-dvh bg-cream pb-28 text-ink">
      <header className="sticky top-0 z-10 border-b-2 border-ink bg-cream/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-5 py-3">
          <Image
            src="/logo.png"
            alt="มีไรกิน"
            width={100}
            height={110}
            className="h-11 w-auto"
            priority
          />
          <span className="rounded-full border-2 border-ink bg-paper px-4 py-1 font-display text-sm shadow-ink-sm">
            โต๊ะ {tableNumber}
          </span>
        </div>

        {/* แถบหมวดหมู่ — เลื่อนแนวนอน กดเพื่อกระโดด */}
        {grouped.length > 1 && (
          <div className="mx-auto max-w-lg overflow-x-auto px-5 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex w-max gap-2">
              {grouped.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => goToCat(cat.id)}
                  className={`shrink-0 rounded-full border-2 px-4 py-1.5 font-display text-sm transition ${
                    activeCat === cat.id
                      ? "border-ink bg-accent text-paper"
                      : "border-ink/20 bg-paper text-muted"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <div className="mx-auto max-w-lg px-5">
        {grouped.length === 0 && (
          <p className="py-20 text-center text-muted">
            ตอนนี้ยังไม่มีเมนูพร้อมขาย
          </p>
        )}

        {grouped.map((cat) => (
          <section
            key={cat.id}
            ref={(el) => {
              sectionRefs.current[cat.id] = el;
            }}
            className="pt-8"
          >
            <h2 className="mb-3 flex items-center gap-3">
              <span className="rounded-full border-2 border-ink bg-paper px-4 py-1 font-display text-sm shadow-ink-sm">
                {cat.name}
              </span>
              <span className="h-0.5 flex-1 bg-line" />
            </h2>

            <ul className="space-y-3">
              {cat.items.map((item) => {
                const qty = cart[item.id] ?? 0;
                return (
                  <li
                    key={item.id}
                    className={`flex items-start justify-between gap-4 rounded-2xl border-2 bg-paper p-4 transition ${
                      qty > 0
                        ? "border-accent shadow-ink"
                        : "border-ink/15"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-display text-ink">{item.name}</p>
                      {item.description && (
                        <p className="mt-0.5 text-sm text-muted">
                          {item.description}
                        </p>
                      )}
                      <p className="mt-1.5 font-display text-accent">
                        {baht(item.price)}
                      </p>
                    </div>

                    {qty === 0 ? (
                      <button
                        onClick={() => setQty(item.id, 1)}
                        aria-label={`เพิ่ม ${item.name}`}
                        className="mt-1 h-10 w-10 shrink-0 rounded-full border-2 border-ink bg-paper text-xl leading-none shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                      >
                        +
                      </button>
                    ) : (
                      <div className="mt-1 flex shrink-0 items-center gap-2">
                        <button
                          onClick={() => setQty(item.id, qty - 1)}
                          aria-label={`ลด ${item.name}`}
                          className="h-9 w-9 rounded-full border-2 border-ink bg-paper text-xl leading-none active:bg-cream"
                        >
                          −
                        </button>
                        <span className="w-6 text-center font-display tabular-nums">
                          {qty}
                        </span>
                        <button
                          onClick={() => setQty(item.id, qty + 1)}
                          aria-label={`เพิ่ม ${item.name}`}
                          className="h-9 w-9 rounded-full border-2 border-ink bg-accent text-xl leading-none text-paper active:bg-accent-dark"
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
        <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-ink bg-cream/95 backdrop-blur">
          <div className="mx-auto max-w-lg px-5 py-3">
            <button
              onClick={() => setCartOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl border-2 border-ink bg-accent px-5 py-3.5 font-display text-paper shadow-ink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <span className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-paper text-sm tabular-nums text-ink">
                  {totalCount}
                </span>
                ดูตะกร้า
              </span>
              <span className="tabular-nums">{baht(totalPrice)}</span>
            </button>
          </div>
        </div>
      )}

      {/* ตะกร้า */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl border-t-2 border-ink bg-cream"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-line px-5 py-4">
              <h2 className="font-display text-lg text-ink">
                ตะกร้า · โต๊ะ {tableNumber}
              </h2>
              <button
                onClick={() => setCartOpen(false)}
                className="text-sm text-muted hover:text-ink"
              >
                ปิด
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {totalCount === 0 ? (
                <p className="py-16 text-center text-muted">
                  ตะกร้าว่าง เลือกเมนูก่อนนะครับ
                </p>
              ) : (
                entries.map(([id, q]) => {
                  const item = itemById.get(id);
                  if (!item) return null;
                  return (
                    <div
                      key={id}
                      className="rounded-2xl border-2 border-ink/15 bg-paper p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-display text-ink">{item.name}</p>
                          <p className="text-sm text-muted">
                            {baht(item.price)}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            onClick={() => setQty(id, q - 1)}
                            className="h-8 w-8 rounded-full border-2 border-ink bg-paper text-lg leading-none active:bg-cream"
                          >
                            −
                          </button>
                          <span className="w-6 text-center font-display tabular-nums">
                            {q}
                          </span>
                          <button
                            onClick={() => setQty(id, q + 1)}
                            className="h-8 w-8 rounded-full border-2 border-ink bg-accent text-lg leading-none text-paper active:bg-accent-dark"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <input
                        value={notes[id] ?? ""}
                        onChange={(e) =>
                          setNotes((n) => ({ ...n, [id]: e.target.value }))
                        }
                        placeholder="หมายเหตุ เช่น หวานน้อย ไม่ใส่ผัก"
                        className="mt-3 w-full rounded-xl border-2 border-line bg-cream px-3 py-2 text-sm outline-none focus:border-accent"
                      />
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t-2 border-line px-5 py-4">
              {error && (
                <p className="mb-2 text-center text-sm text-accent">{error}</p>
              )}
              <div className="mb-3 flex items-center justify-between">
                <span className="text-muted">รวมทั้งหมด</span>
                <span className="font-display text-xl tabular-nums text-ink">
                  {baht(totalPrice)}
                </span>
              </div>
              <button
                onClick={submit}
                disabled={isPending || totalCount === 0}
                className="w-full rounded-2xl border-2 border-ink bg-accent py-3.5 font-display text-paper shadow-ink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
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