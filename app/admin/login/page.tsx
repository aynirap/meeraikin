"use client";

import Image from "next/image";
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
    <main className="flex min-h-dvh items-center justify-center bg-cream px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image
            src="/logo.png"
            alt="มีไรกิน"
            width={150}
            height={165}
            className="w-28"
            priority
          />
          <p className="mt-2 font-display text-muted">เข้าสู่ระบบพนักงาน</p>
        </div>

        <div className="space-y-3 rounded-3xl border-2 border-ink bg-paper p-6 shadow-ink">
          <input
            type="email"
            inputMode="email"
            placeholder="อีเมล"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border-2 border-line bg-cream px-4 py-3 outline-none focus:border-accent"
          />
          <input
            type="password"
            placeholder="รหัสผ่าน"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            className="w-full rounded-xl border-2 border-line bg-cream px-4 py-3 outline-none focus:border-accent"
          />

          {error && <p className="text-sm text-accent">{error}</p>}

          <button
            onClick={submit}
            disabled={loading || !email || !password}
            className="w-full rounded-2xl border-2 border-ink bg-accent py-3 font-display text-paper shadow-ink-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
          >
            {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </div>
      </div>
    </main>
  );
}