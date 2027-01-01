-- LanDu privacy, access and money checks.
--
-- Run the whole file in the Supabase SQL editor (or via the MCP execute_sql tool). It creates
-- made-up people inside one transaction, checks who can see and do what, prints one row per check,
-- and then ROLLS BACK: nothing is left behind and no real data is read or changed.
-- Every row should say ok = true. Re-run it after every database change.

begin;

create temp table t (n int primary key, area text, name text, ok boolean, info text) on commit drop;
create temp table who (k text primary key, id uuid) on commit drop;
grant all on t, who to authenticated, anon;

-- ---------- Made-up people ----------
do $$
declare
  ids jsonb := jsonb_build_object('admin', gen_random_uuid(), 'pat', gen_random_uuid(), 'pat2', gen_random_uuid(),
                                  'doc', gen_random_uuid(), 'op', gen_random_uuid(), 'lab', gen_random_uuid());
  k text; hub uuid; partner uuid; appt uuid; pay uuid; ord uuid; rec uuid;
begin
  for k in select jsonb_object_keys(ids) loop
    insert into auth.users (id, email, raw_user_meta_data, aud, role)
    values ((ids->>k)::uuid, 'test-' || k || '-' || (ids->>k) || '@checks.invalid', jsonb_build_object('full_name', 'Test ' || k), 'authenticated', 'authenticated');
    insert into who values (k, (ids->>k)::uuid);
  end loop;
  update public.profiles set role = 'admin' where id = (ids->>'admin')::uuid;
  update public.profiles set role = 'kiosk' where id = (ids->>'op')::uuid;
  update public.profiles set role = 'partner' where id = (ids->>'lab')::uuid;
  update public.profiles set role = 'doctor' where id = (ids->>'doc')::uuid;
  insert into public.doctors (id, display_name, specialty, verified, accepting_now, fee_video_kobo, fee_audio_kobo, fee_clinic_kobo, slot_minutes)
  values ((ids->>'doc')::uuid, 'Dr Check', 'General', true, true, 1000000, 600000, 1000000, 15);
  insert into public.kiosks (name, town, state, active) values ('Check Hub', 'Omu', 'Ogun', true) returning id into hub;
  insert into public.kiosk_members (kiosk_id, user_id) values (hub, (ids->>'op')::uuid);
  insert into public.partners (kind, name, active) values ('lab', 'Check Lab', true) returning id into partner;
  insert into public.partner_members (partner_id, user_id) values (partner, (ids->>'lab')::uuid);
  -- A completed, paid visit three days ago, with a test order and a result.
  insert into public.appointments (patient_id, doctor_id, mode, starts_at) values ((ids->>'pat')::uuid, (ids->>'doc')::uuid, 'video', now() + interval '1 day') returning id into appt;
  update public.appointments set starts_at = now() - interval '3 days', ends_at = now() - interval '3 days' + interval '15 minutes', status = 'completed' where id = appt;
  insert into public.payments (appointment_id, patient_id, amount_kobo, method, status) values (appt, (ids->>'pat')::uuid, 1000000, 'wallet', 'held') returning id into pay;
  insert into public.lab_orders (appointment_id, doctor_id, patient_id, test_name, partner_id, status)
  values (appt, (ids->>'doc')::uuid, (ids->>'pat')::uuid, 'Full blood count', partner, 'sent') returning id into ord;
  insert into public.records (patient_id, kind, title, uploaded_by) values ((ids->>'pat')::uuid, 'lab', 'Check record', (ids->>'pat')::uuid) returning id into rec;
  insert into who values ('hub', hub), ('partner', partner), ('appt', appt), ('pay', pay), ('order', ord), ('record', rec);
end $$;

-- ---------- Signed-out visitor ----------
set local role anon;
do $$ begin
  insert into t values (1, 'signed out', 'has no access at all to profiles, visits or records',
    not has_table_privilege('anon', 'public.profiles', 'select') and not has_table_privilege('anon', 'public.appointments', 'select')
    and not has_table_privilege('anon', 'public.records', 'select'), null);
  begin perform public.my_checkin_code(); insert into t values (2, 'signed out', 'cannot call app functions', false, null);
  exception when others then insert into t values (2, 'signed out', 'cannot call app functions', true, null); end;
  insert into t values (3, 'signed out', 'no rights on notification tables', not has_table_privilege('anon', 'public.notifications', 'select'), null);
end $$;
reset role;

-- ---------- Patient ----------
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'pat'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  insert into t values (10, 'patient', 'sees own visit and record',
    exists (select 1 from public.appointments where id = (select id from who where k = 'appt'))
    and exists (select 1 from public.records where id = (select id from who where k = 'record')), null);
  insert into t values (11, 'patient', 'sees no other patient''s profile',
    (select count(*) from public.profiles where id <> auth.uid()) = 0, null);
  begin perform public.admin_overview(); insert into t values (12, 'patient', 'cannot open admin', false, null);
  exception when others then insert into t values (12, 'patient', 'cannot open admin', true, null); end;
  begin insert into public.notifications (user_id, kind, ref_table, ref_id) values (auth.uid(), 'visit_booked', 'appointments', gen_random_uuid());
    insert into t values (13, 'patient', 'cannot write fake notifications', false, null);
  exception when others then insert into t values (13, 'patient', 'cannot write fake notifications', true, null); end;
  perform public.submit_feedback((select id from who where k = 'appt'), 5, 'Great');
  perform public.submit_complaint('payment', 'Checking the complaint path works', (select id from who where k = 'appt'));
  insert into t values (14, 'patient', 'can rate a completed visit and complain', (select count(*) from public.complaints) = 1, null);
end $$;
reset role;
create temp table code on commit drop as select 'x'::text code;
grant all on code to authenticated;
set local role authenticated;
do $$ begin
  update code set code = (select c.code from public.my_checkin_code() c);
end $$;
reset role;

-- ---------- Another patient ----------
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'pat2'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  insert into t values (20, 'other patient', 'cannot see the first patient''s visit, record, payment or notifications',
    not exists (select 1 from public.appointments where id = (select id from who where k = 'appt'))
    and not exists (select 1 from public.records where id = (select id from who where k = 'record'))
    and not exists (select 1 from public.payments where id = (select id from who where k = 'pay'))
    and (select count(*) from public.notifications) = 0, null);
  begin perform public.submit_feedback((select id from who where k = 'appt'), 1, 'x');
    insert into t values (21, 'other patient', 'cannot rate someone else''s visit', false, null);
  exception when others then insert into t values (21, 'other patient', 'cannot rate someone else''s visit', true, null); end;
end $$;
reset role;

-- ---------- Doctor ----------
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'doc'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  insert into t values (30, 'doctor', 'sees own visit', exists (select 1 from public.appointments where id = (select id from who where k = 'appt')), null);
  insert into t values (31, 'doctor', 'cannot see a record that was not shared',
    not exists (select 1 from public.records where id = (select id from who where k = 'record')), null);
  insert into t values (32, 'doctor', 'cannot read the audit log or settlements of others',
    (select count(*) from public.admin_audit_log) = 0 and (select count(*) from public.settlements where doctor_id <> auth.uid()) = 0, null);
end $$;
reset role;

-- ---------- Lab ----------
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'lab'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  insert into t values (40, 'lab', 'cannot read patient records or profiles',
    (select count(*) from public.records) = 0 and (select count(*) from public.profiles where id <> auth.uid()) = 0, null);
end $$;
reset role;

-- ---------- Hub operator without two-step ----------
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'op'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.hub_dashboard(); insert into t values (50, 'hub', 'no two-step, no hub work', false, null);
  exception when others then insert into t values (50, 'hub', 'no two-step, no hub work', true, null); end;
end $$;
reset role;

-- ---------- Hub operator with two-step ----------
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'op'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
set local role authenticated;
do $$
declare v jsonb; s uuid; r1 jsonb; r2 jsonb; i int;
begin
  insert into t values (51, 'hub', 'sees no patient before check-in',
    (select count(*) from public.profiles where id <> auth.uid()) = 0 and not public.hub_can_call((select id from who where k = 'appt')), null);
  r1 := public.kiosk_checkin('card_pin', '1111', 'LD-ZZZZZZ');
  insert into t values (52, 'hub', 'unknown card gives the same answer as a wrong PIN', r1->>'error' = 'Card number or PIN is wrong.', r1::text);
  v := public.kiosk_checkin('app_code', (select code from code), null);
  s := (v->>'session_id')::uuid;
  insert into t values (53, 'hub', 'check-in with the patient''s app code works', s is not null, null);
  insert into t values (54, 'hub', 'still cannot read the patient''s records or vitals tables',
    (select count(*) from public.records) = 0 and (select count(*) from public.vitals) = 0, null);
  perform public.hub_record_vitals(s, 'blood_pressure', 120, 80, null);
  perform public.kiosk_end_session(s);
  begin perform public.hub_record_vitals(s, 'weight', 70); insert into t values (55, 'hub', 'nothing works after the check-in ends', false, null);
  exception when others then insert into t values (55, 'hub', 'nothing works after the check-in ends', true, null); end;
  begin perform public.kiosk_checkin('app_code', (select code from code), null);
    r2 := public.kiosk_checkin('app_code', (select code from code), null);
    insert into t values (56, 'hub', 'a check-in code works only once', r2 ? 'error', r2::text);
  end;
  for i in 1..5 loop perform public.kiosk_checkin('app_code', '000000', null); end loop;
  r2 := public.kiosk_checkin('app_code', '000000', null);
  insert into t values (57, 'hub', 'too many wrong tries are blocked', coalesce(r2->>'error', '') like 'Too many%', r2::text);
end $$;
reset role;

-- ---------- Admin without and with two-step ----------
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'admin'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.admin_overview(); insert into t values (60, 'admin', 'no two-step, no admin', false, null);
  exception when others then insert into t values (60, 'admin', 'no two-step, no admin', true, null); end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'admin'), 'role', 'authenticated', 'aal', 'aal2')::text, true);
set local role authenticated;
do $$
declare s record; n int; c record;
begin
  insert into t values (61, 'admin', 'admin cannot read clinical records or vitals',
    (select count(*) from public.records) = 0 and (select count(*) from public.vitals) = 0, null);
  perform public.admin_set_commission(15);
  select * into s from public.admin_settlement_preview(current_date - 7, current_date - 1) where doctor = 'Dr Check';
  insert into t values (62, 'money', 'settlement maths: ₦10,000 at 15% = ₦1,500 commission, ₦8,500 to the doctor',
    s.gross_kobo = 1000000 and s.commission_kobo = 150000 and s.net_kobo = 850000, null);
  n := public.admin_create_settlements(current_date - 7, current_date - 1);
  begin perform public.admin_refund_payment((select id from who where k = 'pay'), 'check');
    insert into t values (63, 'money', 'a settled payment cannot also be refunded', false, null);
  exception when others then insert into t values (63, 'money', 'a settled payment cannot also be refunded', true, null); end;
  select * into c from public.admin_list_complaints() limit 1;
  insert into t values (64, 'admin', 'complaint shows its visit and payment', c.payment_kobo = 1000000, null);
  insert into t values (65, 'admin', 'every admin action is in the access log',
    (select count(*) from public.admin_access_log() where kind = 'admin') >= 2, null);
  begin insert into public.admin_audit_log (admin_id, action) values (auth.uid(), 'fake');
    insert into t values (66, 'admin', 'the audit log cannot be written or faked directly', false, null);
  exception when others then insert into t values (66, 'admin', 'the audit log cannot be written or faked directly', true, null); end;
end $$;
reset role;

-- ---------- See a doctor now, follow-ups, reminders ----------
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'pat2'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  perform public.queue_join('video', 'Fever for three days');
  insert into t values (80, 'queue', 'patient joins the queue', (public.queue_status())->>'status' = 'waiting', null);
  begin perform public.queue_waiting(); insert into t values (81, 'queue', 'patients cannot see who else is waiting', false, null);
  exception when others then insert into t values (81, 'queue', 'patients cannot see who else is waiting', true, null); end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'doc'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ declare w record; aid uuid; begin
  select * into w from public.queue_waiting() where reason = 'Fever for three days';
  aid := public.queue_take(w.id);
  insert into t values (82, 'queue', 'doctor takes the patient: unpaid visit starting now', (select status::text from public.appointments where id = aid) = 'pending_payment', null);
  perform public.doctor_add_follow_up(aid, current_date + 7, 'Recheck temperature');
  insert into who values ('queue_appt', aid);
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'pat'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.queue_status((select id from who where k = 'pat2')); insert into t values (83, 'queue', 'nobody else can read your queue status', false, null);
  exception when others then insert into t values (83, 'queue', 'nobody else can read your queue status', true, null); end;
  insert into t values (84, 'follow-ups', 'nobody else sees your follow-ups', (select count(*) from public.my_follow_ups()) = 0, null);
end $$;
reset role;
update public.appointments set status = 'confirmed', starts_at = now() + interval '55 minutes', ends_at = now() + interval '70 minutes' where id = (select id from who where k = 'queue_appt');
select private.run_reminders();
select private.run_reminders();
insert into t select 85, 'reminders', 'visit-soon reminder goes to patient and doctor, once',
  (select count(*) from public.notifications where kind = 'visit_soon' and ref_id = (select id from who where k = 'queue_appt')) = 2, null;

-- ---------- Audit round 4: hub money, lab files, readings ----------
do $$ declare a2 uuid; begin
  insert into public.appointments (patient_id, doctor_id, mode, starts_at) values ((select id from who where k = 'pat'), (select id from who where k = 'doc'), 'video', now() + interval '3 days') returning id into a2;
  update public.appointments set status = 'confirmed' where id = a2;
  insert into public.payments (appointment_id, patient_id, amount_kobo, method, status) values (a2, (select id from who where k = 'pat'), 1000000, 'agent', 'held');
  insert into who values ('hub_paid', a2);
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'pat'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cancel_appointment((select id from who where k = 'hub_paid'));
    insert into t values (86, 'money', 'a visit paid in cash at a hub cannot be turned into wallet money', false, null);
  exception when others then insert into t values (86, 'money', 'a visit paid in cash at a hub cannot be turned into wallet money', true, null); end;
  begin insert into public.vitals (patient_id, kind, value_1, recorded_by) values (auth.uid(), 'weight', 70, (select id from who where k = 'op'));
    insert into t values (87, 'records', 'a patient cannot make a reading look measured by someone else', false, null);
  exception when others then insert into t values (87, 'records', 'a patient cannot make a reading look measured by someone else', true, null); end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from who where k = 'lab'), 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
do $$ declare r record; begin
  select * into r from public.partner_add_result((select id from who where k = 'order'), 'FBC');
  begin perform public.partner_attach_result(r.record_id, (select id from who where k = 'order'),
          array[(select id from who where k = 'pat')::text || '/' || (select id from who where k = 'record')::text || '/private.pdf']);
    insert into t values (88, 'lab', 'a lab cannot attach a patient''s other files to a result', false, null);
  exception when others then insert into t values (88, 'lab', 'a lab cannot attach a patient''s other files to a result', true, null); end;
  perform public.partner_attach_result(r.record_id, (select id from who where k = 'order'),
          array[r.patient_id::text || '/' || r.record_id::text || '/result.pdf']);
  insert into t values (89, 'lab', 'a lab can still attach its own result file, and it reaches the doctor',
    exists (select 1 from public.lab_orders o where o.id = (select id from who where k = 'order') and o.status = 'result_ready'), null);
end $$;
reset role;

-- ---------- Platform settings ----------
do $$ begin
  insert into t values (70, 'platform', 'app users cannot run the hidden registration finisher',
    not has_function_privilege('authenticated', 'public.hub_finish_registration(uuid, uuid, text, date, text, text, text, text, text, text)', 'execute'), null);
  insert into t values (71, 'platform', 'every public table has row-level security on',
    not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), null);
  insert into t values (72, 'platform', 'every security-definer function pins its search path',
    not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where p.prosecdef and n.nspname in ('public', 'private')
                  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) x where x like 'search_path=%')), null);
end $$;

select n, area, name, ok, left(info, 160) as info from t order by n;
rollback;
