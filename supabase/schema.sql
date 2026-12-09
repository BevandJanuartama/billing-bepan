-- Jalankan sekali di Supabase → SQL Editor.
-- Menghapus semua tabel lama (scraper) lalu membuat tabel untuk tautan teman.

drop table if exists public.scanned_urls cascade;
drop table if exists public.candidates cascade;

create table if not exists public.share_links (
  friend_id   text primary key,
  name        text not null,
  token       text not null unique,
  revoked     boolean not null default false,
  updated_at  timestamptz not null default now()
);

create table if not exists public.share_bills (
  friend_id  text not null references public.share_links(friend_id) on delete cascade,
  bill_id    text not null,
  title      text not null,
  bill_date  date not null,
  amount     integer not null,
  paid       boolean not null default false,
  lines      jsonb not null default '[]',
  primary key (friend_id, bill_id)
);

-- Hanya server (service role) yang boleh baca/tulis. Tanpa policy = anon ditolak.
alter table public.share_links enable row level security;
alter table public.share_bills enable row level security;

-- Supabase baru tidak memberi hak akses otomatis; beri hanya ke service_role.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.share_links, public.share_bills to service_role;
