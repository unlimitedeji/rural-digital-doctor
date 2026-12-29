-- Stage 3: see a doctor now (queue), follow-ups, reminders, health hub finder, support answers.

create extension if not exists pg_cron;

-- New notification kinds (still no free text: kind + item id only).
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'result_in', 'result_ready', 'test_ordered', 'order_received', 'visit_booked', 'visit_confirmed', 'visit_cancelled',
  'application_reviewed', 'queue_matched', 'visit_soon', 'follow_up_due', 'complaint_answered'));
alter table public.notifications drop constraint notifications_ref_table_check;
alter table public.notifications add constraint notifications_ref_table_check check (ref_table in (
  'records', 'lab_orders', 'appointments', 'provider_applications', 'follow_ups', 'complaints'));

alter table public.appointments add column if not exists reminded_at timestamptz;

-- ---------- See a doctor now ----------
create table if not exists public.consult_queue (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  mode public.visit_mode not null check (mode in ('video', 'audio')),
  reason text not null check (length(btrim(reason)) between 3 and 300),
  status text not null default 'waiting' check (status in ('waiting', 'matched', 'cancelled', 'expired')),
  doctor_id uuid references public.doctors(id),
  appointment_id uuid references public.appointments(id),
  kiosk_id uuid references public.kiosks(id),
  created_at timestamptz not null default now(),
  matched_at timestamptz
);
create unique index if not exists consult_queue_one_waiting on public.consult_queue (patient_id) where status = 'waiting';
create index if not exists consult_queue_waiting on public.consult_queue (created_at) where status = 'waiting';
create index if not exists consult_queue_doctor_idx on public.consult_queue (doctor_id);
create index if not exists consult_queue_appointment_idx on public.consult_queue (appointment_id);
create index if not exists consult_queue_kiosk_idx on public.consult_queue (kiosk_id);
alter table public.consult_queue enable row level security;
create policy "patient sees own queue entries" on public.consult_queue for select to authenticated using (patient_id = (select auth.uid()));
revoke all on public.consult_queue from anon;
revoke insert, update, delete on public.consult_queue from authenticated;
grant select on public.consult_queue to authenticated;

create or replace function private.queue_join_for(p_patient uuid, p_mode public.visit_mode, p_reason text, p_kiosk uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare qid uuid;
begin
  update public.consult_queue set status = 'expired' where status = 'waiting' and created_at < now() - interval '60 minutes';
  if exists (select 1 from public.consult_queue q where q.patient_id = p_patient and q.status = 'waiting') then
    raise exception 'You are already waiting for a doctor';
  end if;
  if p_mode not in ('video', 'audio') then raise exception 'Choose video or audio'; end if;
  insert into public.consult_queue (patient_id, mode, reason, kiosk_id)
  values (p_patient, p_mode, btrim(p_reason), p_kiosk) returning id into qid;
  return qid;
end $$;

create or replace function public.queue_join(p_mode public.visit_mode, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  return private.queue_join_for(auth.uid(), p_mode, p_reason, null);
end $$;

-- A health hub puts its checked-in patient in the queue.
create or replace function public.hub_queue_join(p_session uuid, p_mode public.visit_mode, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_patient uuid := private.session_patient(p_session);
begin
  if v_patient is null then raise exception 'Check the patient in first'; end if;
  return private.queue_join_for(v_patient, p_mode, p_reason, private.my_kiosk());
end $$;

create or replace function public.queue_cancel()
returns void language sql security definer set search_path = '' as $$
  update public.consult_queue set status = 'cancelled' where patient_id = auth.uid() and status = 'waiting';
$$;

-- Where am I in the queue, and has a doctor taken me?
create or replace function public.queue_status(p_patient uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_patient uuid := coalesce(p_patient, auth.uid()); q public.consult_queue%rowtype;
begin
  -- Only yourself, or the hub where you are checked in.
  if v_patient is distinct from auth.uid() and not private.kiosk_can_act(v_patient) then raise exception 'Not allowed'; end if;
  select * into q from public.consult_queue c where c.patient_id = v_patient order by c.created_at desc limit 1;
  if q.id is null then return null; end if;
  return jsonb_build_object(
    'id', q.id, 'status', q.status, 'mode', q.mode, 'created_at', q.created_at, 'appointment_id', q.appointment_id,
    'doctor', (select d.display_name from public.doctors d where d.id = q.doctor_id),
    'fee_kobo', (select a.fee_kobo from public.appointments a where a.id = q.appointment_id),
    'position', case when q.status = 'waiting' then (select count(*) from public.consult_queue c where c.status = 'waiting' and c.created_at <= q.created_at) end,
    'doctors_online', (select count(*) from public.doctors d where d.verified and d.accepting_now));
end $$;

-- For doctors taking calls: who is waiting. First name, age and the patient's own words only.
create or replace function public.queue_waiting()
returns table (id uuid, first_name text, age int, sex text, mode text, reason text, waited_minutes int, at_hub text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.doctors d where d.id = auth.uid() and d.verified) then raise exception 'For verified doctors only'; end if;
  return query
  select q.id, split_part(p.full_name, ' ', 1),
         case when p.date_of_birth is null then null else extract(year from age(p.date_of_birth))::int end,
         p.sex, q.mode::text, q.reason, (extract(epoch from now() - q.created_at) / 60)::int, k.name
  from public.consult_queue q join public.profiles p on p.id = q.patient_id left join public.kiosks k on k.id = q.kiosk_id
  where q.status = 'waiting' and q.created_at > now() - interval '60 minutes'
  order by q.created_at limit 20;
end $$;

-- A doctor takes the next patient (or a chosen one). Creates the visit, starting in 2 minutes.
create or replace function public.queue_take(p_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare q public.consult_queue%rowtype; aid uuid;
begin
  if not exists (select 1 from public.doctors d where d.id = auth.uid() and d.verified and d.accepting_now) then
    raise exception 'Turn on "Taking calls now" first';
  end if;
  select * into q from public.consult_queue where id = p_id and status = 'waiting' for update skip locked;
  if q.id is null then raise exception 'Another doctor has taken this patient'; end if;
  insert into public.appointments (patient_id, doctor_id, mode, starts_at, reason, kiosk_id, booked_by)
  values (q.patient_id, auth.uid(), q.mode, date_trunc('minute', now()) + interval '2 minutes', left('See a doctor now: ' || q.reason, 500), q.kiosk_id, auth.uid())
  returning id into aid;
  update public.consult_queue set status = 'matched', doctor_id = auth.uid(), appointment_id = aid, matched_at = now() where id = q.id;
  perform private.notify(q.patient_id, 'queue_matched', 'appointments', aid);
  return aid;
exception when unique_violation then
  raise exception 'You already have a visit starting now. Finish it first.';
end $$;

-- ---------- Follow-ups ----------
create table if not exists public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id),
  due_on date not null,
  note text check (length(note) <= 300),
  status text not null default 'due' check (status in ('due', 'booked', 'dismissed')),
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists follow_ups_patient_idx on public.follow_ups (patient_id, status);
create index if not exists follow_ups_doctor_idx on public.follow_ups (doctor_id);
create index if not exists follow_ups_appointment_idx on public.follow_ups (appointment_id);
create index if not exists follow_ups_due on public.follow_ups (due_on) where status = 'due';
alter table public.follow_ups enable row level security;
create policy "patient sees own follow-ups" on public.follow_ups for select to authenticated using (patient_id = (select auth.uid()));
create policy "doctor sees follow-ups they set" on public.follow_ups for select to authenticated using (doctor_id = (select auth.uid()));
revoke all on public.follow_ups from anon;
revoke insert, update, delete on public.follow_ups from authenticated;
grant select on public.follow_ups to authenticated;

create or replace function public.doctor_add_follow_up(p_appointment uuid, p_due_on date, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.appointments%rowtype; fid uuid;
begin
  select * into a from public.appointments where id = p_appointment and doctor_id = auth.uid();
  if not found then raise exception 'Visit not found'; end if;
  if p_due_on <= current_date or p_due_on > current_date + 365 then raise exception 'Choose a date from tomorrow to one year ahead'; end if;
  insert into public.follow_ups (appointment_id, patient_id, doctor_id, due_on, note)
  values (a.id, a.patient_id, a.doctor_id, p_due_on, left(nullif(btrim(p_note), ''), 300)) returning id into fid;
  return fid;
end $$;

create or replace function public.dismiss_follow_up(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.follow_ups set status = 'dismissed' where id = p_id and status = 'due' and (patient_id = auth.uid() or doctor_id = auth.uid());
$$;

create or replace function public.my_follow_ups()
returns table (id uuid, due_on date, note text, status text, doctor_id uuid, doctor text, visit_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.id, f.due_on, f.note, f.status, f.doctor_id, d.display_name, a.starts_at
  from public.follow_ups f join public.doctors d on d.id = f.doctor_id join public.appointments a on a.id = f.appointment_id
  where f.patient_id = auth.uid() and f.status = 'due'
  order by f.due_on;
$$;

-- Booking that doctor again closes the follow-up.
create or replace function private.on_appointment_follow_up() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.follow_ups set status = 'booked'
   where patient_id = new.patient_id and doctor_id = new.doctor_id and status = 'due' and created_at < new.created_at;
  return new;
end $$;
drop trigger if exists close_follow_up on public.appointments;
create trigger close_follow_up after insert on public.appointments for each row execute function private.on_appointment_follow_up();

-- ---------- Support answers ----------
create or replace function private.on_complaint_answered() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status in ('resolved', 'rejected') and old.status is distinct from new.status then
    perform private.notify(new.user_id, 'complaint_answered', 'complaints', new.id);
  end if;
  return new;
end $$;
drop trigger if exists notify_complaint_answered on public.complaints;
create trigger notify_complaint_answered after update of status on public.complaints for each row execute function private.on_complaint_answered();

-- ---------- Health hub finder ----------
alter table public.kiosks add column if not exists lat double precision check (lat between -90 and 90);
alter table public.kiosks add column if not exists lng double precision check (lng between -180 and 180);
alter table public.kiosks add column if not exists opening_hours text check (length(opening_hours) <= 200);

create or replace function public.public_health_hubs()
returns table (id uuid, name text, address text, town text, state text, phone text, lat double precision, lng double precision, opening_hours text)
language sql stable security definer set search_path = '' as $$
  select k.id, k.name, k.address, k.town, k.state, k.phone, k.lat, k.lng, k.opening_hours
  from public.kiosks k where k.active order by k.state, k.town, k.name;
$$;

create or replace function public.admin_set_hub_details(p_hub uuid, p_address text, p_phone text, p_lat double precision, p_lng double precision, p_hours text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.kiosks set address = left(nullif(btrim(p_address), ''), 300), phone = left(nullif(btrim(p_phone), ''), 40),
         lat = p_lat, lng = p_lng, opening_hours = left(nullif(btrim(p_hours), ''), 200)
   where id = p_hub;
  if not found then raise exception 'Hub not found'; end if;
  perform private.audit('hub_details_saved', 'kiosks', p_hub, jsonb_build_object('lat', p_lat, 'lng', p_lng));
end $$;

-- ---------- Reminders (every 10 minutes) ----------
create or replace function private.run_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare a record; f record;
begin
  -- Visits starting in about an hour.
  for a in
    update public.appointments set reminded_at = now()
     where status = 'confirmed' and reminded_at is null
       and starts_at between now() + interval '40 minutes' and now() + interval '70 minutes'
     returning id, patient_id, doctor_id
  loop
    perform private.notify(a.patient_id, 'visit_soon', 'appointments', a.id);
    perform private.notify(a.doctor_id, 'visit_soon', 'appointments', a.id);
  end loop;
  -- Follow-ups that are due (sent from 8am Lagos time).
  if extract(hour from now() at time zone 'Africa/Lagos') >= 8 then
    for f in
      update public.follow_ups set notified_at = now()
       where status = 'due' and notified_at is null and due_on <= (now() at time zone 'Africa/Lagos')::date
       returning id, patient_id
    loop
      perform private.notify(f.patient_id, 'follow_up_due', 'follow_ups', f.id);
    end loop;
  end if;
  -- Nobody waits forever in the queue.
  update public.consult_queue set status = 'expired' where status = 'waiting' and created_at < now() - interval '60 minutes';
end $$;
revoke all on function private.run_reminders() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'landu-reminders';
select cron.schedule('landu-reminders', '*/10 * * * *', 'select private.run_reminders()');

-- ---------- Rights ----------
do $$
declare fn text;
begin
  foreach fn in array array[
    'public.queue_join(public.visit_mode, text)', 'public.hub_queue_join(uuid, public.visit_mode, text)', 'public.queue_cancel()',
    'public.queue_status(uuid)', 'public.queue_waiting()', 'public.queue_take(uuid)',
    'public.doctor_add_follow_up(uuid, date, text)', 'public.dismiss_follow_up(uuid)', 'public.my_follow_ups()',
    'public.public_health_hubs()', 'public.admin_set_hub_details(uuid, text, text, double precision, double precision, text)']
  loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;
revoke all on function private.queue_join_for(uuid, public.visit_mode, text, uuid) from public, anon, authenticated;
