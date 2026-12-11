create table public.student_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null
);
alter table public.student_data enable row level security;
create policy "own row" on public.student_data for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.student_data to authenticated;
revoke all on public.student_data from anon;
