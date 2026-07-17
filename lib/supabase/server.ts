import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Client ฝั่ง server ที่ใช้ service_role key
 * → bypass RLS ได้ (มีสิทธิ์เต็ม)
 *
 * ⚠️ ห้าม import ไฟล์นี้ใน Client Component เด็ดขาด
 * ใช้ได้เฉพาะใน Server Component / Server Action / Route Handler
 */
export function createServerClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    }
  );
}
