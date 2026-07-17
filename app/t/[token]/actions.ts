"use server";

import { createServerClient } from "@/lib/supabase/server";

export type CartLine = {
  menu_item_id: string;
  quantity: number;
  note?: string;
};

type Result =
  | { ok: true; orderId: string }
  | { ok: false; error: string };

/**
 * รับออเดอร์จากลูกค้า
 * - validate token ฝั่ง server
 * - ⚠️ ดึงราคาจาก DB ใหม่เสมอ ไม่เชื่อราคาที่ client ส่งมา (กันโกงราคา)
 * - หา session ที่เปิดอยู่ ถ้าไม่มีเปิดใหม่
 * - สร้าง order + order_items (snapshot ชื่อ+ราคา)
 */
export async function placeOrder(
  token: string,
  cart: CartLine[]
): Promise<Result> {
  const supabase = createServerClient();

  // 1) ตรวจ token → หาโต๊ะ
  const { data: table } = await supabase
    .from("tables")
    .select("id, is_active")
    .eq("token", token)
    .maybeSingle();
  if (!table || !table.is_active) {
    return { ok: false, error: "ไม่พบโต๊ะนี้ ลองสแกน QR ใหม่" };
  }

  // 2) ตะกร้าต้องไม่ว่าง
  if (!cart || cart.length === 0) {
    return { ok: false, error: "ยังไม่ได้เลือกอะไรเลย" };
  }

  // 3) ดึงราคา+สถานะจริงจาก DB (ไม่เชื่อ client)
  const ids = cart.map((c) => c.menu_item_id);
  const { data: items } = await supabase
    .from("menu_items")
    .select("id, name, price, is_available")
    .in("id", ids);

  const itemMap = new Map((items ?? []).map((i) => [i.id, i]));

  const lines = [];
  for (const c of cart) {
    const mi = itemMap.get(c.menu_item_id);
    if (!mi || !mi.is_available) {
      return { ok: false, error: "บางเมนูเพิ่งหมด ลองเช็คตะกร้าอีกที" };
    }
    const qty = Math.max(1, Math.floor(c.quantity));
    lines.push({
      menu_item_id: mi.id,
      name_snapshot: mi.name,
      unit_price: mi.price,
      quantity: qty,
      note: c.note?.trim() || null,
    });
  }

  // 4) หา session ที่ยังเปิด หรือเปิดใหม่
  let sessionId: string;
  const { data: openSession } = await supabase
    .from("sessions")
    .select("id")
    .eq("table_id", table.id)
    .eq("status", "open")
    .maybeSingle();

  if (openSession) {
    sessionId = openSession.id;
  } else {
    const { data: created, error } = await supabase
      .from("sessions")
      .insert({ table_id: table.id })
      .select("id")
      .single();
    if (error || !created) {
      return { ok: false, error: "เปิดโต๊ะไม่สำเร็จ ลองใหม่อีกครั้ง" };
    }
    sessionId = created.id;
  }

  // 5) สร้าง order
  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .insert({ session_id: sessionId })
    .select("id")
    .single();
  if (orderErr || !order) {
    return { ok: false, error: "ส่งออเดอร์ไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }

  // 6) ใส่รายการในออเดอร์
  const { error: itemsErr } = await supabase
    .from("order_items")
    .insert(lines.map((l) => ({ ...l, order_id: order.id })));
  if (itemsErr) {
    return { ok: false, error: "บันทึกรายการไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }

  return { ok: true, orderId: order.id };
}