-- Applied to Supabase project as migration 20261113210359 (fix_policy_recursion).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- Appointments and dependents policies referred to each other, which Postgres rejects as recursion.
-- Helper checks live in a private schema (not reachable through the API) and break the cycle.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.owns_dependent(p_dependent uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dependents d where d.id = p_dependent and d.owner_id = auth.uid());
$$;

create function private.is_my_patient(p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.appointments a where a.patient_id = p_patient and a.doctor_id = auth.uid());
$$;

create function private.is_my_dependent_patient(p_dependent uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.appointments a where a.dependent_id = p_dependent and a.doctor_id = auth.uid());
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

drop policy "patient books for self or dependent" on public.appointments;
create policy "patient books for self or dependent" on public.appointments for insert to authenticated
  with check (patient_id = (select auth.uid())
    and (dependent_id is null or private.owns_dependent(dependent_id)));

drop policy "doctor sees dependents booked with them" on public.dependents;
create policy "doctor sees dependents booked with them" on public.dependents for select to authenticated
  using (private.is_my_dependent_patient(id));

drop policy "doctor sees own patients" on public.profiles;
create policy "doctor sees own patients" on public.profiles for select to authenticated
  using (private.is_my_patient(id));
