-- Applied to Supabase project as migration 20261113204413 (initial_schema_v1).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- Rural Digital Doctor: version 1 schema (booking, payment, visits, results and scans, prescriptions)

create type public.user_role as enum ('patient','doctor','admin');
create type public.visit_mode as enum ('video','audio','clinic');
create type public.appointment_status as enum ('pending_payment','confirmed','in_progress','completed','cancelled','no_show');
create type public.payment_status as enum ('pending','held','released','refunded','failed');
create type public.payment_method as enum ('wallet','transfer','ussd','card','agent','sponsor');
create type public.record_kind as enum ('lab','xray','ultrasound','ct','other');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'patient',
  full_name text not null default '',
  phone text,
  language text not null default 'en',
  date_of_birth date,
  sex text check (sex in ('female','male')),
  state text,
  town text,
  allergies text,
  created_at timestamptz not null default now()
);

create table public.dependents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  date_of_birth date,
  sex text check (sex in ('female','male')),
  relationship text,
  allergies text,
  created_at timestamptz not null default now()
);
create index dependents_owner_idx on public.dependents(owner_id);

create table public.doctors (
  id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null,
  specialty text not null,
  bio text,
  languages text[] not null default '{English}',
  years_experience int check (years_experience >= 0),
  mdcn_number text,
  verified boolean not null default false,
  accepting_now boolean not null default false,
  fee_video_kobo int not null check (fee_video_kobo >= 0),
  fee_audio_kobo int not null check (fee_audio_kobo >= 0),
  fee_clinic_kobo int not null check (fee_clinic_kobo >= 0),
  slot_minutes int not null default 20 check (slot_minutes in (15,20,30)),
  created_at timestamptz not null default now()
);

create table public.doctor_availability (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time),
  unique (doctor_id, weekday)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id),
  dependent_id uuid references public.dependents(id),
  doctor_id uuid not null references public.doctors(id),
  mode public.visit_mode not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status public.appointment_status not null default 'pending_payment',
  fee_kobo int not null default 0,
  reason text,
  created_at timestamptz not null default now()
);
create index appointments_patient_idx on public.appointments(patient_id, starts_at);
create index appointments_doctor_idx on public.appointments(doctor_id, starts_at);
create index appointments_dependent_idx on public.appointments(dependent_id);
create unique index appointments_no_double_booking on public.appointments(doctor_id, starts_at)
  where status in ('pending_payment','confirmed','in_progress');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id),
  patient_id uuid not null references public.profiles(id),
  amount_kobo int not null check (amount_kobo >= 0),
  method public.payment_method not null,
  status public.payment_status not null default 'pending',
  provider_reference text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_patient_idx on public.payments(patient_id);

create table public.wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance_kobo bigint not null default 0 check (balance_kobo >= 0)
);

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  wallet_user_id uuid not null references public.wallets(user_id) on delete cascade,
  amount_kobo bigint not null,
  description text not null,
  payment_id uuid references public.payments(id),
  created_at timestamptz not null default now()
);
create index wallet_tx_wallet_idx on public.wallet_transactions(wallet_user_id, created_at desc);
create index wallet_tx_payment_idx on public.wallet_transactions(payment_id);

create table public.records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  dependent_id uuid references public.dependents(id),
  kind public.record_kind not null,
  title text not null,
  taken_on date,
  facility text,
  storage_paths text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index records_patient_idx on public.records(patient_id, created_at desc);
create index records_dependent_idx on public.records(dependent_id);

create table public.record_shares (
  record_id uuid not null references public.records(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (record_id, doctor_id)
);
create index record_shares_doctor_idx on public.record_shares(doctor_id);

create table public.record_findings (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.records(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id),
  finding text not null,
  created_at timestamptz not null default now()
);
create index record_findings_record_idx on public.record_findings(record_id);
create index record_findings_doctor_idx on public.record_findings(doctor_id);

create table public.visit_summaries (
  appointment_id uuid primary key references public.appointments(id) on delete cascade,
  patient_summary text not null,
  follow_up_on date,
  created_at timestamptz not null default now()
);

create table public.visit_notes (
  appointment_id uuid primary key references public.appointments(id) on delete cascade,
  notes text not null,
  updated_at timestamptz not null default now()
);

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id),
  doctor_id uuid not null references public.doctors(id),
  patient_id uuid not null references public.profiles(id),
  diagnosis text,
  advice text,
  created_at timestamptz not null default now()
);
create index prescriptions_appointment_idx on public.prescriptions(appointment_id);
create index prescriptions_patient_idx on public.prescriptions(patient_id);
create index prescriptions_doctor_idx on public.prescriptions(doctor_id);

create table public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions(id) on delete cascade,
  medicine text not null,
  instructions text not null,
  days int check (days > 0)
);
create index prescription_items_rx_idx on public.prescription_items(prescription_id);

-- New account: create profile and wallet. Role always starts as patient.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.phone);
  insert into public.wallets (user_id) values (new.id);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Booking: the fee, end time and starting status are set by the server, never by the phone.
create function public.set_appointment_defaults() returns trigger
language plpgsql set search_path = '' as $$
declare d public.doctors%rowtype;
begin
  select * into d from public.doctors where id = new.doctor_id and verified;
  if not found then raise exception 'Doctor not available'; end if;
  new.fee_kobo := case new.mode
    when 'video' then d.fee_video_kobo
    when 'audio' then d.fee_audio_kobo
    else d.fee_clinic_kobo end;
  new.ends_at := new.starts_at + make_interval(mins => d.slot_minutes);
  new.status := 'pending_payment';
  return new;
end $$;
revoke execute on function public.set_appointment_defaults() from public, anon, authenticated;
create trigger appointments_defaults before insert on public.appointments
  for each row execute function public.set_appointment_defaults();

-- Row level security on every table
alter table public.profiles enable row level security;
alter table public.dependents enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_availability enable row level security;
alter table public.appointments enable row level security;
alter table public.payments enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.records enable row level security;
alter table public.record_shares enable row level security;
alter table public.record_findings enable row level security;
alter table public.visit_summaries enable row level security;
alter table public.visit_notes enable row level security;
alter table public.prescriptions enable row level security;
alter table public.prescription_items enable row level security;

-- Nothing is open to signed-out users
revoke all on all tables in schema public from anon;

-- Users cannot change their own role; doctors cannot verify themselves or edit their licence
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, phone, language, date_of_birth, sex, state, town, allergies) on public.profiles to authenticated;
revoke insert, update, delete on public.doctors from authenticated;
grant update (bio, languages, accepting_now, fee_video_kobo, fee_audio_kobo, fee_clinic_kobo, slot_minutes) on public.doctors to authenticated;
-- Money and appointment status change only through the server
revoke insert, update, delete on public.payments, public.wallets, public.wallet_transactions from authenticated;
revoke update, delete on public.appointments from authenticated;

create policy "own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "doctor sees own patients" on public.profiles for select to authenticated
  using (exists (select 1 from public.appointments a
                 where a.patient_id = profiles.id and a.doctor_id = (select auth.uid())));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "manage own dependents" on public.dependents for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "doctor sees dependents booked with them" on public.dependents for select to authenticated
  using (exists (select 1 from public.appointments a
                 where a.dependent_id = dependents.id and a.doctor_id = (select auth.uid())));

create policy "verified doctors are listed" on public.doctors for select to authenticated
  using (verified or id = (select auth.uid()));
create policy "doctor updates own listing" on public.doctors for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "availability is listed" on public.doctor_availability for select to authenticated using (true);
create policy "doctor adds own availability" on public.doctor_availability for insert to authenticated
  with check (doctor_id = (select auth.uid()));
create policy "doctor edits own availability" on public.doctor_availability for update to authenticated
  using (doctor_id = (select auth.uid())) with check (doctor_id = (select auth.uid()));
create policy "doctor removes own availability" on public.doctor_availability for delete to authenticated
  using (doctor_id = (select auth.uid()));

create policy "parties see appointment" on public.appointments for select to authenticated
  using (patient_id = (select auth.uid()) or doctor_id = (select auth.uid()));
create policy "patient books for self or dependent" on public.appointments for insert to authenticated
  with check (patient_id = (select auth.uid())
    and (dependent_id is null or exists (select 1 from public.dependents d
         where d.id = dependent_id and d.owner_id = (select auth.uid()))));

create policy "patient sees own payments" on public.payments for select to authenticated
  using (patient_id = (select auth.uid()));
create policy "own wallet" on public.wallets for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own wallet history" on public.wallet_transactions for select to authenticated
  using (wallet_user_id = (select auth.uid()));

create policy "patient manages own records" on public.records for all to authenticated
  using (patient_id = (select auth.uid())) with check (patient_id = (select auth.uid()));
create policy "doctor sees shared records" on public.records for select to authenticated
  using (exists (select 1 from public.record_shares s
                 where s.record_id = records.id and s.doctor_id = (select auth.uid())));

create policy "patient shares own records" on public.record_shares for insert to authenticated
  with check (exists (select 1 from public.records r
                      where r.id = record_id and r.patient_id = (select auth.uid())));
create policy "patient unshares own records" on public.record_shares for delete to authenticated
  using (exists (select 1 from public.records r
                 where r.id = record_id and r.patient_id = (select auth.uid())));
create policy "parties see shares" on public.record_shares for select to authenticated
  using (doctor_id = (select auth.uid()) or exists (select 1 from public.records r
         where r.id = record_id and r.patient_id = (select auth.uid())));

create policy "doctor writes finding on shared record" on public.record_findings for insert to authenticated
  with check (doctor_id = (select auth.uid()) and exists (select 1 from public.record_shares s
              where s.record_id = record_findings.record_id and s.doctor_id = (select auth.uid())));
create policy "parties see findings" on public.record_findings for select to authenticated
  using (doctor_id = (select auth.uid()) or exists (select 1 from public.records r
         where r.id = record_id and r.patient_id = (select auth.uid())));

create policy "parties see summary" on public.visit_summaries for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = appointment_id
         and (a.patient_id = (select auth.uid()) or a.doctor_id = (select auth.uid()))));
create policy "doctor writes summary" on public.visit_summaries for insert to authenticated
  with check (exists (select 1 from public.appointments a
              where a.id = appointment_id and a.doctor_id = (select auth.uid())));
create policy "doctor edits summary" on public.visit_summaries for update to authenticated
  using (exists (select 1 from public.appointments a
         where a.id = appointment_id and a.doctor_id = (select auth.uid())));

create policy "doctor only notes" on public.visit_notes for all to authenticated
  using (exists (select 1 from public.appointments a
         where a.id = appointment_id and a.doctor_id = (select auth.uid())))
  with check (exists (select 1 from public.appointments a
         where a.id = appointment_id and a.doctor_id = (select auth.uid())));

create policy "parties see prescription" on public.prescriptions for select to authenticated
  using (patient_id = (select auth.uid()) or doctor_id = (select auth.uid()));
create policy "doctor prescribes for own visit" on public.prescriptions for insert to authenticated
  with check (doctor_id = (select auth.uid()) and exists (select 1 from public.appointments a
              where a.id = appointment_id and a.doctor_id = (select auth.uid())
                and a.patient_id = prescriptions.patient_id));

create policy "parties see prescription items" on public.prescription_items for select to authenticated
  using (exists (select 1 from public.prescriptions p where p.id = prescription_id
         and (p.patient_id = (select auth.uid()) or p.doctor_id = (select auth.uid()))));
create policy "doctor adds prescription items" on public.prescription_items for insert to authenticated
  with check (exists (select 1 from public.prescriptions p
              where p.id = prescription_id and p.doctor_id = (select auth.uid())));

-- Private file storage for results and scans: each patient's files sit under a folder named with their id
insert into storage.buckets (id, name, public) values ('records', 'records', false);
create policy "patient reads own record files" on storage.objects for select to authenticated
  using (bucket_id = 'records' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "patient uploads own record files" on storage.objects for insert to authenticated
  with check (bucket_id = 'records' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "patient deletes own record files" on storage.objects for delete to authenticated
  using (bucket_id = 'records' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "doctor reads shared record files" on storage.objects for select to authenticated
  using (bucket_id = 'records' and exists (
    select 1 from public.records r join public.record_shares s on s.record_id = r.id
    where s.doctor_id = (select auth.uid()) and objects.name = any (r.storage_paths)));
