"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (error) {
      setError("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
      return;
    }
    router.push("/admin/kitchen");
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-stone-100 px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold text-stone-900">มีไรกิน</h1>
          <p className="mt-1 text-sm text-stone-500">เข้าสู่ระบบพนักงาน</p>
        </div>

        <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
          <input
            type="email"
            inputMode="email"
            placeholder="อีเมล"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-stone-300 px-4 py-3 text-stone-900 outline-none focus:border-emerald-600"
          />
          <input
            type="password"
            placeholder="รหัสผ่าน"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="w-full rounded-lg border border-stone-300 px-4 py-3 text-stone-900 outline-none focus:border-emerald-600"
          />

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            onClick={submit}
            disabled={loading || !email || !password}
            className="w-full rounded-lg bg-emerald-700 py-3 font-semibold text-emerald-50 active:bg-emerald-800 disabled:opacity-60"
          >
            {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </div>
      </div>
    </main>
  );
}