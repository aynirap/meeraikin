import Image from "next/image";

export default function Home() {
  return (
    <main className="min-h-dvh bg-cream text-ink">
      <section className="mx-auto max-w-3xl px-5 py-20 text-center">
        {/* 1. โลโก้ */}
        <Image
          src="/logo.png"
          alt="มีไรกิน"
          width={150}
          height={165}
          className="mx-auto w-32"
        />

        {/* 2. พาดหัว */}
        <h1 className="mt-6 font-display text-4xl">สแกน สั่ง เสิร์ฟ</h1>

        {/* 3. คำอธิบาย */}
        <p className="mx-auto mt-4 max-w-md text-muted">
          สั่งอาหารเองได้จากโต๊ะ ไม่ต้องรอเรียกพนักงาน ไม่ต้องโหลดแอป
        </p>

        {/* 4. ปุ่ม */}
        <button className="mt-8 rounded-2xl border-2 border-ink bg-accent px-8 py-3.5 font-display text-paper shadow-ink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none">
          ดูเมนู
        </button>
      </section>
    </main>
  );
}