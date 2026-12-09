-- Jalankan sekali di Supabase → SQL Editor.
-- Menghapus semua tabel lama (scraper) lalu membuat tabel untuk tautan teman.

drop table if exists public.scanned_urls cascade;
drop table if exists public.candidates cascade;

-- Fitur tautan teman dihapus.
drop table if exists public.share_bills cascade;
drop table if exists public.share_links cascade;

-- Seluruh data aplikasi (teman, bill, tautan) disimpan sebagai satu dokumen.
create table if not exists public.app_state (
  id          text primary key,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.app_state enable row level security;
grant select, insert, update, delete on public.app_state to service_role;
