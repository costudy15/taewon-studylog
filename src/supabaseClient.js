import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error(
    "⚠️ Supabase 환경변수가 없습니다. .env 파일(또는 Vercel 환경변수)에 " +
    "VITE_SUPABASE_URL 과 VITE_SUPABASE_ANON_KEY 를 설정하세요."
  );
}

export const supabase = createClient(url || "", key || "");
