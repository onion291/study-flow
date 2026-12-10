create table if not exists public.manual_plan_dates (
  user_id uuid not null default auth.uid(),
  date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.manual_plan_dates enable row level security;

drop policy if exists "own manual plan dates" on public.manual_plan_dates;
create policy "own manual plan dates"
  on public.manual_plan_dates
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.manual_plan_dates to authenticated;
