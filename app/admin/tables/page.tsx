"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { supabase } from "@/lib/supabase/client";
import type { Table } from "@/lib/types";

export default function TablesPage() {
  const router = useRouter();
  const [tables, setTables] = useState<Table[]>([]);
  const [qr, setQr] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);

  // URL ฐาน: ใช้จาก env ก่อน ถ้าไม่มีใช้ origin ปัจจุบัน
  const base = (
    process.env.NEXT_PUBLIC_BASE_URL ||
    (typeof window !== "undefined" ? window.location.origin : "")
  ).replace(/\/$/, "");

  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      if (!mounted) return;
      if (!sess.session) {
        router.replace("/admin/login");
        return;
      }
      setReady(true);

      const { data } = await supabase
        .from("tables")
        .select("*")
        .order("table_number");
      const list = (data as Table[]) ?? [];
      if (!mounted) return;
      setTables(list);

      // สร้าง QR ของแต่ละโต๊ะ (ฝั่ง client)
      const pairs = await Promise.all(
        list.map(async (t) => {
          const url = `${base}/t/${t.token}`;
          const dataUrl = await QRCode.toDataURL(url, {
            width: 500,
            margin: 2,
            color: { dark: "#1c1917", light: "#ffffff" },
          });
          return [t.id, dataUrl] as const;
        })
      );
      if (!mounted) return;
      setQr(Object.fromEntries(pairs));
    })();

    return () => {
      mounted = false;
    };
  }, [router, base]);

  const download = (t: Table) => {
    const src = qr[t.id];
    if (!src) return;
    const a = document.createElement("a");
    a.href = src;
    a.download = `meeraikin-table-${t.table_number}.png`;
    a.click();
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
      {/* ซ่อนปุ่มตอนสั่งพิมพ์ */}
      <style>{`@media print { .no-print { display: none !important; } }`}</style>

      <div className="no-print flex justify-end px-5 pt-4">
        <button
            onClick={() => window.print()}
            className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white active:bg-stone-900">
            พิมพ์ทั้งหมด
        </button>
       </div>

      <div className="p-5">
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {tables.map((t) => (
            <div
              key={t.id}
              className="flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-4 text-center shadow-sm"
            >
              <p className="mb-1 text-sm text-stone-400">มีไรกิน</p>
              <p className="mb-3 text-2xl font-bold text-stone-900">
                โต๊ะ {t.table_number}
              </p>

              {qr[t.id] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qr[t.id]}
                  alt={`QR โต๊ะ ${t.table_number}`}
                  className="aspect-square w-full max-w-[180px] rounded-lg"
                />
              ) : (
                <div className="aspect-square w-full max-w-[180px] animate-pulse rounded-lg bg-stone-100" />
              )}

              <p className="mt-2 text-xs text-stone-400">สแกนเพื่อสั่งอาหาร</p>

              <button
                onClick={() => download(t)}
                className="no-print mt-3 w-full rounded-lg bg-emerald-700 py-2 text-sm font-medium text-emerald-50 active:bg-emerald-800"
              >
                ดาวน์โหลด
              </button>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}