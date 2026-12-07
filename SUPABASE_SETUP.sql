-- Run this SQL once in your Supabase SQL Editor before deploying to Vercel.

create table if not exists public.app_settings (
  id integer primary key default 1 check (id = 1),
  spinner_enabled boolean not null default true,
  allow_public_entry boolean not null default true,
  selected_winner text,
  auto_clear_winner boolean not null default true,
  auto_redirect_enabled boolean not null default false,
  auto_redirect_delay integer not null default 3,
  telegram_url text not null default 'https://t.me/traderrapit1',
  updated_at timestamptz not null default now()
);

insert into public.app_settings (
  id,
  spinner_enabled,
  allow_public_entry,
  selected_winner,
  auto_clear_winner,
  auto_redirect_enabled,
  auto_redirect_delay,
  telegram_url
)
values (
  1,
  true,
  true,
  null,
  true,
  false,
  3,
  'https://t.me/traderrapit1'
)
on conflict (id) do nothing;

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_lower text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_participants_created_at
  on public.participants (created_at desc);

create index if not exists idx_participants_name_lower
  on public.participants (name_lower);

create table if not exists public.spin_history (
  id uuid primary key default gen_random_uuid(),
  winner text not null,
  participant_count integer not null default 0,
  mode text not null default 'random',
  spun_at timestamptz not null default now()
);

create index if not exists idx_spin_history_spun_at
  on public.spin_history (spun_at desc);
