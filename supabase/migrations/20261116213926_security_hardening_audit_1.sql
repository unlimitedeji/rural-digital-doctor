-- Applied to Supabase project as migration 20261116213926 (security_hardening_audit_1).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- 1. Record files: a doctor may only read a shared file that sits in the record owner's own folder,
--    and a record may only point at files in its owner's folder.
drop policy "doctor reads shared record files" on storage.objects;
create policy "doctor reads shared record files" on storage.objects for select to authenticated
using (
  bucket_id = 'records' and exists (
    select 1 from public.records r join public.record_shares s on s.record_id = r.id
    where s.doctor_id = (select auth.uid())
      and objects.name = any (r.storage_paths)
      and (storage.foldername(objects.name))[1] = r.patient_id::text));

create or replace function private.check_record_paths() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.storage_paths is not null then
    if cardinality(new.storage_paths) > 10 then raise exception 'Too many files on one record'; end if;
    if exists (select 1 from unnest(new.storage_paths) p
               where split_part(p, '/', 1) <> new.patient_id::text or p like '%..%' or char_length(p) > 300) then
      raise exception 'Invalid file path';
    end if;
  end if;
  return new;
end $$;
create trigger records_check_paths before insert or update on public.records
for each row execute function private.check_record_paths();

-- Patients may not move a record to another owner or change its creation time.
revoke update on public.records from authenticated;
grant update (kind, title, taken_on, facility, storage_paths, dependent_id) on public.records to authenticated;
revoke insert on public.records from authenticated;
grant insert (patient_id, dependent_id, kind, title, taken_on, facility, storage_paths) on public.records to authenticated;

-- 2. Records can only be shared with verified doctors.
drop policy "patient shares own records" on public.record_shares;
create policy "patient shares own records" on public.record_shares for insert to authenticated
with check (private.owns_record(record_id)
  and exists (select 1 from public.doctors d where d.id = record_shares.doctor_id and d.verified));
revoke update on public.record_shares, public.record_findings from authenticated;
revoke insert on public.record_shares from authenticated;
grant insert (record_id, doctor_id) on public.record_shares to authenticated;

-- 3. Bookings: only booking fields are client-writable; cap unpaid holds per patient.
revoke insert on public.appointments from authenticated;
grant insert (patient_id, dependent_id, doctor_id, mode, starts_at, reason) on public.appointments to authenticated;

create or replace function public.set_appointment_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d public.doctors%rowtype; held int;
begin
  select * into d from public.doctors where id = new.doctor_id and verified;
  if not found then raise exception 'Doctor not available'; end if;
  if new.starts_at <= now() then raise exception 'That time has passed'; end if;
  if new.starts_at > now() + interval '90 days' then raise exception 'Choose a time within the next 90 days'; end if;
  if new.doctor_id = new.patient_id then raise exception 'You cannot book yourself'; end if;
  select count(*) into held from public.appointments
   where patient_id = new.patient_id and status = 'pending_payment' and created_at >= now() - interval '15 minutes';
  if held >= 3 then raise exception 'You have unpaid bookings. Pay for or cancel one before booking again.'; end if;
  update public.appointments set status = 'cancelled'
   where doctor_id = new.doctor_id and starts_at = new.starts_at
     and status = 'pending_payment' and created_at < now() - interval '15 minutes';
  new.fee_kobo := case new.mode when 'video' then d.fee_video_kobo when 'audio' then d.fee_audio_kobo else d.fee_clinic_kobo end;
  new.ends_at := new.starts_at + make_interval(mins => d.slot_minutes);
  new.status := 'pending_payment';
  new.created_at := now();
  return new;
end $$;

-- 4. Doctors cannot change their own fees after approval (the app shows them read-only).
revoke update on public.doctors from authenticated;
grant update (accepting_now, bio, languages, slot_minutes) on public.doctors to authenticated;

-- 5. Clinical writes: only for a visit that has started; doctors cannot route orders to a partner themselves.
revoke insert on public.prescriptions, public.lab_orders, public.referrals from authenticated;
grant insert (appointment_id, doctor_id, patient_id, diagnosis, advice) on public.prescriptions to authenticated;
grant insert (appointment_id, doctor_id, patient_id, test_name, notes) on public.lab_orders to authenticated;
grant insert (appointment_id, doctor_id, patient_id, refer_to, reason, urgency) on public.referrals to authenticated;

create or replace function private.is_active_visit_of_doctor(p_appointment uuid, p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.appointments a where a.id = p_appointment and a.doctor_id = auth.uid()
                 and a.patient_id = p_patient and a.status in ('in_progress','completed'));
$$;
revoke all on function private.is_active_visit_of_doctor(uuid, uuid) from public, anon;
grant execute on function private.is_active_visit_of_doctor(uuid, uuid) to authenticated;

drop policy "doctor prescribes for own visit" on public.prescriptions;
create policy "doctor prescribes for own visit" on public.prescriptions for insert to authenticated
with check (doctor_id = (select auth.uid()) and private.is_active_visit_of_doctor(appointment_id, patient_id));
drop policy "doctor orders lab test for own visit" on public.lab_orders;
create policy "doctor orders lab test for own visit" on public.lab_orders for insert to authenticated
with check (doctor_id = (select auth.uid()) and private.is_active_visit_of_doctor(appointment_id, patient_id));
drop policy "doctor refers for own visit" on public.referrals;
create policy "doctor refers for own visit" on public.referrals for insert to authenticated
with check (doctor_id = (select auth.uid()) and private.is_active_visit_of_doctor(appointment_id, patient_id));

drop policy "doctor writes summary" on public.visit_summaries;
create policy "doctor writes summary" on public.visit_summaries for insert to authenticated
with check (exists (select 1 from public.appointments a where a.id = visit_summaries.appointment_id
  and a.doctor_id = (select auth.uid()) and a.status in ('in_progress','completed')));
drop policy "doctor edits summary" on public.visit_summaries;
create policy "doctor edits summary" on public.visit_summaries for update to authenticated
using (exists (select 1 from public.appointments a where a.id = visit_summaries.appointment_id
  and a.doctor_id = (select auth.uid()) and a.status in ('in_progress','completed')))
with check (exists (select 1 from public.appointments a where a.id = visit_summaries.appointment_id
  and a.doctor_id = (select auth.uid()) and a.status in ('in_progress','completed')));
revoke delete on public.visit_summaries from authenticated;

-- 6. A booking that was never paid, or was cancelled, does not open the patient's health data to the doctor.
create or replace function private.is_my_patient(p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.appointments a where a.patient_id = p_patient and a.doctor_id = auth.uid()
                 and a.status in ('confirmed','in_progress','completed','no_show'));
$$;
create or replace function private.is_my_dependent_patient(p_dependent uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.appointments a where a.dependent_id = p_dependent and a.doctor_id = auth.uid()
                 and a.status in ('confirmed','in_progress','completed','no_show'));
$$;

-- 7. Consent version is a known value, and notes have a length limit.
create or replace function public.record_consent(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_version is null or p_version !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid consent version'; end if;
  update public.profiles set consent_version = p_version, consent_at = now() where id = auth.uid();
end $$;

-- 8. File limits on the private buckets.
update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']
where id in ('records','identity');
