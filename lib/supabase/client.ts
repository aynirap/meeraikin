
import { createClient } from "@supabase/supabase-js";

/**
 * Client ฝั่ง browser ที่ใช้ anon key
 *
 * ใส่ fallback ไว้กัน build พังตอน prerender ถ้า env ยังไม่ถูก inline
 * (ค่าจริงจาก NEXT_PUBLIC_* จะถูกแทนที่ตอน build เมื่อ env ถูกตั้งถูกต้อง)
 */
const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

export const supabase = createClient(url, anonKey);