-- ============================================================
--  코스터디 학습 일지 - Supabase 테이블 생성
--  Supabase 대시보드 > SQL Editor 에 붙여넣고 RUN 하세요.
-- ============================================================

-- 학습 일지 데이터를 하나의 JSON 행에 저장 (학생 1명 기준)
create table if not exists public.study_log (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- RLS(행 수준 보안) 활성화
alter table public.study_log enable row level security;

-- 기존 정책 정리 후 재생성
drop policy if exists "allow read"   on public.study_log;
drop policy if exists "allow insert" on public.study_log;
drop policy if exists "allow update" on public.study_log;

-- 로그인 없이 사용하는 소규모 내부용 앱이므로 익명 읽기/쓰기를 허용합니다.
-- (보안을 강화하려면 Supabase Auth 도입 후 정책을 좁히세요.)
create policy "allow read"   on public.study_log for select using (true);
create policy "allow insert" on public.study_log for insert with check (true);
create policy "allow update" on public.study_log for update using (true) with check (true);
