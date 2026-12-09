-- Jalankan sekali di Supabase → SQL Editor. Aman diulang.
-- Menghapus tabel lama (scraper, tautan teman, dokumen JSON) lalu membuat tabel relasional.

drop table if exists public.scanned_urls, public.candidates, public.share_bills, public.share_links, public.app_state cascade;
drop view  if exists public.item_detail;
drop table if exists public.item_shares, public.bill_items, public.bill_participants, public.bills, public.friends, public.app_meta cascade;

create table public.friends (
  id        text primary key,
  name      text not null,
  position  int  not null default 0
);

create table public.bills (
  id              text primary key,
  title           text not null,
  bill_date       date not null,
  payer_id        text not null default 'me',            -- 'me' atau friends.id
  mode            text not null check (mode in ('equal','item','manual')),
  tax_type        text not null default 'pct'     check (tax_type      in ('pct','nominal')),
  tax_value       numeric not null default 0,
  service_type    text not null default 'pct'     check (service_type  in ('pct','nominal')),
  service_value   numeric not null default 0,
  discount_type   text not null default 'nominal' check (discount_type in ('pct','nominal')),
  discount_value  numeric not null default 0,
  shipping        int  not null default 0,
  total           int  not null,                          -- rupiah bulat
  position        int  not null default 0
);

-- Siapa saja yang ikut di bill, berapa bagiannya, dan sudah lunas atau belum.
create table public.bill_participants (
  bill_id    text not null references public.bills(id) on delete cascade,
  person_id  text not null,                               -- 'me' atau friends.id
  amount     int  not null,
  paid_at    date,                                        -- null = belum lunas
  position   int  not null default 0,
  primary key (bill_id, person_id)
);

create table public.bill_items (
  id        text primary key,
  bill_id   text not null references public.bills(id) on delete cascade,
  name      text not null,
  price     int  not null,                                -- harga per baris
  discount  int  not null default 0,                      -- potongan khusus item
  qty       int  not null default 1,
  position  int  not null default 0
);

-- Siapa yang makan item itu, dan berapa porsinya.
create table public.item_shares (
  item_id    text not null references public.bill_items(id) on delete cascade,
  person_id  text not null,
  weight     int  not null check (weight > 0),
  primary key (item_id, person_id)
);

create table public.app_meta (
  id          text primary key,
  updated_at  timestamptz not null
);

-- Tampilan mudah dibaca di Table Editor: tanggal, bill, item, harga, dan yang makan.
create view public.item_detail as
select b.bill_date  as tanggal,
       b.title      as bill,
       i.name       as item,
       i.qty,
       i.price,
       i.discount,
       string_agg(coalesce(f.name, case when s.person_id = 'me' then 'Aku' end, s.person_id)
                  || case when s.weight > 1 then ' ×' || s.weight else '' end, ', ') as yang_makan
from public.bill_items i
join public.bills b on b.id = i.bill_id
left join public.item_shares s on s.item_id = i.id
left join public.friends f on f.id = s.person_id
group by b.bill_date, b.title, b.position, i.id, i.name, i.qty, i.price, i.discount, i.position
order by b.bill_date desc, b.position, i.position;

-- Simpan seluruh data secara atomik; menolak bila server lebih baru (konflik).
create or replace function public.save_state(p jsonb, base_rev timestamptz, force boolean default false)
returns jsonb language plpgsql as $$
declare
  cur timestamptz;
  new_rev timestamptz := clock_timestamp();
begin
  select updated_at into cur from public.app_meta where id = 'main' for update;
  if found and not force then
    if cur is distinct from base_rev then
      return jsonb_build_object('conflict', true, 'rev', cur);
    end if;
    if jsonb_array_length(p->'friends') = 0 and jsonb_array_length(p->'bills') = 0
       and ((select count(*) from public.friends) + (select count(*) from public.bills)) > 0 then
      return jsonb_build_object('conflict', true, 'rev', cur, 'reason', 'empty');
    end if;
  end if;

  delete from public.bills where true;
  delete from public.friends where true;

  insert into public.friends (id, name, position)
  select f->>'id', f->>'name', (o - 1)::int
  from jsonb_array_elements(p->'friends') with ordinality as t(f, o);

  insert into public.bills (id, title, bill_date, payer_id, mode, tax_type, tax_value, service_type, service_value,
                            discount_type, discount_value, shipping, total, position)
  select b->>'id', b->>'title', (b->>'date')::date, coalesce(b->>'payer_id', 'me'), b->>'mode',
         b->>'tax_type', (b->>'tax_value')::numeric, b->>'service_type', (b->>'service_value')::numeric,
         b->>'discount_type', (b->>'discount_value')::numeric, (b->>'shipping')::int, (b->>'total')::int, (o - 1)::int
  from jsonb_array_elements(p->'bills') with ordinality as t(b, o);

  insert into public.bill_participants (bill_id, person_id, amount, paid_at, position)
  select b->>'id', pp->>'person_id', (pp->>'amount')::int, nullif(pp->>'paid_at', '')::date, (po - 1)::int
  from jsonb_array_elements(p->'bills') as b,
       jsonb_array_elements(b->'participants') with ordinality as t(pp, po);

  insert into public.bill_items (id, bill_id, name, price, discount, qty, position)
  select it->>'id', b->>'id', it->>'name', (it->>'price')::int, coalesce((it->>'discount')::int, 0),
         coalesce((it->>'qty')::int, 1), (io - 1)::int
  from jsonb_array_elements(p->'bills') as b,
       jsonb_array_elements(b->'items') with ordinality as t(it, io);

  insert into public.item_shares (item_id, person_id, weight)
  select it->>'id', s->>'person_id', (s->>'weight')::int
  from jsonb_array_elements(p->'bills') as b,
       jsonb_array_elements(b->'items') as it,
       jsonb_array_elements(it->'shares') as s
  where (s->>'weight')::int > 0;

  insert into public.app_meta (id, updated_at) values ('main', new_rev)
  on conflict (id) do update set updated_at = excluded.updated_at;

  return jsonb_build_object('rev', new_rev);
end $$;

create or replace function public.load_state()
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'rev', (select updated_at from public.app_meta where id = 'main'),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by position)
                         from public.friends), '[]'::jsonb),
    'bills', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'title', b.title, 'date', b.bill_date, 'payer_id', b.payer_id, 'mode', b.mode,
        'tax_type', b.tax_type, 'tax_value', b.tax_value,
        'service_type', b.service_type, 'service_value', b.service_value,
        'discount_type', b.discount_type, 'discount_value', b.discount_value,
        'shipping', b.shipping, 'total', b.total,
        'participants', coalesce((select jsonb_agg(jsonb_build_object('person_id', pp.person_id, 'amount', pp.amount,
                                                                      'paid_at', pp.paid_at) order by pp.position)
                                  from public.bill_participants pp where pp.bill_id = b.id), '[]'::jsonb),
        'items', coalesce((select jsonb_agg(jsonb_build_object(
                    'id', i.id, 'name', i.name, 'price', i.price, 'discount', i.discount, 'qty', i.qty,
                    'shares', coalesce((select jsonb_agg(jsonb_build_object('person_id', s.person_id, 'weight', s.weight))
                                        from public.item_shares s where s.item_id = i.id), '[]'::jsonb)
                  ) order by i.position) from public.bill_items i where i.bill_id = b.id), '[]'::jsonb)
      ) order by b.position) from public.bills b), '[]'::jsonb)
  )
$$;

-- Hanya server (service role) yang boleh akses.
alter table public.friends           enable row level security;
alter table public.bills             enable row level security;
alter table public.bill_participants enable row level security;
alter table public.bill_items        enable row level security;
alter table public.item_shares       enable row level security;
alter table public.app_meta          enable row level security;

revoke all on public.item_detail from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.friends, public.bills, public.bill_participants,
      public.bill_items, public.item_shares, public.app_meta to service_role;
grant select on public.item_detail to service_role;
grant execute on function public.save_state(jsonb, timestamptz, boolean), public.load_state() to service_role;
