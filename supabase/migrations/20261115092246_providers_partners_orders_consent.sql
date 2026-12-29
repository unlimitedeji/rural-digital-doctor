-- Applied to Supabase project as migration 20261115092246 (providers_partners_orders_consent).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- ===== Health worker types =====
create type public.provider_type as enum
  ('doctor','pharmacist','nurse','lab_scientist','physiotherapist','psychologist','community_health_worker');
alter table public.doctors
  add column provider_type public.provider_type not null default 'doctor',
  add column licence_body text not null default 'MDCN';

-- ===== Consent =====
alter table public.profiles
  add column consent_version text,
  add column consent_at timestamptz;

create function public.record_consent(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  update public.profiles set consent_version = p_version, consent_at = now() where id = auth.uid();
end $$;
revoke execute on function public.record_consent(text) from public, anon;
grant execute on function public.record_consent(text) to authenticated;

-- ===== Helpers =====
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- ===== Partner pharmacies and labs =====
create table public.partners (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('pharmacy','lab')),
  name text not null,
  address text,
  town text,
  state text,
  phone text,
  licence_number text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.partner_members (
  partner_id uuid not null references public.partners(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (partner_id, user_id)
);
create index partner_members_user_idx on public.partner_members(user_id);

create function private.is_partner_member(p_partner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.partner_members m where m.partner_id = p_partner and m.user_id = auth.uid());
$$;

-- ===== Applications to join (health workers, pharmacies, labs) =====
create type public.application_status as enum ('pending','approved','rejected');
create table public.provider_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('provider','pharmacy','lab')),
  provider_type public.provider_type,
  full_name text not null,
  organisation_name text,
  specialty text,
  licence_body text not null,
  licence_number text not null,
  years_experience int check (years_experience >= 0),
  languages text[] not null default '{}',
  phone text,
  address text,
  town text,
  state text,
  fee_video_kobo int check (fee_video_kobo >= 0),
  fee_audio_kobo int check (fee_audio_kobo >= 0),
  fee_clinic_kobo int check (fee_clinic_kobo >= 0),
  consent_verification boolean not null check (consent_verification),
  status public.application_status not null default 'pending',
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind <> 'provider' or (provider_type is not null and fee_video_kobo is not null
         and fee_audio_kobo is not null and fee_clinic_kobo is not null)),
  check (kind = 'provider' or organisation_name is not null)
);
create unique index provider_applications_one_pending on public.provider_applications(user_id) where status = 'pending';
create index provider_applications_status_idx on public.provider_applications(status, created_at);
create index provider_applications_reviewer_idx on public.provider_applications(reviewed_by);

-- Approve or reject an application. Admin only. Approval creates the listing or the partner.
create function public.review_application(p_application uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.provider_applications%rowtype;
  new_partner uuid;
begin
  if not private.is_admin() then raise exception 'Not allowed'; end if;
  select * into a from public.provider_applications where id = p_application for update;
  if not found then raise exception 'Application not found'; end if;
  if a.status <> 'pending' then raise exception 'Already reviewed'; end if;

  update public.provider_applications
     set status = case when p_approve then 'approved'::public.application_status else 'rejected'::public.application_status end,
         review_note = p_note, reviewed_by = auth.uid(), reviewed_at = now()
   where id = a.id;
  if not p_approve then return; end if;

  if a.kind = 'provider' then
    update public.profiles set role = 'doctor', full_name = a.full_name,
           phone = coalesce(a.phone, phone), town = coalesce(a.town, town), state = coalesce(a.state, state)
     where id = a.user_id;
    insert into public.doctors (id, display_name, specialty, provider_type, licence_body, mdcn_number,
                                languages, years_experience, verified,
                                fee_video_kobo, fee_audio_kobo, fee_clinic_kobo)
    values (a.user_id, a.full_name, coalesce(a.specialty, 'General practice'), a.provider_type, a.licence_body,
            a.licence_number, a.languages, a.years_experience, true,
            a.fee_video_kobo, a.fee_audio_kobo, a.fee_clinic_kobo)
    on conflict (id) do update set display_name = excluded.display_name, specialty = excluded.specialty,
      provider_type = excluded.provider_type, licence_body = excluded.licence_body, mdcn_number = excluded.mdcn_number,
      languages = excluded.languages, years_experience = excluded.years_experience, verified = true,
      fee_video_kobo = excluded.fee_video_kobo, fee_audio_kobo = excluded.fee_audio_kobo,
      fee_clinic_kobo = excluded.fee_clinic_kobo;
  else
    insert into public.partners (kind, name, address, town, state, phone, licence_number)
    values (a.kind, a.organisation_name, a.address, a.town, a.state, a.phone, a.licence_number)
    returning id into new_partner;
    insert into public.partner_members (partner_id, user_id) values (new_partner, a.user_id);
    update public.profiles set role = 'partner' where id = a.user_id and role = 'patient';
  end if;
end $$;
revoke execute on function public.review_application(uuid, boolean, text) from public, anon;
grant execute on function public.review_application(uuid, boolean, text) to authenticated;

-- ===== Lab orders and referrals =====
create type public.lab_order_status as enum ('ordered','sent','sample_taken','result_ready','cancelled');
create table public.lab_orders (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id),
  doctor_id uuid not null references public.doctors(id),
  patient_id uuid not null references public.profiles(id),
  test_name text not null,
  notes text,
  partner_id uuid references public.partners(id),
  status public.lab_order_status not null default 'ordered',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lab_orders_appointment_idx on public.lab_orders(appointment_id);
create index lab_orders_patient_idx on public.lab_orders(patient_id);
create index lab_orders_doctor_idx on public.lab_orders(doctor_id);
create index lab_orders_partner_idx on public.lab_orders(partner_id);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id),
  doctor_id uuid not null references public.doctors(id),
  patient_id uuid not null references public.profiles(id),
  refer_to text not null,
  reason text not null,
  urgency text not null default 'routine' check (urgency in ('routine','soon','urgent')),
  created_at timestamptz not null default now()
);
create index referrals_appointment_idx on public.referrals(appointment_id);
create index referrals_patient_idx on public.referrals(patient_id);
create index referrals_doctor_idx on public.referrals(doctor_id);

-- ===== Prescriptions can go to a partner pharmacy =====
create type public.fulfilment_status as enum ('not_sent','sent','ready','dispensed');
alter table public.prescriptions
  add column partner_id uuid references public.partners(id),
  add column fulfilment_status public.fulfilment_status not null default 'not_sent';
create index prescriptions_partner_idx on public.prescriptions(partner_id);

create function private.is_partner_customer(p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.prescriptions p join public.partner_members m on m.partner_id = p.partner_id
     where p.patient_id = p_patient and m.user_id = auth.uid()
    union all
    select 1 from public.lab_orders l join public.partner_members m on m.partner_id = l.partner_id
     where l.patient_id = p_patient and m.user_id = auth.uid());
$$;

-- Patient sends a prescription or lab order to a partner of the right kind.
create function public.send_to_partner(p_kind text, p_id uuid, p_partner uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); pk text;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select kind into pk from public.partners where id = p_partner and active;
  if pk is null then raise exception 'Partner not found'; end if;
  if p_kind = 'prescription' then
    if pk <> 'pharmacy' then raise exception 'Choose a pharmacy'; end if;
    update public.prescriptions set partner_id = p_partner, fulfilment_status = 'sent'
     where id = p_id and patient_id = uid and fulfilment_status in ('not_sent','sent');
  elsif p_kind = 'lab' then
    if pk <> 'lab' then raise exception 'Choose a lab'; end if;
    update public.lab_orders set partner_id = p_partner, status = 'sent', updated_at = now()
     where id = p_id and patient_id = uid and status in ('ordered','sent');
  else
    raise exception 'Unknown order type';
  end if;
  if not found then raise exception 'Order not found or already being handled'; end if;
end $$;
revoke execute on function public.send_to_partner(text, uuid, uuid) from public, anon;
grant execute on function public.send_to_partner(text, uuid, uuid) to authenticated;

-- Partner moves an order forward.
create function public.partner_update_order(p_kind text, p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_kind = 'prescription' then
    if p_status not in ('ready','dispensed') then raise exception 'That change is not allowed'; end if;
    update public.prescriptions set fulfilment_status = p_status::public.fulfilment_status
     where id = p_id and private.is_partner_member(partner_id)
       and ((fulfilment_status = 'sent' and p_status in ('ready','dispensed'))
         or (fulfilment_status = 'ready' and p_status = 'dispensed'));
  elsif p_kind = 'lab' then
    if p_status not in ('sample_taken','result_ready') then raise exception 'That change is not allowed'; end if;
    update public.lab_orders set status = p_status::public.lab_order_status, updated_at = now()
     where id = p_id and private.is_partner_member(partner_id)
       and ((status = 'sent' and p_status in ('sample_taken','result_ready'))
         or (status = 'sample_taken' and p_status = 'result_ready'));
  else
    raise exception 'Unknown order type';
  end if;
  if not found then raise exception 'Order not found or that change is not allowed'; end if;
end $$;
revoke execute on function public.partner_update_order(text, uuid, text) from public, anon;
grant execute on function public.partner_update_order(text, uuid, text) to authenticated;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- ===== Security =====
alter table public.partners enable row level security;
alter table public.partner_members enable row level security;
alter table public.provider_applications enable row level security;
alter table public.lab_orders enable row level security;
alter table public.referrals enable row level security;
revoke all on public.partners, public.partner_members, public.provider_applications,
              public.lab_orders, public.referrals from anon;

-- Partners: listed to signed-in users; only the server creates or changes them.
revoke insert, update, delete on public.partners, public.partner_members from authenticated;
create policy "active partners are listed" on public.partners for select to authenticated
  using (active or private.is_partner_member(id));
create policy "member sees own membership" on public.partner_members for select to authenticated
  using (user_id = (select auth.uid()));

-- Applications: applicant submits and reads their own; admin reads all; only review_application changes them.
revoke update, delete on public.provider_applications from authenticated;
revoke insert on public.provider_applications from authenticated;
grant insert (user_id, kind, provider_type, full_name, organisation_name, specialty, licence_body, licence_number,
              years_experience, languages, phone, address, town, state,
              fee_video_kobo, fee_audio_kobo, fee_clinic_kobo, consent_verification)
  on public.provider_applications to authenticated;
create policy "applicant submits own" on public.provider_applications for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "applicant or admin reads" on public.provider_applications for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());

-- Lab orders: doctor creates for own visit; patient, doctor and the chosen lab read; status changes only via functions.
revoke update, delete on public.lab_orders from authenticated;
create policy "doctor orders lab test for own visit" on public.lab_orders for insert to authenticated
  with check (doctor_id = (select auth.uid()) and exists (select 1 from public.appointments a
              where a.id = appointment_id and a.doctor_id = (select auth.uid()) and a.patient_id = lab_orders.patient_id));
create policy "parties see lab orders" on public.lab_orders for select to authenticated
  using (patient_id = (select auth.uid()) or doctor_id = (select auth.uid())
         or (partner_id is not null and private.is_partner_member(partner_id)));

-- Referrals: doctor creates for own visit; patient and doctor read.
revoke update, delete on public.referrals from authenticated;
create policy "doctor refers for own visit" on public.referrals for insert to authenticated
  with check (doctor_id = (select auth.uid()) and exists (select 1 from public.appointments a
              where a.id = appointment_id and a.doctor_id = (select auth.uid()) and a.patient_id = referrals.patient_id));
create policy "parties see referrals" on public.referrals for select to authenticated
  using (patient_id = (select auth.uid()) or doctor_id = (select auth.uid()));

-- Prescriptions: the chosen pharmacy can read the prescription and its items; routing changes only via functions.
revoke update, delete on public.prescriptions, public.prescription_items from authenticated;
create policy "pharmacy sees prescriptions sent to it" on public.prescriptions for select to authenticated
  using (partner_id is not null and private.is_partner_member(partner_id));
create policy "pharmacy sees items sent to it" on public.prescription_items for select to authenticated
  using (exists (select 1 from public.prescriptions p where p.id = prescription_id
                 and p.partner_id is not null and private.is_partner_member(p.partner_id)));

-- Partners can see the name and phone of patients who sent them an order.
create policy "partner sees own customers" on public.profiles for select to authenticated
  using (private.is_partner_customer(id));
