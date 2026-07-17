import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Client ฝั่ง browser ที่ใช้ anon key
 * → ถูกจำกัดสิทธิ์ด้วย RLS (อ่านเมนูได้ / subscribe realtime ได้)
 *
 * ใช้ตอนต้องการ realtime ฝั่ง client เช่น จอครัวคอยฟังออเดอร์ใหม่
 */
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
