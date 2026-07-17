import { createServerClient } from "@/lib/supabase/server";
import type { Category, MenuItem } from "@/lib/types";
import MenuClient from "./menu-client";

// ดึงข้อมูลสดทุกครั้ง (เมนู/ของหมด อัปเดตได้ตลอด)
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export default async function MenuPage({ params }: Props) {
  const { token } = await params;
  const supabase = createServerClient();

  // 1) ตรวจ token → หาโต๊ะ
  const { data: table } = await supabase
    .from("tables")
    .select("id, table_number, is_active")
    .eq("token", token)
    .maybeSingle();

  // QR ไม่ถูกต้อง / โต๊ะถูกปิด → หน้าแจ้งเตือนเป็นมิตร
  if (!table || !table.is_active) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-stone-50 px-8 text-center">
        <p className="text-4xl">☕️</p>
        <h1 className="text-lg font-semibold text-stone-800">ไม่พบโต๊ะนี้</h1>
        <p className="text-sm text-stone-500">
          QR code อาจไม่ถูกต้องหรือหมดอายุ ลองสแกนใหม่ที่โต๊ะ
          หรือเรียกพนักงานได้เลยครับ
        </p>
      </main>
    );
  }

  // 2) ดึงหมวด + เมนู (เฉพาะที่ยังมีขาย) พร้อมกัน
  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase
      .from("menu_items")
      .select("*")
      .eq("is_available", true)
      .order("sort_order"),
  ]);

  const cats = (categories ?? []) as Category[];
  const menu = (items ?? []) as MenuItem[];

  // จัดกลุ่มเมนูตามหมวด
  const grouped = cats
    .map((c) => ({ ...c, items: menu.filter((m) => m.category_id === c.id) }))
    .filter((c) => c.items.length > 0);

  return (
    <MenuClient
      token={token}
      tableNumber={table.table_number}
      grouped={grouped}
    />
  );
}