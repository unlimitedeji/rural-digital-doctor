-- Health hubs (the user-facing name for kiosks): a hub operator can, for the ONE patient checked in
-- on their tablet right now, register them (if they have no phone or email), record vital signs,
-- start a consultation, take cash or a sponsor, and upload test results. Nothing else.
-- Every hub function goes through private.kiosk_can_act(patient), which needs two-step sign-in,
-- an approved hub, and a live check-in session for that patient on that hub.

-- Who did what at a hub.
alter table public.appointments add column if not exists kiosk_id uuid references public.kiosks(id);
alter table public.appointments add column if not exists booked_by uuid references public.profiles(id);
alter table public.vitals add column if not exists recorded_by uuid references public.profiles(id);
alter table public.profiles add column if not exists consent_witness uuid references public.profiles(id);
alter table public.profiles add column if not exists registered_at_kiosk uuid references public.kiosks(id);

-- Receipts for cash and sponsored visits.
create table if not exists public.hub_receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_no text not null unique,
  kiosk_id uuid not null references public.kiosks(id),
  operator_id uuid not null references public.profiles(id),
  patient_id uuid not null references public.profiles(id),
  appointment_id uuid not null references public.appointments(id),
  payment_id uuid references public.payments(id),
  amount_kobo integer not null check (amount_kobo >= 0),
  method text not null check (method in ('cash', 'sponsored')),
  sponsor text check (sponsor is null or length(sponsor) <= 120),
  created_at timestamptz not null default now()
);
create index if not exists hub_receipts_kiosk_day on public.hub_receipts (kiosk_id, created_at desc);
alter table public.hub_receipts enable row level security;
create policy "hub sees own receipts" on public.hub_receipts for select to authenticated
  using (private.is_kiosk_operator() and kiosk_id = private.my_kiosk());
create policy "patient sees own receipts" on public.hub_receipts for select to authenticated
  using (patient_id = (select auth.uid()));
create policy "admin sees receipts" on public.hub_receipts for select to authenticated
  using (private.is_admin());
revoke all on public.hub_receipts from anon;
revoke insert, update, delete on public.hub_receipts from authenticated;
grant select on public.hub_receipts to authenticated;

-- Registration rate limit.
create table if not exists private.hub_registrations (
  id bigint generated always as identity primary key,
  operator_id uuid not null,
  patient_id uuid not null,
  at timestamptz not null default now()
);
alter table private.hub_registrations enable row level security;

-- Helpers.
create or replace function private.session_patient(p_session uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select s.patient_id from public.kiosk_sessions s
   where s.id = p_session and s.operator_id = (select auth.uid()) and s.kiosk_id = private.my_kiosk()
     and s.ended_at is null and s.expires_at > now()
     and private.is_kiosk_operator();
$$;

create or replace function private.new_landu_number()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v text; b bytea; i int; n int := 0;
begin
  loop
    b := extensions.gen_random_bytes(6); v := 'LD-';
    for i in 0..5 loop v := v || substr(alphabet, (get_byte(b, i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from public.profiles p where p.landu_number = v);
    n := n + 1; if n > 20 then raise exception 'Could not make a card number'; end if;
  end loop;
  return v;
end $$;

-- Dashboard numbers for this hub, today.
create or replace function public.hub_dashboard()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare k uuid := private.my_kiosk(); day_start timestamptz := date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
begin
  if not private.is_kiosk_operator() then raise exception 'Hub work needs two-step sign-in'; end if;
  return jsonb_build_object(
    'hub', (select jsonb_build_object('name', h.name, 'town', h.town, 'state', h.state, 'active', h.active) from public.kiosks h where h.id = k),
    'waiting', (select count(*) from public.kiosk_sessions s where s.kiosk_id = k and s.ended_at is null and s.expires_at > now()),
    'completed', (select count(*) from public.kiosk_sessions s where s.kiosk_id = k and s.started_at >= day_start and (s.ended_at is not null or s.expires_at <= now())),
    'doctors_available', (select count(*) from public.doctors d where d.verified and d.accepting_now),
    'cash_kobo', (select coalesce(sum(r.amount_kobo), 0) from public.hub_receipts r where r.kiosk_id = k and r.method = 'cash' and r.created_at >= day_start),
    'receipts', (select count(*) from public.hub_receipts r where r.kiosk_id = k and r.created_at >= day_start)
  );
end $$;

-- Vital signs for the checked-in patient.
create or replace function public.hub_record_vitals(p_session uuid, p_kind public.vital_kind, p_value_1 numeric, p_value_2 numeric default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_patient uuid := private.session_patient(p_session); vid uuid;
begin
  if v_patient is null then raise exception 'Check the patient in first'; end if;
  if p_value_1 is null or p_value_1 <= 0 or p_value_1 > 1000 or (p_value_2 is not null and (p_value_2 <= 0 or p_value_2 > 1000)) then
    raise exception 'That reading looks wrong. Check it and try again.';
  end if;
  insert into public.vitals (patient_id, kind, value_1, value_2, note, measured_at, recorded_by)
  values (v_patient, p_kind, p_value_1, p_value_2, left(nullif(btrim(p_note), ''), 300), now(), auth.uid())
  returning id into vid;
  return vid;
end $$;

-- Start a consultation now (or at a chosen time) with a doctor, for the checked-in patient.
create or replace function public.hub_book_visit(p_session uuid, p_doctor uuid, p_mode public.visit_mode, p_starts_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_patient uuid := private.session_patient(p_session); a public.appointments%rowtype; v_start timestamptz;
begin
  if v_patient is null then raise exception 'Check the patient in first'; end if;
  if p_mode not in ('video', 'audio') then raise exception 'Hub visits are by video or audio call'; end if;
  v_start := coalesce(p_starts_at, date_trunc('minute', now()) + interval '2 minutes');
  insert into public.appointments (patient_id, doctor_id, mode, starts_at, reason, kiosk_id, booked_by)
  values (v_patient, p_doctor, p_mode, v_start, 'Booked at a LanDu health hub', private.my_kiosk(), auth.uid())
  returning * into a;
  return jsonb_build_object('id', a.id, 'starts_at', a.starts_at, 'fee_kobo', a.fee_kobo, 'status', a.status);
exception when unique_violation then
  raise exception 'That doctor is busy at that time. Choose another doctor or time.';
end $$;

-- Cash or a sponsor pays for a visit booked for the checked-in patient. Returns the receipt.
create or replace function public.hub_take_payment(p_session uuid, p_appointment uuid, p_method text, p_sponsor text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_patient uuid := private.session_patient(p_session); a public.appointments%rowtype; pay uuid; rno text; r public.hub_receipts%rowtype;
begin
  if v_patient is null then raise exception 'Check the patient in first'; end if;
  if p_method not in ('cash', 'sponsored') then raise exception 'Choose cash or sponsored'; end if;
  if p_method = 'sponsored' and nullif(btrim(p_sponsor), '') is null then raise exception 'Name the sponsor'; end if;
  select * into a from public.appointments where id = p_appointment and patient_id = v_patient for update;
  if not found then raise exception 'Visit not found'; end if;
  if a.status <> 'pending_payment' then raise exception 'This visit is not waiting for payment'; end if;
  insert into public.payments (appointment_id, patient_id, amount_kobo, method, status, provider_reference)
  values (a.id, v_patient, a.fee_kobo, case when p_method = 'cash' then 'agent' else 'sponsor' end::public.payment_method, 'held',
          'hub:' || private.my_kiosk()::text)
  returning id into pay;
  rno := 'HB-' || to_char(now() at time zone 'Africa/Lagos', 'YYMMDD') || '-' || upper(encode(extensions.gen_random_bytes(3), 'hex'));
  insert into public.hub_receipts (receipt_no, kiosk_id, operator_id, patient_id, appointment_id, payment_id, amount_kobo, method, sponsor)
  values (rno, private.my_kiosk(), auth.uid(), v_patient, a.id, pay, a.fee_kobo, p_method, left(nullif(btrim(p_sponsor), ''), 120))
  returning * into r;
  update public.appointments set status = 'confirmed' where id = a.id;
  return jsonb_build_object('receipt_no', r.receipt_no, 'amount_kobo', r.amount_kobo, 'method', r.method, 'sponsor', r.sponsor, 'created_at', r.created_at);
end $$;

-- Today's receipts at this hub, for the end-of-day cash count. Shows first names only.
create or replace function public.hub_receipts_today()
returns table (receipt_no text, amount_kobo integer, method text, sponsor text, created_at timestamptz, patient text, operator text)
language sql stable security definer set search_path = '' as $$
  select r.receipt_no, r.amount_kobo, r.method, r.sponsor, r.created_at,
         split_part(p.full_name, ' ', 1), split_part(o.full_name, ' ', 1)
  from public.hub_receipts r
  join public.profiles p on p.id = r.patient_id
  join public.profiles o on o.id = r.operator_id
  where private.is_kiosk_operator() and r.kiosk_id = private.my_kiosk()
    and r.created_at >= date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos'
  order by r.created_at desc;
$$;

-- A test result brought to the hub (paper or a photo), put on the patient's open test order or as a new record.
create or replace function public.hub_add_result(p_session uuid, p_lab_order uuid, p_title text)
returns table (record_id uuid, patient_id uuid) language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_patient uuid := private.session_patient(p_session); o public.lab_orders%rowtype; rid uuid;
begin
  if v_patient is null then raise exception 'Check the patient in first'; end if;
  if p_lab_order is not null then
    select * into o from public.lab_orders where id = p_lab_order and lab_orders.patient_id = v_patient;
    if not found then raise exception 'Test order not found'; end if;
  end if;
  insert into public.records (patient_id, kind, title, facility, lab_order_id, uploaded_by)
  values (v_patient, 'lab', left(coalesce(nullif(btrim(p_title), ''), o.test_name, 'Test result'), 300),
          (select h.name from public.kiosks h where h.id = private.my_kiosk()), null, auth.uid())
  returning id into rid;
  return query select rid, v_patient;
end $$;

create or replace function public.hub_attach_result(p_session uuid, p_record uuid, p_lab_order uuid, p_paths text[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_patient uuid := private.session_patient(p_session); r public.records%rowtype; p text;
begin
  if v_patient is null then raise exception 'Check the patient in first'; end if;
  select * into r from public.records where id = p_record;
  if r.id is null or r.uploaded_by is distinct from auth.uid() or r.patient_id <> v_patient then raise exception 'Not allowed'; end if;
  if r.created_at < now() - interval '1 hour' then raise exception 'Upload took too long. Start again.'; end if;
  foreach p in array coalesce(p_paths, '{}') loop
    if split_part(p, '/', 1) <> v_patient::text or split_part(p, '/', 2) <> r.id::text then raise exception 'Not allowed'; end if;
  end loop;
  if p_lab_order is not null and not exists (select 1 from public.lab_orders o where o.id = p_lab_order and o.patient_id = v_patient) then
    raise exception 'Test order not found';
  end if;
  -- Setting lab_order_id sends it to the ordering doctor (route_result trigger).
  update public.records set storage_paths = p_paths, lab_order_id = p_lab_order where id = r.id;
end $$;

-- Can this hub tablet join this visit's call (as the patient's side)?
create or replace function public.hub_can_call(p_appointment uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.appointments a
                 where a.id = p_appointment and private.kiosk_can_act(a.patient_id));
$$;

-- Used only by the hub-register edge function (service role), after it creates the login-less account.
create or replace function public.hub_finish_registration(
  p_operator uuid, p_patient uuid, p_full_name text, p_date_of_birth date, p_sex text, p_town text, p_state text,
  p_language text, p_pin text, p_consent_version text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_kiosk uuid; v_card text; v_session uuid; v_view jsonb;
begin
  select m.kiosk_id into v_kiosk from public.kiosk_members m join public.kiosks h on h.id = m.kiosk_id
   where m.user_id = p_operator and h.active limit 1;
  if v_kiosk is null then raise exception 'Not a hub operator'; end if;
  if (select count(*) from private.hub_registrations r where r.operator_id = p_operator and r.at > now() - interval '1 day') >= 40 then
    raise exception 'Daily registration limit reached for this hub account';
  end if;
  if p_pin !~ '^\d{4}$' or p_pin in ('0000','1111','2222','3333','4444','5555','6666','7777','8888','9999','1234','4321') then
    raise exception 'Choose a 4-digit PIN that is not easy to guess';
  end if;
  v_card := private.new_landu_number();
  update public.profiles set full_name = left(btrim(p_full_name), 120), date_of_birth = p_date_of_birth,
         sex = p_sex, town = left(nullif(btrim(p_town), ''), 80), state = left(nullif(btrim(p_state), ''), 80),
         language = coalesce(nullif(p_language, ''), 'en'), landu_number = v_card,
         consent_version = p_consent_version, consent_at = now(), consent_witness = p_operator, registered_at_kiosk = v_kiosk
   where id = p_patient;
  insert into private.patient_pins (patient_id, pin_hash, failed, locked_until)
  values (p_patient, private.hash_secret(p_patient::text || ':' || p_pin), 0, null);
  insert into private.hub_registrations (operator_id, patient_id) values (p_operator, p_patient);
  update public.kiosk_sessions s set ended_at = now() where s.operator_id = p_operator and s.ended_at is null and s.expires_at > now();
  insert into public.kiosk_sessions (kiosk_id, operator_id, patient_id, method)
  values (v_kiosk, p_operator, p_patient, 'registered') returning id into v_session;
  select to_jsonb(x) into v_view from private.kiosk_patient_view(v_session) x;
  return v_view;
end $$;

-- Lets the edge function check the caller is a hub operator with two-step sign-in, as that caller.
create or replace function public.hub_whoami()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('operator', private.is_kiosk_operator(), 'kiosk', private.my_kiosk());
$$;

-- Rights.
revoke all on function public.hub_dashboard(), public.hub_record_vitals(uuid, public.vital_kind, numeric, numeric, text),
  public.hub_book_visit(uuid, uuid, public.visit_mode, timestamptz), public.hub_take_payment(uuid, uuid, text, text),
  public.hub_receipts_today(), public.hub_add_result(uuid, uuid, text), public.hub_attach_result(uuid, uuid, uuid, text[]),
  public.hub_can_call(uuid), public.hub_whoami(),
  public.hub_finish_registration(uuid, uuid, text, date, text, text, text, text, text, text) from public, anon;
grant execute on function public.hub_dashboard(), public.hub_record_vitals(uuid, public.vital_kind, numeric, numeric, text),
  public.hub_book_visit(uuid, uuid, public.visit_mode, timestamptz), public.hub_take_payment(uuid, uuid, text, text),
  public.hub_receipts_today(), public.hub_add_result(uuid, uuid, text), public.hub_attach_result(uuid, uuid, uuid, text[]),
  public.hub_can_call(uuid), public.hub_whoami() to authenticated;
revoke all on function public.hub_finish_registration(uuid, uuid, text, date, text, text, text, text, text, text) from authenticated;
grant execute on function public.hub_finish_registration(uuid, uuid, text, date, text, text, text, text, text, text) to service_role;
revoke all on function private.session_patient(uuid), private.new_landu_number() from public, anon, authenticated;

-- The hub tablet may see a visit only while that visit's patient is checked in on it (for the call screen).
create policy "hub sees visit of checked-in patient" on public.appointments for select to authenticated
  using (private.kiosk_can_act(patient_id));

-- In-call chat: the hub tablet speaks for the checked-in patient.
create or replace function private.is_visit_party(p_appointment uuid, p_open_only boolean)
returns boolean language sql stable security definer set search_path = '' as $function$
  select exists (
    select 1 from public.appointments a
    where a.id = p_appointment
      and (a.patient_id = (select auth.uid()) or a.doctor_id = (select auth.uid()) or private.kiosk_can_act(a.patient_id))
      and (not p_open_only or a.status in ('confirmed', 'in_progress')));
$function$;
