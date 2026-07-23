"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { supabase } from "@/lib/supabase/client";
import type { Table } from "@/lib/types";

export default function TablesPage() {
  const [tables, setTables] = useState<Table[]>([]);
  const [qr, setQr] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const base = (
    process.env.NEXT_PUBLIC_BASE_URL ||
    (typeof window !== "undefined" ? window.location.origin : "")
  ).replace(/\/$/, "");

  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data } = await supabase
        .from("tables")
        .select("*")
        .order("table_number");
      const list = (data as Table[]) ?? [];
      if (!mounted) return;
      setTables(list);
      setLoading(false);

      const pairs = await Promise.all(
        list.map(async (t) => {
          const url = `${base}/t/${t.token}`;
          const dataUrl = await QRCode.toDataURL(url, {
            width: 500,
            margin: 1,
            color: { dark: "#141414", light: "#ffffff" },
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
  }, [base]);

  const download = (t: Table) => {
    const src = qr[t.id];
    if (!src) return;
    const a = document.createElement("a");
    a.href = src;
    a.download = `meeraikin-table-${t.table_number}.png`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-muted">
        กำลังโหลด...
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-4xl p-5">
      <div className="no-print mb-5 flex items-center justify-between gap-3">
        <h1 className="font-display text-xl">QR โต๊ะ</h1>
        <button
          onClick={() => window.print()}
          className="rounded-full border-2 border-ink bg-paper px-4 py-2 font-display text-sm shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
        >
          พิมพ์ทั้งหมด
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {tables.map((t) => (
          <div
            key={t.id}
            className="flex flex-col items-center rounded-2xl border-2 border-ink bg-paper p-4 text-center"
          >
            <Image
              src="/logo.png"
              alt="มีไรกิน"
              width={100}
              height={110}
              className="h-10 w-auto"
            />
            <p className="mt-2 font-display text-xl">โต๊ะ {t.table_number}</p>

            {qr[t.id] ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={qr[t.id]}
                alt={`QR โต๊ะ ${t.table_number}`}
                className="mt-2 aspect-square w-full max-w-[170px]"
              />
            ) : (
              <div className="mt-2 aspect-square w-full max-w-[170px] animate-pulse rounded-lg bg-line" />
            )}

            <p className="mt-1 font-display text-xs text-muted">
              สแกนเพื่อสั่งอาหาร
            </p>

            <button
              onClick={() => download(t)}
              className="no-print mt-3 w-full rounded-xl border-2 border-ink bg-accent py-2 font-display text-sm text-paper active:opacity-80"
            >
              ดาวน์โหลด
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}