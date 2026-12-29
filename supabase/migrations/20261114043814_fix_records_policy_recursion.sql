-- Applied to Supabase project as migration 20261114043814 (fix_records_policy_recursion).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- Records and record_shares policies referred to each other. Use private helper checks instead.
create function private.owns_record(p_record uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.records r where r.id = p_record and r.patient_id = auth.uid());
$$;

create function private.record_shared_with_me(p_record uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.record_shares s where s.record_id = p_record and s.doctor_id = auth.uid());
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

drop policy "doctor sees shared records" on public.records;
create policy "doctor sees shared records" on public.records for select to authenticated
  using (private.record_shared_with_me(id));

drop policy "patient shares own records" on public.record_shares;
create policy "patient shares own records" on public.record_shares for insert to authenticated
  with check (private.owns_record(record_id));

drop policy "patient unshares own records" on public.record_shares;
create policy "patient unshares own records" on public.record_shares for delete to authenticated
  using (private.owns_record(record_id));

drop policy "parties see shares" on public.record_shares;
create policy "parties see shares" on public.record_shares for select to authenticated
  using (doctor_id = (select auth.uid()) or private.owns_record(record_id));

drop policy "doctor writes finding on shared record" on public.record_findings;
create policy "doctor writes finding on shared record" on public.record_findings for insert to authenticated
  with check (doctor_id = (select auth.uid()) and private.record_shared_with_me(record_id));

drop policy "parties see findings" on public.record_findings;
create policy "parties see findings" on public.record_findings for select to authenticated
  using (doctor_id = (select auth.uid()) or private.owns_record(record_id));
