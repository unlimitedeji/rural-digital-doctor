-- Admin console (spec part E). Every admin action goes through a function that needs an admin
-- with two-step sign-in (private.is_admin) and is written to the admin audit log.
-- Admins see operational data (names, contacts, dates, money, status) but never clinical
-- content: no records, notes, vitals, diagnoses or referral reasons.

-- Settings: platform commission on doctor fees.
create table if not exists public.platform_settings (
  id boolean primary key default true check (id),
  commission_percent numeric(5,2) not null default 0 check (commission_percent between 0 and 50),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);
insert into public.platform_settings (id) values (true) on conflict do nothing;
alter table public.platform_settings enable row level security;
create policy "admin reads settings" on public.platform_settings for select to authenticated using (private.is_admin());
revoke all on public.platform_settings from anon;
revoke insert, update, delete on public.platform_settings from authenticated;

-- Audit log of admin actions.
create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null references public.profiles(id),
  action text not null,
  target_table text,
  target_id uuid,
  detail jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
create index if not exists admin_audit_log_at on public.admin_audit_log (at desc);
alter table public.admin_audit_log enable row level security;
create policy "admin reads audit log" on public.admin_audit_log for select to authenticated using (private.is_admin());
revoke all on public.admin_audit_log from anon;
revoke insert, update, delete on public.admin_audit_log from authenticated;

create or replace function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Admin with two-step sign-in only'; end if;
end $$;

create or replace function private.audit(p_action text, p_table text, p_id uuid, p_detail jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_audit_log (admin_id, action, target_table, target_id, detail)
  values (auth.uid(), p_action, p_table, p_id, coalesce(p_detail, '{}'::jsonb));
$$;

-- Corporate and cooperative accounts (sponsors of visits).
create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 160),
  kind text not null check (kind in ('corporate', 'cooperative', 'ngo', 'government')),
  contact_name text check (length(contact_name) <= 120),
  phone text check (length(phone) <= 40),
  email text check (length(email) <= 160),
  state text check (length(state) <= 80),
  notes text check (length(notes) <= 2000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.organisations enable row level security;
create policy "admin reads organisations" on public.organisations for select to authenticated using (private.is_admin());
-- Hubs may see active sponsor names, to pick one at payment.
create policy "hubs read active sponsors" on public.organisations for select to authenticated using (active and private.is_kiosk_operator());
revoke all on public.organisations from anon;
revoke insert, update, delete on public.organisations from authenticated;
alter table public.hub_receipts add column if not exists organisation_id uuid references public.organisations(id);

-- Doctor settlements.
create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors(id),
  period_start date not null,
  period_end date not null,
  visits integer not null,
  gross_kobo bigint not null,
  commission_kobo bigint not null,
  net_kobo bigint not null,
  payment_ids uuid[] not null,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  paid_reference text check (length(paid_reference) <= 120),
  paid_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
alter table public.settlements enable row level security;
create policy "admin reads settlements" on public.settlements for select to authenticated using (private.is_admin());
create policy "doctor reads own settlements" on public.settlements for select to authenticated using (doctor_id = (select auth.uid()));
revoke all on public.settlements from anon;
revoke insert, update, delete on public.settlements from authenticated;

-- Complaints (from patients and others).
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  appointment_id uuid references public.appointments(id),
  category text not null check (category in ('doctor', 'payment', 'hub', 'app', 'other')),
  message text not null check (length(message) between 5 and 2000),
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved', 'rejected')),
  resolution text check (length(resolution) <= 2000),
  refund_payment_id uuid references public.payments(id),
  handled_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.complaints enable row level security;
create policy "own complaints" on public.complaints for select to authenticated using (user_id = (select auth.uid()));
create policy "admin reads complaints" on public.complaints for select to authenticated using (private.is_admin());
revoke all on public.complaints from anon;
revoke insert, update, delete on public.complaints from authenticated;

-- Visit feedback, for service quality.
create table if not exists public.visit_feedback (
  appointment_id uuid primary key references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.profiles(id),
  doctor_id uuid not null references public.doctors(id),
  rating smallint not null check (rating between 1 and 5),
  comment text check (length(comment) <= 1000),
  created_at timestamptz not null default now()
);
alter table public.visit_feedback enable row level security;
create policy "own feedback" on public.visit_feedback for select to authenticated using (patient_id = (select auth.uid()));
create policy "admin reads feedback" on public.visit_feedback for select to authenticated using (private.is_admin());
revoke all on public.visit_feedback from anon;
revoke insert, update, delete on public.visit_feedback from authenticated;

-- Clinical incidents.
create table if not exists public.clinical_incidents (
  id uuid primary key default gen_random_uuid(),
  reported_by uuid not null references public.profiles(id),
  appointment_id uuid references public.appointments(id),
  severity text not null check (severity in ('low', 'moderate', 'severe', 'critical')),
  category text not null check (category in ('medication', 'diagnosis', 'connection', 'privacy', 'conduct', 'other')),
  description text not null check (length(description) between 10 and 4000),
  status text not null default 'open' check (status in ('open', 'investigating', 'closed')),
  outcome text check (length(outcome) <= 4000),
  handled_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.clinical_incidents enable row level security;
create policy "reporter reads own incidents" on public.clinical_incidents for select to authenticated using (reported_by = (select auth.uid()));
create policy "admin reads incidents" on public.clinical_incidents for select to authenticated using (private.is_admin());
revoke all on public.clinical_incidents from anon;
revoke insert, update, delete on public.clinical_incidents from authenticated;

-- ---------- Actions for patients and doctors (used by the app) ----------

create or replace function public.submit_complaint(p_category text, p_message text, p_appointment uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if (select count(*) from public.complaints c where c.user_id = auth.uid() and c.created_at > now() - interval '1 day') >= 5 then
    raise exception 'You have sent several messages today. We will reply to those first.';
  end if;
  if p_appointment is not null and not exists (select 1 from public.appointments a where a.id = p_appointment and a.patient_id = auth.uid()) then
    raise exception 'Visit not found';
  end if;
  insert into public.complaints (user_id, appointment_id, category, message)
  values (auth.uid(), p_appointment, p_category, btrim(p_message)) returning id into cid;
  return cid;
end $$;

create or replace function public.submit_feedback(p_appointment uuid, p_rating int, p_comment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.appointments%rowtype;
begin
  select * into a from public.appointments where id = p_appointment and patient_id = auth.uid();
  if not found then raise exception 'Visit not found'; end if;
  if a.status <> 'completed' then raise exception 'You can rate a visit after it is completed'; end if;
  insert into public.visit_feedback (appointment_id, patient_id, doctor_id, rating, comment)
  values (a.id, a.patient_id, a.doctor_id, p_rating, nullif(btrim(p_comment), ''))
  on conflict (appointment_id) do update set rating = excluded.rating, comment = excluded.comment, created_at = now();
end $$;

create or replace function public.report_incident(p_severity text, p_category text, p_description text, p_appointment uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare iid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_appointment is not null and not exists (
    select 1 from public.appointments a where a.id = p_appointment and (a.doctor_id = auth.uid() or a.patient_id = auth.uid())) then
    raise exception 'Visit not found';
  end if;
  insert into public.clinical_incidents (reported_by, appointment_id, severity, category, description)
  values (auth.uid(), p_appointment, p_severity, p_category, btrim(p_description)) returning id into iid;
  return iid;
end $$;

-- ---------- Admin: overview, people, doctors, hubs ----------

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare day_start timestamptz := date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
begin
  perform private.require_admin();
  return jsonb_build_object(
    'patients', (select count(*) from public.profiles where role = 'patient'),
    'patients_from_hubs', (select count(*) from public.profiles where registered_at_kiosk is not null),
    'doctors_verified', (select count(*) from public.doctors where verified),
    'doctors_online', (select count(*) from public.doctors where verified and accepting_now),
    'applications_pending', (select count(*) from public.provider_applications where status = 'pending'),
    'identity_pending', (select count(*) from public.identity_verifications where status = 'pending'),
    'deletions_pending', (select count(*) from public.deletion_requests where status = 'pending'),
    'hubs_active', (select count(*) from public.kiosks where active),
    'hub_checkins_today', (select count(*) from public.kiosk_sessions where started_at >= day_start),
    'visits_today', (select count(*) from public.appointments where starts_at >= day_start and starts_at < day_start + interval '1 day' and status in ('confirmed','in_progress','completed')),
    'visits_30d', (select count(*) from public.appointments where starts_at >= now() - interval '30 days' and status = 'completed'),
    'revenue_30d_kobo', (select coalesce(sum(amount_kobo), 0) from public.payments where created_at >= now() - interval '30 days' and status in ('held','released')),
    'complaints_open', (select count(*) from public.complaints where status in ('open','in_review')),
    'incidents_open', (select count(*) from public.clinical_incidents where status <> 'closed'),
    'settlements_pending_kobo', (select coalesce(sum(net_kobo), 0) from public.settlements where status = 'pending'),
    'commission_percent', (select commission_percent from public.platform_settings)
  );
end $$;

create or replace function public.admin_list_people(p_role text default null, p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (id uuid, full_name text, role text, email text, phone text, landu_number text, state text, town text,
               created_at timestamptz, identity_verified boolean, registered_at_hub text, last_sign_in_at timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
  select p.id, p.full_name, p.role::text,
         case when u.email like '%@hub.landu.invalid' then null else u.email::text end,
         p.phone, p.landu_number, p.state, p.town, p.created_at, p.identity_verified_at is not null,
         k.name, u.last_sign_in_at, count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.kiosks k on k.id = p.registered_at_kiosk
  where (p_role is null or p.role::text = p_role)
    and (p_search is null or btrim(p_search) = '' or p.full_name ilike '%' || btrim(p_search) || '%'
         or u.email ilike '%' || btrim(p_search) || '%' or p.landu_number ilike '%' || btrim(p_search) || '%' or p.phone ilike '%' || btrim(p_search) || '%')
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

create or replace function public.admin_list_doctors()
returns table (id uuid, display_name text, provider_type text, specialty text, licence_body text, mdcn_number text, verified boolean, accepting_now boolean,
               fee_video_kobo int, fee_audio_kobo int, email text, phone text, visits_completed bigint, no_shows bigint, cancelled bigint,
               rating numeric, ratings bigint, complaints bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
  select d.id, d.display_name, d.provider_type::text, d.specialty, d.licence_body, d.mdcn_number, d.verified, d.accepting_now,
         d.fee_video_kobo, d.fee_audio_kobo, u.email::text, p.phone,
         (select count(*) from public.appointments a where a.doctor_id = d.id and a.status = 'completed'),
         (select count(*) from public.appointments a where a.doctor_id = d.id and a.status = 'no_show'),
         (select count(*) from public.appointments a where a.doctor_id = d.id and a.status = 'cancelled'),
         (select round(avg(f.rating)::numeric, 2) from public.visit_feedback f where f.doctor_id = d.id),
         (select count(*) from public.visit_feedback f where f.doctor_id = d.id),
         (select count(*) from public.complaints c join public.appointments a on a.id = c.appointment_id where a.doctor_id = d.id),
         d.created_at
  from public.doctors d join public.profiles p on p.id = d.id join auth.users u on u.id = d.id
  order by d.verified desc, d.display_name;
end $$;

create or replace function public.admin_set_doctor_status(p_doctor uuid, p_verified boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.doctors set verified = p_verified, accepting_now = case when p_verified then accepting_now else false end where id = p_doctor;
  if not found then raise exception 'Doctor not found'; end if;
  perform private.audit(case when p_verified then 'doctor_reinstated' else 'doctor_suspended' end, 'doctors', p_doctor, jsonb_build_object('note', p_note));
end $$;

create or replace function public.admin_list_hubs()
returns table (id uuid, name text, town text, state text, phone text, active boolean, operators bigint, checkins_today bigint, checkins_30d bigint,
               registrations_30d bigint, visits_30d bigint, cash_30d_kobo bigint, sponsored_30d bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare day_start timestamptz := date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos';
begin
  perform private.require_admin();
  return query
  select k.id, k.name, k.town, k.state, k.phone, k.active,
         (select count(*) from public.kiosk_members m where m.kiosk_id = k.id),
         (select count(*) from public.kiosk_sessions s where s.kiosk_id = k.id and s.started_at >= day_start),
         (select count(*) from public.kiosk_sessions s where s.kiosk_id = k.id and s.started_at >= now() - interval '30 days'),
         (select count(*) from public.profiles p where p.registered_at_kiosk = k.id and p.created_at >= now() - interval '30 days'),
         (select count(*) from public.appointments a where a.kiosk_id = k.id and a.created_at >= now() - interval '30 days'),
         (select coalesce(sum(r.amount_kobo), 0)::bigint from public.hub_receipts r where r.kiosk_id = k.id and r.method = 'cash' and r.created_at >= now() - interval '30 days'),
         (select count(*) from public.hub_receipts r where r.kiosk_id = k.id and r.method = 'sponsored' and r.created_at >= now() - interval '30 days'),
         k.created_at
  from public.kiosks k order by k.active desc, k.name;
end $$;

create or replace function public.admin_set_hub_active(p_hub uuid, p_active boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.kiosks set active = p_active where id = p_hub;
  if not found then raise exception 'Hub not found'; end if;
  if not p_active then
    update public.kiosk_sessions set ended_at = now() where kiosk_id = p_hub and ended_at is null;
  end if;
  perform private.audit(case when p_active then 'hub_reopened' else 'hub_closed' end, 'kiosks', p_hub, jsonb_build_object('note', p_note));
end $$;

-- ---------- Admin: visits and money ----------

create or replace function public.admin_list_appointments(p_status text default null, p_from timestamptz default null, p_to timestamptz default null, p_limit int default 100)
returns table (id uuid, starts_at timestamptz, status text, mode text, fee_kobo int, patient text, doctor text, hub text,
               payment_id uuid, payment_method text, payment_status text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
  select a.id, a.starts_at, a.status::text, a.mode::text, a.fee_kobo, p.full_name, d.display_name, k.name,
         pay.id, pay.method::text, pay.status::text, a.created_at
  from public.appointments a
  join public.profiles p on p.id = a.patient_id
  join public.doctors d on d.id = a.doctor_id
  left join public.kiosks k on k.id = a.kiosk_id
  left join lateral (select x.* from public.payments x where x.appointment_id = a.id order by x.created_at desc limit 1) pay on true
  where (p_status is null or a.status::text = p_status)
    and (p_from is null or a.starts_at >= p_from) and (p_to is null or a.starts_at < p_to)
  order by a.starts_at desc
  limit least(greatest(p_limit, 1), 500);
end $$;

-- Refund a payment into the patient's LanDu wallet.
create or replace function public.admin_refund_payment(p_payment uuid, p_reason text, p_complaint uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare pay public.payments%rowtype;
begin
  perform private.require_admin();
  if nullif(btrim(p_reason), '') is null then raise exception 'Give a reason for the refund'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;
  if pay.status not in ('held', 'released') then raise exception 'This payment cannot be refunded'; end if;
  if exists (select 1 from public.settlements s where p_payment = any (s.payment_ids)) then
    raise exception 'This payment is already in a doctor settlement';
  end if;
  update public.payments set status = 'refunded', updated_at = now() where id = pay.id;
  insert into public.wallets (user_id, balance_kobo) values (pay.patient_id, 0) on conflict (user_id) do nothing;
  update public.wallets set balance_kobo = balance_kobo + pay.amount_kobo where user_id = pay.patient_id;
  insert into public.wallet_transactions (wallet_user_id, amount_kobo, description, payment_id)
  values (pay.patient_id, pay.amount_kobo, 'Refund', pay.id);
  if p_complaint is not null then
    update public.complaints set refund_payment_id = pay.id, updated_at = now() where id = p_complaint;
  end if;
  perform private.audit('payment_refunded', 'payments', pay.id, jsonb_build_object('reason', btrim(p_reason), 'amount_kobo', pay.amount_kobo));
end $$;

create or replace function public.admin_cancel_appointment(p_appointment uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.appointments%rowtype; pay uuid;
begin
  perform private.require_admin();
  select * into a from public.appointments where id = p_appointment for update;
  if not found then raise exception 'Visit not found'; end if;
  if a.status in ('completed', 'cancelled', 'no_show') then raise exception 'This visit is already closed'; end if;
  update public.appointments set status = 'cancelled' where id = a.id;
  select id into pay from public.payments where appointment_id = a.id and status = 'held' order by created_at desc limit 1;
  perform private.audit('visit_cancelled', 'appointments', a.id, jsonb_build_object('reason', p_reason));
  if pay is not null then perform public.admin_refund_payment(pay, coalesce(nullif(btrim(p_reason), ''), 'Visit cancelled by LanDu')); end if;
end $$;

create or replace function public.admin_set_commission(p_percent numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.platform_settings set commission_percent = p_percent, updated_at = now(), updated_by = auth.uid() where id;
  perform private.audit('commission_changed', 'platform_settings', null, jsonb_build_object('percent', p_percent));
end $$;

-- What each doctor is owed for completed, paid visits in a period, not yet settled.
create or replace function public.admin_settlement_preview(p_from date, p_to date)
returns table (doctor_id uuid, doctor text, visits bigint, gross_kobo bigint, commission_kobo bigint, net_kobo bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare pct numeric := (select commission_percent from public.platform_settings);
begin
  perform private.require_admin();
  return query
  select d.id, d.display_name, count(*), sum(pay.amount_kobo)::bigint,
         round(sum(pay.amount_kobo) * pct / 100)::bigint,
         (sum(pay.amount_kobo) - round(sum(pay.amount_kobo) * pct / 100))::bigint
  from public.payments pay
  join public.appointments a on a.id = pay.appointment_id
  join public.doctors d on d.id = a.doctor_id
  where pay.status = 'held' and a.status = 'completed'
    and a.starts_at >= p_from and a.starts_at < p_to + 1
    and not exists (select 1 from public.settlements s where pay.id = any (s.payment_ids))
  group by d.id, d.display_name
  order by d.display_name;
end $$;

create or replace function public.admin_create_settlements(p_from date, p_to date)
returns int language plpgsql security definer set search_path = '' as $$
declare pct numeric := (select commission_percent from public.platform_settings); r record; n int := 0;
begin
  perform private.require_admin();
  if p_to < p_from or p_to >= current_date then raise exception 'Choose a period that has ended'; end if;
  for r in
    select a.doctor_id, array_agg(pay.id) ids, count(*) visits, sum(pay.amount_kobo)::bigint gross
    from public.payments pay join public.appointments a on a.id = pay.appointment_id
    where pay.status = 'held' and a.status = 'completed'
      and a.starts_at >= p_from and a.starts_at < p_to + 1
      and not exists (select 1 from public.settlements s where pay.id = any (s.payment_ids))
    group by a.doctor_id
  loop
    insert into public.settlements (doctor_id, period_start, period_end, visits, gross_kobo, commission_kobo, net_kobo, payment_ids, created_by)
    values (r.doctor_id, p_from, p_to, r.visits, r.gross, round(r.gross * pct / 100), r.gross - round(r.gross * pct / 100), r.ids, auth.uid());
    n := n + 1;
  end loop;
  perform private.audit('settlements_created', 'settlements', null, jsonb_build_object('from', p_from, 'to', p_to, 'count', n, 'commission_percent', pct));
  return n;
end $$;

create or replace function public.admin_mark_settlement_paid(p_settlement uuid, p_reference text)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.settlements%rowtype;
begin
  perform private.require_admin();
  if nullif(btrim(p_reference), '') is null then raise exception 'Enter the bank transfer reference'; end if;
  select * into s from public.settlements where id = p_settlement for update;
  if not found then raise exception 'Settlement not found'; end if;
  if s.status = 'paid' then raise exception 'Already marked paid'; end if;
  update public.settlements set status = 'paid', paid_reference = btrim(p_reference), paid_at = now() where id = s.id;
  update public.payments set status = 'released', updated_at = now() where id = any (s.payment_ids) and status = 'held';
  perform private.audit('settlement_paid', 'settlements', s.id, jsonb_build_object('reference', btrim(p_reference), 'net_kobo', s.net_kobo));
end $$;

create or replace function public.admin_list_settlements()
returns table (id uuid, doctor text, period_start date, period_end date, visits int, gross_kobo bigint, commission_kobo bigint, net_kobo bigint,
               status text, paid_reference text, paid_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query select s.id, d.display_name, s.period_start, s.period_end, s.visits, s.gross_kobo, s.commission_kobo, s.net_kobo,
                      s.status, s.paid_reference, s.paid_at, s.created_at
               from public.settlements s join public.doctors d on d.id = s.doctor_id order by s.created_at desc limit 300;
end $$;

-- ---------- Admin: organisations, complaints, incidents, referrals ----------

create or replace function public.admin_save_organisation(p_id uuid, p_name text, p_kind text, p_contact text, p_phone text, p_email text, p_state text, p_notes text, p_active boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare oid uuid;
begin
  perform private.require_admin();
  if p_id is null then
    insert into public.organisations (name, kind, contact_name, phone, email, state, notes, active)
    values (btrim(p_name), p_kind, nullif(btrim(p_contact), ''), nullif(btrim(p_phone), ''), nullif(btrim(p_email), ''), nullif(btrim(p_state), ''), nullif(btrim(p_notes), ''), coalesce(p_active, true))
    returning id into oid;
  else
    update public.organisations set name = btrim(p_name), kind = p_kind, contact_name = nullif(btrim(p_contact), ''), phone = nullif(btrim(p_phone), ''),
           email = nullif(btrim(p_email), ''), state = nullif(btrim(p_state), ''), notes = nullif(btrim(p_notes), ''), active = coalesce(p_active, true)
     where id = p_id returning id into oid;
    if oid is null then raise exception 'Organisation not found'; end if;
  end if;
  perform private.audit('organisation_saved', 'organisations', oid, jsonb_build_object('name', btrim(p_name)));
  return oid;
end $$;

create or replace function public.admin_list_organisations()
returns table (id uuid, name text, kind text, contact_name text, phone text, email text, state text, notes text, active boolean,
               sponsored_visits bigint, sponsored_kobo bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query select o.id, o.name, o.kind, o.contact_name, o.phone, o.email, o.state, o.notes, o.active,
    (select count(*) from public.hub_receipts r where r.organisation_id = o.id or (r.organisation_id is null and lower(r.sponsor) = lower(o.name))),
    (select coalesce(sum(r.amount_kobo), 0)::bigint from public.hub_receipts r where r.organisation_id = o.id or (r.organisation_id is null and lower(r.sponsor) = lower(o.name))),
    o.created_at
  from public.organisations o order by o.active desc, o.name;
end $$;

create or replace function public.admin_list_complaints(p_status text default null)
returns table (id uuid, created_at timestamptz, category text, message text, status text, resolution text, person text, person_email text,
               appointment_id uuid, visit_at timestamptz, doctor text, payment_id uuid, payment_kobo int, payment_status text, refunded boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
  select c.id, c.created_at, c.category, c.message, c.status, c.resolution, p.full_name,
         case when u.email like '%@hub.landu.invalid' then null else u.email::text end,
         c.appointment_id, a.starts_at, d.display_name, pay.id, pay.amount_kobo, pay.status::text, c.refund_payment_id is not null
  from public.complaints c
  join public.profiles p on p.id = c.user_id join auth.users u on u.id = c.user_id
  left join public.appointments a on a.id = c.appointment_id
  left join public.doctors d on d.id = a.doctor_id
  left join lateral (select x.* from public.payments x where x.appointment_id = a.id order by x.created_at desc limit 1) pay on true
  where p_status is null or c.status = p_status
  order by (c.status in ('open','in_review')) desc, c.created_at desc limit 300;
end $$;

create or replace function public.admin_update_complaint(p_id uuid, p_status text, p_resolution text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.complaints set status = p_status, resolution = coalesce(nullif(btrim(p_resolution), ''), resolution), handled_by = auth.uid(), updated_at = now()
   where id = p_id;
  if not found then raise exception 'Complaint not found'; end if;
  perform private.audit('complaint_' || p_status, 'complaints', p_id, jsonb_build_object('resolution', p_resolution));
end $$;

create or replace function public.admin_list_incidents(p_status text default null)
returns table (id uuid, created_at timestamptz, severity text, category text, description text, status text, outcome text,
               reported_by text, reporter_role text, appointment_id uuid, visit_at timestamptz, doctor text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
  select i.id, i.created_at, i.severity, i.category, i.description, i.status, i.outcome, p.full_name, p.role::text,
         i.appointment_id, a.starts_at, d.display_name
  from public.clinical_incidents i
  join public.profiles p on p.id = i.reported_by
  left join public.appointments a on a.id = i.appointment_id
  left join public.doctors d on d.id = a.doctor_id
  where p_status is null or i.status = p_status
  order by (i.status <> 'closed') desc,
           array_position(array['critical','severe','moderate','low'], i.severity), i.created_at desc
  limit 300;
end $$;

create or replace function public.admin_update_incident(p_id uuid, p_status text, p_outcome text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.clinical_incidents set status = p_status, outcome = coalesce(nullif(btrim(p_outcome), ''), outcome), handled_by = auth.uid(), updated_at = now()
   where id = p_id;
  if not found then raise exception 'Incident not found'; end if;
  perform private.audit('incident_' || p_status, 'clinical_incidents', p_id, jsonb_build_object('outcome', p_outcome));
end $$;

-- Referrals: where and how urgently, not why (the reason is clinical).
create or replace function public.admin_list_referrals(p_from timestamptz default null)
returns table (id uuid, created_at timestamptz, refer_to text, urgency text, doctor text, patient text, patient_state text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query select r.id, r.created_at, r.refer_to, r.urgency, d.display_name, p.full_name, p.state
  from public.referrals r join public.doctors d on d.id = r.doctor_id join public.profiles p on p.id = r.patient_id
  where p_from is null or r.created_at >= p_from
  order by r.created_at desc limit 300;
end $$;

-- ---------- Admin: quality, access log, reports ----------

create or replace function public.admin_access_log(p_limit int default 200)
returns table (at timestamptz, kind text, who text, what text, detail text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
  select * from (
    select l.at, 'admin'::text, p.full_name, l.action, coalesce(l.detail::text, '')
    from public.admin_audit_log l join public.profiles p on p.id = l.admin_id
    union all
    select s.started_at, 'hub check-in', o.full_name, 'checked in ' || split_part(pt.full_name, ' ', 1) || ' at ' || k.name, s.method
    from public.kiosk_sessions s join public.profiles o on o.id = s.operator_id join public.profiles pt on pt.id = s.patient_id join public.kiosks k on k.id = s.kiosk_id
  ) x order by 1 desc limit least(greatest(p_limit, 1), 1000);
end $$;

create or replace function public.admin_report(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t0 timestamptz := p_from::timestamptz; t1 timestamptz := (p_to + 1)::timestamptz;
begin
  perform private.require_admin();
  return jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'visits', (select jsonb_build_object(
        'completed', count(*) filter (where status = 'completed'),
        'cancelled', count(*) filter (where status = 'cancelled'),
        'no_show', count(*) filter (where status = 'no_show'),
        'video', count(*) filter (where status = 'completed' and mode = 'video'),
        'audio', count(*) filter (where status = 'completed' and mode = 'audio'),
        'clinic', count(*) filter (where status = 'completed' and mode = 'clinic'),
        'at_hubs', count(*) filter (where status = 'completed' and kiosk_id is not null))
      from public.appointments where starts_at >= t0 and starts_at < t1),
    'by_week', (select coalesce(jsonb_agg(w order by w->>'week'), '[]'::jsonb) from (
        select jsonb_build_object('week', to_char(date_trunc('week', starts_at), 'YYYY-MM-DD'), 'completed', count(*)) w
        from public.appointments where status = 'completed' and starts_at >= t0 and starts_at < t1 group by date_trunc('week', starts_at)) x),
    'people', jsonb_build_object(
        'new_patients', (select count(*) from public.profiles where role = 'patient' and created_at >= t0 and created_at < t1),
        'new_from_hubs', (select count(*) from public.profiles where registered_at_kiosk is not null and created_at >= t0 and created_at < t1),
        'patients_seen', (select count(distinct patient_id) from public.appointments where status = 'completed' and starts_at >= t0 and starts_at < t1),
        'women_seen', (select count(distinct a.patient_id) from public.appointments a join public.profiles p on p.id = a.patient_id where a.status = 'completed' and a.starts_at >= t0 and a.starts_at < t1 and p.sex = 'female')),
    'by_state', (select coalesce(jsonb_agg(s order by (s->>'visits')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('state', coalesce(p.state, 'Not given'), 'visits', count(*)) s
        from public.appointments a join public.profiles p on p.id = a.patient_id
        where a.status = 'completed' and a.starts_at >= t0 and a.starts_at < t1 group by coalesce(p.state, 'Not given')) x),
    'money', jsonb_build_object(
        'paid_kobo', (select coalesce(sum(amount_kobo), 0) from public.payments where status in ('held','released') and created_at >= t0 and created_at < t1),
        'refunded_kobo', (select coalesce(sum(amount_kobo), 0) from public.payments where status = 'refunded' and updated_at >= t0 and updated_at < t1),
        'hub_cash_kobo', (select coalesce(sum(amount_kobo), 0) from public.hub_receipts where method = 'cash' and created_at >= t0 and created_at < t1),
        'sponsored_visits', (select count(*) from public.hub_receipts where method = 'sponsored' and created_at >= t0 and created_at < t1),
        'sponsored_kobo', (select coalesce(sum(amount_kobo), 0) from public.hub_receipts where method = 'sponsored' and created_at >= t0 and created_at < t1),
        'settled_kobo', (select coalesce(sum(net_kobo), 0) from public.settlements where status = 'paid' and paid_at >= t0 and paid_at < t1)),
    'quality', jsonb_build_object(
        'avg_rating', (select round(avg(rating)::numeric, 2) from public.visit_feedback where created_at >= t0 and created_at < t1),
        'ratings', (select count(*) from public.visit_feedback where created_at >= t0 and created_at < t1),
        'complaints', (select count(*) from public.complaints where created_at >= t0 and created_at < t1),
        'incidents', (select count(*) from public.clinical_incidents where created_at >= t0 and created_at < t1),
        'referrals', (select count(*) from public.referrals where created_at >= t0 and created_at < t1))
  );
end $$;

-- ---------- Rights ----------
do $$
declare f text;
begin
  foreach f in array array[
    'public.submit_complaint(text, text, uuid)', 'public.submit_feedback(uuid, int, text)', 'public.report_incident(text, text, text, uuid)',
    'public.admin_overview()', 'public.admin_list_people(text, text, int, int)', 'public.admin_list_doctors()',
    'public.admin_set_doctor_status(uuid, boolean, text)', 'public.admin_list_hubs()', 'public.admin_set_hub_active(uuid, boolean, text)',
    'public.admin_list_appointments(text, timestamptz, timestamptz, int)', 'public.admin_refund_payment(uuid, text, uuid)',
    'public.admin_cancel_appointment(uuid, text)', 'public.admin_set_commission(numeric)', 'public.admin_settlement_preview(date, date)',
    'public.admin_create_settlements(date, date)', 'public.admin_mark_settlement_paid(uuid, text)', 'public.admin_list_settlements()',
    'public.admin_save_organisation(uuid, text, text, text, text, text, text, text, boolean)', 'public.admin_list_organisations()',
    'public.admin_list_complaints(text)', 'public.admin_update_complaint(uuid, text, text)', 'public.admin_list_incidents(text)',
    'public.admin_update_incident(uuid, text, text)', 'public.admin_list_referrals(timestamptz)', 'public.admin_access_log(int)',
    'public.admin_report(date, date)']
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke all on function private.require_admin(), private.audit(text, text, uuid, jsonb) from public, anon, authenticated;
