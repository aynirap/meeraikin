"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

const NAV = [
  { href: "/admin/kitchen", label: "ออเดอร์" },
  { href: "/admin/bills", label: "บิล" },
  { href: "/admin/menu", label: "เมนู" },
  { href: "/admin/tables", label: "QR โต๊ะ" },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === "/admin/login";
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (isLogin) {
      setChecked(true);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (!data.session) router.replace("/admin/login");
      else setChecked(true);
    });
    return () => {
      mounted = false;
    };
  }, [isLogin, router]);

  if (isLogin) return <>{children}</>;

  if (!checked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-cream text-muted">
        กำลังโหลด...
      </div>
    );
  }

  const logout = async () => {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  };

  return (
    <div className="min-h-dvh bg-cream">
      <nav className="no-print sticky top-0 z-20 border-b-2 border-ink bg-cream/95 backdrop-blur">
        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-4">
            <Image
              src="/logo.png"
              alt="มีไรกิน"
              width={100}
              height={110}
              className="h-9 w-auto shrink-0"
              priority
            />
            <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {NAV.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`shrink-0 rounded-full border-2 px-3.5 py-1.5 font-display text-sm transition ${
                      active
                        ? "border-ink bg-accent text-paper"
                        : "border-ink/20 bg-paper text-muted hover:border-ink/40"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <button
            onClick={logout}
            className="shrink-0 text-sm text-muted hover:text-ink"
          >
            ออกจากระบบ
          </button>
        </div>
      </nav>

      {children}
    </div>
  );
}