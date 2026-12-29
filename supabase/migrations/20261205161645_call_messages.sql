-- Applied to Supabase project as migration 20261205161645 (call_messages).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- In-call chat. Only the visit's patient and doctor can read or send; sending only while the visit is open.
create table public.call_messages (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users(id),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index call_messages_visit_idx on public.call_messages (appointment_id, created_at);
create index call_messages_sender_idx on public.call_messages (sender_id);
alter table public.call_messages enable row level security;

create or replace function private.is_visit_party(p_appointment uuid, p_open_only boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.appointments a
    where a.id = p_appointment
      and (a.patient_id = (select auth.uid()) or a.doctor_id = (select auth.uid()))
      and (not p_open_only or a.status in ('confirmed', 'in_progress')));
$$;
revoke all on function private.is_visit_party(uuid, boolean) from public, anon;
grant execute on function private.is_visit_party(uuid, boolean) to authenticated;

create policy "visit parties read chat" on public.call_messages for select to authenticated
  using (private.is_visit_party(appointment_id, false));
create policy "visit parties send chat" on public.call_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and private.is_visit_party(appointment_id, true));

revoke all on public.call_messages from anon, authenticated;
grant select on public.call_messages to authenticated;
grant insert (appointment_id, body) on public.call_messages to authenticated;

alter publication supabase_realtime add table public.call_messages;
