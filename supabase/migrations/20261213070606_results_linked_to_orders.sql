-- Applied to Supabase project as migration 20261213070606 (results_linked_to_orders).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- Phase 1: a test result belongs to the lab order the doctor made, reaches that doctor automatically,
-- and can be uploaded by the patient or by the lab that took the sample.

alter table public.records add column if not exists lab_order_id uuid references public.lab_orders(id) on delete set null;
alter table public.records add column if not exists uploaded_by uuid references auth.users(id) default auth.uid();
create index if not exists records_lab_order_idx on public.records (lab_order_id);
create index if not exists records_uploaded_by_idx on public.records (uploaded_by);

alter table public.record_shares add column if not exists seen_at timestamptz;

grant insert (lab_order_id) on public.records to authenticated;
grant update (lab_order_id) on public.records to authenticated;

-- A result can only be attached to an order for the same patient.
create or replace function private.check_record_order() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.lab_order_id is not null and not exists (
       select 1 from public.lab_orders o where o.id = new.lab_order_id and o.patient_id = new.patient_id) then
    raise exception 'That test order is not yours';
  end if;
  return new;
end $$;
drop trigger if exists records_check_order on public.records;
create trigger records_check_order before insert or update of lab_order_id on public.records
for each row execute function private.check_record_order();

-- Once a result is attached to an order: share it with the ordering doctor, and mark the order "result ready".
create or replace function private.route_result() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.lab_orders%rowtype;
begin
  if new.lab_order_id is null or (tg_op = 'UPDATE' and old.lab_order_id is not distinct from new.lab_order_id) then
    return new;
  end if;
  select * into o from public.lab_orders where id = new.lab_order_id;
  insert into public.record_shares (record_id, doctor_id) values (new.id, o.doctor_id)
    on conflict do nothing;
  update public.lab_orders set status = 'result_ready', updated_at = now()
   where id = o.id and status in ('ordered', 'sent', 'sample_taken');
  return new;
end $$;
drop trigger if exists records_route_result on public.records;
create trigger records_route_result after insert or update of lab_order_id on public.records
for each row execute function private.route_result();

-- Doctors mark a shared result as seen (drives the "Results in" alert).
create policy "doctor marks result seen" on public.record_shares for update to authenticated
  using (doctor_id = (select auth.uid())) with check (doctor_id = (select auth.uid()));
grant update (seen_at) on public.record_shares to authenticated;

-- Labs: create a result record on an order sent to them. Returns the record id; the app uploads the
-- file under <patient>/<record>/ and then attaches it. The lab cannot open the file afterwards.
create or replace function public.partner_add_result(p_lab_order uuid, p_title text) returns table(record_id uuid, patient_id uuid)
language plpgsql security definer set search_path = '' as $$
declare o public.lab_orders%rowtype; rid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into o from public.lab_orders where id = p_lab_order;
  if not found or o.partner_id is null or not private.is_partner_member(o.partner_id) then
    raise exception 'Order not found';
  end if;
  if o.status not in ('sent', 'sample_taken', 'result_ready') then raise exception 'This order is not open'; end if;
  insert into public.records (patient_id, kind, title, facility, lab_order_id, uploaded_by)
  values (o.patient_id, 'lab', left(coalesce(nullif(btrim(p_title), ''), o.test_name), 300),
          (select p.name from public.partners p where p.id = o.partner_id), null, auth.uid())
  returning id into rid;
  return query select rid, o.patient_id;
end $$;

-- Labs: attach the uploaded files, which routes the result to the doctor and patient.
create or replace function public.partner_attach_result(p_record uuid, p_lab_order uuid, p_paths text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.records%rowtype; o public.lab_orders%rowtype;
begin
  select * into r from public.records where id = p_record;
  select * into o from public.lab_orders where id = p_lab_order;
  if r.id is null or o.id is null or r.uploaded_by is distinct from auth.uid()
     or r.patient_id <> o.patient_id or not private.is_partner_member(o.partner_id) then
    raise exception 'Not allowed';
  end if;
  if r.created_at < now() - interval '1 hour' then raise exception 'Upload took too long. Start again.'; end if;
  update public.records set storage_paths = p_paths, lab_order_id = o.id where id = r.id;
end $$;

revoke all on function public.partner_add_result(uuid, text), public.partner_attach_result(uuid, uuid, text[]) from public, anon;
grant execute on function public.partner_add_result(uuid, text), public.partner_attach_result(uuid, uuid, text[]) to authenticated;

-- Storage: a lab may upload into the folder of a result record it created in the last hour. No read access.
create policy "lab uploads result files" on storage.objects for insert to authenticated
with check (
  bucket_id = 'records' and exists (
    select 1 from public.records r
    where r.uploaded_by = (select auth.uid())
      and r.patient_id::text = (storage.foldername(objects.name))[1]
      and r.id::text = (storage.foldername(objects.name))[2]
      and r.created_at > now() - interval '1 hour'));
