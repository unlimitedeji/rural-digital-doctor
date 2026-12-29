-- Applied to Supabase project as migration 20261115103841 (health_record_vitals_identity).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- ===== Health record fields on the profile =====
alter table public.profiles
  add column conditions text,
  add column past_surgeries text,
  add column address text,
  add column identity_verified_at timestamptz;
grant update (conditions, past_surgeries, address) on public.profiles to authenticated;

-- ===== Vitals =====
create type public.vital_kind as enum ('blood_pressure','blood_sugar','weight','temperature','pulse');
create table public.vitals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  kind public.vital_kind not null,
  value_1 numeric not null check (value_1 > 0 and value_1 < 1000),
  value_2 numeric check (value_2 > 0 and value_2 < 1000),
  note text,
  measured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check ((kind = 'blood_pressure') = (value_2 is not null))
);
create index vitals_patient_idx on public.vitals(patient_id, kind, measured_at desc);
alter table public.vitals enable row level security;
revoke all on public.vitals from anon;
revoke update on public.vitals from authenticated;
create policy "patient manages own vitals" on public.vitals for all to authenticated
  using (patient_id = (select auth.uid())) with check (patient_id = (select auth.uid()));
create policy "doctor sees own patients vitals" on public.vitals for select to authenticated
  using (private.is_my_patient(patient_id));

-- ===== Identity verification =====
create table public.identity_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  address text not null,
  proof_path text not null,
  selfie_path text not null,
  status public.application_status not null default 'pending',
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index identity_one_pending on public.identity_verifications(user_id) where status = 'pending';
create index identity_status_idx on public.identity_verifications(status, created_at);
create index identity_reviewer_idx on public.identity_verifications(reviewed_by);
alter table public.identity_verifications enable row level security;
revoke all on public.identity_verifications from anon;
revoke insert, update, delete on public.identity_verifications from authenticated;
grant insert (user_id, address, proof_path, selfie_path) on public.identity_verifications to authenticated;
create policy "user submits own" on public.identity_verifications for insert to authenticated
  with check (user_id = (select auth.uid())
    and split_part(proof_path, '/', 1) = (select auth.uid())::text
    and split_part(selfie_path, '/', 1) = (select auth.uid())::text);
create policy "user or admin reads" on public.identity_verifications for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

create function public.review_identity(p_id uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.identity_verifications%rowtype;
begin
  if not private.is_admin() then raise exception 'Not allowed'; end if;
  select * into v from public.identity_verifications where id = p_id for update;
  if not found then raise exception 'Not found'; end if;
  if v.status <> 'pending' then raise exception 'Already reviewed'; end if;
  update public.identity_verifications
     set status = case when p_approve then 'approved'::public.application_status else 'rejected'::public.application_status end,
         review_note = p_note, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id;
  if p_approve then
    update public.profiles set identity_verified_at = now(), address = v.address where id = v.user_id;
  end if;
end $$;
revoke execute on function public.review_identity(uuid, boolean, text) from public, anon;
grant execute on function public.review_identity(uuid, boolean, text) to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- Private storage for ID documents and selfies: owner and admins only.
insert into storage.buckets (id, name, public) values ('identity', 'identity', false);
create policy "owner uploads identity files" on storage.objects for insert to authenticated
  with check (bucket_id = 'identity' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "owner or admin reads identity files" on storage.objects for select to authenticated
  using (bucket_id = 'identity' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin()));
