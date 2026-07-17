"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

const NAV = [
  { href: "/admin/kitchen", label: "ออเดอร์" },
  { href: "/admin/bills", label: "ปิดบิล" },     // ← เพิ่มบรรทัดนี้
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

  // เช็คล็อกอินรวมที่นี่ที่เดียว (ยกเว้นหน้า login)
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

  // หน้า login ไม่ต้องมี nav
  if (isLogin) return <>{children}</>;

  if (!checked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-stone-100 text-stone-400">
        กำลังโหลด...
      </div>
    );
  }

  const logout = async () => {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  };

  return (
    <>
      <nav className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-stone-200 bg-white px-5 py-3">
        <div className="flex items-center gap-6">
          <span className="font-semibold text-stone-900">มีไรกิน</span>
          <div className="flex gap-1">
            {NAV.map((item) => {
              const active =
                pathname === item.href ||
                pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    active
                      ? "rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-medium text-emerald-50"
                      : "rounded-lg px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        <button
          onClick={logout}
          className="text-sm text-stone-500 hover:text-stone-800"
        >
          ออกจากระบบ
        </button>
      </nav>

      {children}
    </>
  );
}