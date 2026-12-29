-- Applied to Supabase project as migration 20261213071141 (kiosks_and_checkin).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

create table public.kiosks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  address text check (char_length(address) <= 300),
  town text check (char_length(town) <= 80),
  state text check (char_length(state) <= 80),
  phone text check (char_length(phone) <= 30),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.kiosk_members (
  kiosk_id uuid not null references public.kiosks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (kiosk_id, user_id)
);
create index kiosk_members_user_idx on public.kiosk_members (user_id);
alter table public.kiosks enable row level security;
alter table public.kiosk_members enable row level security;

create or replace function private.my_kiosk() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.kiosk_id from public.kiosk_members m join public.kiosks k on k.id = m.kiosk_id and k.active
  where m.user_id = (select auth.uid()) limit 1;
$$;
create or replace function private.is_kiosk_operator() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2' and private.my_kiosk() is not null;
$$;

create policy "operator or admin reads kiosk" on public.kiosks for select to authenticated
  using (id = private.my_kiosk() or private.is_admin());
create policy "operator reads own membership" on public.kiosk_members for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());
revoke all on public.kiosks, public.kiosk_members from anon, authenticated;
grant select on public.kiosks, public.kiosk_members to authenticated;

alter table public.provider_applications drop constraint if exists provider_applications_kind_check;
alter table public.provider_applications add constraint provider_applications_kind_check
  check (kind = any (array['provider', 'pharmacy', 'lab', 'kiosk']));

create or replace function public.review_application(p_application uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.provider_applications%rowtype; new_partner uuid; new_kiosk uuid;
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
  elsif a.kind = 'kiosk' then
    insert into public.kiosks (name, address, town, state, phone)
    values (a.organisation_name, a.address, a.town, a.state, a.phone)
    returning id into new_kiosk;
    insert into public.kiosk_members (kiosk_id, user_id) values (new_kiosk, a.user_id);
    update public.profiles set role = 'kiosk' where id = a.user_id and role = 'patient';
  else
    insert into public.partners (kind, name, address, town, state, phone, licence_number)
    values (a.kind, a.organisation_name, a.address, a.town, a.state, a.phone, a.licence_number)
    returning id into new_partner;
    insert into public.partner_members (partner_id, user_id) values (new_partner, a.user_id);
    update public.profiles set role = 'partner' where id = a.user_id and role = 'patient';
  end if;
end $$;

alter table public.profiles add column if not exists landu_number text unique
  check (landu_number is null or landu_number ~ '^LD-[A-Z2-9]{6}$');
create table private.patient_pins (
  patient_id uuid primary key references public.profiles(id) on delete cascade,
  pin_hash text not null,
  failed int not null default 0,
  locked_until timestamptz
);
alter table private.patient_pins enable row level security;

create table private.checkin_codes (
  patient_id uuid primary key references public.profiles(id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null
);
alter table private.checkin_codes enable row level security;

create table private.checkin_attempts (
  id bigint generated always as identity primary key,
  operator_id uuid not null,
  at timestamptz not null default now()
);
create index checkin_attempts_idx on private.checkin_attempts (operator_id, at);
alter table private.checkin_attempts enable row level security;

create or replace function private.hash_secret(p text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest('landu-checkin:' || p, 'sha256'), 'hex');
$$;

create or replace function public.my_checkin_code() returns table(code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_code text; v_exp timestamptz := now() + interval '10 minutes'; i int := 0;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from private.checkin_codes c where c.expires_at < now();
  loop
    -- Cryptographically random, not random().
    v_code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000))::text, 6, '0');
    i := i + 1;
    exit when not exists (select 1 from private.checkin_codes c where c.code_hash = private.hash_secret(v_code)) or i > 20;
  end loop;
  insert into private.checkin_codes (patient_id, code_hash, expires_at)
  values (auth.uid(), private.hash_secret(v_code), v_exp)
  on conflict (patient_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at;
  return query select v_code, v_exp;
end $$;

create table public.kiosk_sessions (
  id uuid primary key default gen_random_uuid(),
  kiosk_id uuid not null references public.kiosks(id),
  operator_id uuid not null references auth.users(id),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  method text not null check (method in ('app_code', 'card_pin', 'registered')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours',
  ended_at timestamptz
);
create index kiosk_sessions_operator_idx on public.kiosk_sessions (operator_id, expires_at);
create index kiosk_sessions_patient_idx on public.kiosk_sessions (patient_id, started_at desc);
create index kiosk_sessions_kiosk_idx on public.kiosk_sessions (kiosk_id);
alter table public.kiosk_sessions enable row level security;
create policy "patient, operator or admin reads sessions" on public.kiosk_sessions for select to authenticated
  using (patient_id = (select auth.uid()) or operator_id = (select auth.uid()) or private.is_admin());
revoke all on public.kiosk_sessions from anon, authenticated;
grant select on public.kiosk_sessions to authenticated;

create or replace function private.kiosk_can_act(p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_kiosk_operator() and exists (
    select 1 from public.kiosk_sessions s
    where s.operator_id = (select auth.uid()) and s.patient_id = p_patient
      and s.kiosk_id = private.my_kiosk() and s.ended_at is null and s.expires_at > now());
$$;

create or replace function private.kiosk_patient_view(p_session uuid)
returns table(session_id uuid, patient_id uuid, full_name text, landu_number text, age int, sex text,
              expires_at timestamptz, upcoming jsonb, tests jsonb)
language sql stable security definer set search_path = '' as $$
  select s.id, p.id, p.full_name, p.landu_number,
         case when p.date_of_birth is null then null else extract(year from age(p.date_of_birth))::int end,
         p.sex, s.expires_at,
         coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'starts_at', a.starts_at, 'mode', a.mode,
                     'status', a.status, 'doctor', d.display_name) order by a.starts_at)
                   from public.appointments a join public.doctors d on d.id = a.doctor_id
                   where a.patient_id = p.id and a.status in ('pending_payment', 'confirmed', 'in_progress')
                     and a.ends_at > now() - interval '30 minutes'), '[]'::jsonb),
         coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'test', o.test_name, 'status', o.status,
                     'ordered_at', o.created_at) order by o.created_at desc)
                   from public.lab_orders o
                   where o.patient_id = p.id and o.status in ('ordered', 'sent', 'sample_taken')), '[]'::jsonb)
  from public.kiosk_sessions s join public.profiles p on p.id = s.patient_id
  where s.id = p_session;
$$;

create or replace function public.kiosk_checkin(p_method text, p_code text, p_card text default null)
returns table(session_id uuid, patient_id uuid, full_name text, landu_number text, age int, sex text,
              expires_at timestamptz, upcoming jsonb, tests jsonb)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := auth.uid(); v_kiosk uuid := private.my_kiosk(); v_patient uuid; v_pin private.patient_pins%rowtype;
        v_session uuid; v_code text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g');
begin
  if not private.is_kiosk_operator() then raise exception 'Kiosk work needs two-step sign-in'; end if;
  delete from private.checkin_attempts a where a.at < now() - interval '1 day';
  if (select count(*) from private.checkin_attempts a where a.operator_id = v_uid and a.at > now() - interval '10 minutes') >= 5 then
    raise exception 'Too many wrong tries. Wait 10 minutes.';
  end if;

  if p_method = 'app_code' then
    select c.patient_id into v_patient from private.checkin_codes c
     where c.code_hash = private.hash_secret(v_code) and c.expires_at > now();
    if v_patient is null then
      insert into private.checkin_attempts (operator_id) values (v_uid);
      raise exception 'That code is wrong or has expired. Ask the patient for a new one.';
    end if;
    delete from private.checkin_codes c where c.patient_id = v_patient;
  elsif p_method = 'card_pin' then
    select p.id into v_patient from public.profiles p where p.landu_number = upper(btrim(coalesce(p_card, '')));
    if v_patient is null then
      insert into private.checkin_attempts (operator_id) values (v_uid);
      raise exception 'Card number or PIN is wrong.';
    end if;
    select * into v_pin from private.patient_pins pp where pp.patient_id = v_patient for update;
    if v_pin.patient_id is null then raise exception 'This card has no PIN yet.'; end if;
    if v_pin.locked_until is not null and v_pin.locked_until > now() then
      raise exception 'This card is locked for 30 minutes after wrong PINs.';
    end if;
    if v_pin.pin_hash <> private.hash_secret(v_patient::text || ':' || v_code) then
      insert into private.checkin_attempts (operator_id) values (v_uid);
      update private.patient_pins pp set failed = pp.failed + 1,
             locked_until = case when pp.failed + 1 >= 5 then now() + interval '30 minutes' else null end
       where pp.patient_id = v_patient;
      raise exception 'Card number or PIN is wrong.';
    end if;
    update private.patient_pins pp set failed = 0, locked_until = null where pp.patient_id = v_patient;
  else
    raise exception 'Unknown check-in method';
  end if;

  update public.kiosk_sessions s set ended_at = now()
   where s.operator_id = v_uid and s.ended_at is null and s.expires_at > now();
  insert into public.kiosk_sessions (kiosk_id, operator_id, patient_id, method)
  values (v_kiosk, v_uid, v_patient, p_method) returning id into v_session;
  return query select * from private.kiosk_patient_view(v_session);
end $$;

create or replace function public.kiosk_current()
returns table(session_id uuid, patient_id uuid, full_name text, landu_number text, age int, sex text,
              expires_at timestamptz, upcoming jsonb, tests jsonb)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_session uuid;
begin
  if not private.is_kiosk_operator() then raise exception 'Kiosk work needs two-step sign-in'; end if;
  select s.id into v_session from public.kiosk_sessions s
   where s.operator_id = auth.uid() and s.ended_at is null and s.expires_at > now()
   order by s.started_at desc limit 1;
  if v_session is null then return; end if;
  return query select * from private.kiosk_patient_view(v_session);
end $$;

create or replace function public.kiosk_end_session(p_session uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.kiosk_sessions set ended_at = now()
   where id = p_session and operator_id = auth.uid() and ended_at is null;
end $$;

create or replace function public.my_kiosk_checkins()
returns table(started_at timestamptz, ended_at timestamptz, expires_at timestamptz, kiosk text, town text, method text)
language sql stable security definer set search_path = '' as $$
  select s.started_at, s.ended_at, s.expires_at, k.name, k.town, s.method
  from public.kiosk_sessions s join public.kiosks k on k.id = s.kiosk_id
  where s.patient_id = (select auth.uid())
  order by s.started_at desc limit 30;
$$;

revoke all on function public.my_checkin_code(), public.kiosk_checkin(text, text, text), public.kiosk_current(),
  public.kiosk_end_session(uuid), public.my_kiosk_checkins() from public, anon;
grant execute on function public.my_checkin_code(), public.kiosk_checkin(text, text, text), public.kiosk_current(),
  public.kiosk_end_session(uuid), public.my_kiosk_checkins() to authenticated;
revoke all on function private.kiosk_patient_view(uuid), private.hash_secret(text) from public, anon, authenticated;
grant execute on function private.my_kiosk(), private.is_kiosk_operator(), private.kiosk_can_act(uuid) to authenticated;
