-- Applied to Supabase project as migration 20261213071419 (kiosk_checkin_counts_failures).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- A raised error would undo the record of a wrong try, so wrong tries now return {"error": ...} instead
-- of raising. That keeps the per-operator try limit and the per-card PIN lock working.
drop function if exists public.kiosk_checkin(text, text, text);
create or replace function public.kiosk_checkin(p_method text, p_code text, p_card text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_kiosk uuid := private.my_kiosk(); v_patient uuid; v_pin private.patient_pins%rowtype;
        v_session uuid; v_code text := regexp_replace(coalesce(p_code, ''), '\D', '', 'g'); v_view jsonb;
begin
  if not private.is_kiosk_operator() then raise exception 'Kiosk work needs two-step sign-in'; end if;
  delete from private.checkin_attempts a where a.at < now() - interval '1 day';
  if (select count(*) from private.checkin_attempts a where a.operator_id = v_uid and a.at > now() - interval '10 minutes') >= 5 then
    return jsonb_build_object('error', 'Too many wrong tries. Wait 10 minutes.');
  end if;

  if p_method = 'app_code' then
    select c.patient_id into v_patient from private.checkin_codes c
     where c.code_hash = private.hash_secret(v_code) and c.expires_at > now();
    if v_patient is null then
      insert into private.checkin_attempts (operator_id) values (v_uid);
      return jsonb_build_object('error', 'That code is wrong or has expired. Ask the patient for a new one.');
    end if;
    delete from private.checkin_codes c where c.patient_id = v_patient;
  elsif p_method = 'card_pin' then
    select p.id into v_patient from public.profiles p where p.landu_number = upper(btrim(coalesce(p_card, '')));
    if v_patient is null then
      insert into private.checkin_attempts (operator_id) values (v_uid);
      return jsonb_build_object('error', 'Card number or PIN is wrong.');
    end if;
    select * into v_pin from private.patient_pins pp where pp.patient_id = v_patient for update;
    if v_pin.patient_id is null then return jsonb_build_object('error', 'This card has no PIN yet.'); end if;
    if v_pin.locked_until is not null and v_pin.locked_until > now() then
      return jsonb_build_object('error', 'This card is locked for 30 minutes after wrong PINs.');
    end if;
    if v_pin.pin_hash <> private.hash_secret(v_patient::text || ':' || v_code) then
      insert into private.checkin_attempts (operator_id) values (v_uid);
      update private.patient_pins pp set failed = pp.failed + 1,
             locked_until = case when pp.failed + 1 >= 5 then now() + interval '30 minutes' else null end
       where pp.patient_id = v_patient;
      return jsonb_build_object('error', 'Card number or PIN is wrong.');
    end if;
    update private.patient_pins pp set failed = 0, locked_until = null where pp.patient_id = v_patient;
  else
    return jsonb_build_object('error', 'Unknown check-in method');
  end if;

  update public.kiosk_sessions s set ended_at = now()
   where s.operator_id = v_uid and s.ended_at is null and s.expires_at > now();
  insert into public.kiosk_sessions (kiosk_id, operator_id, patient_id, method)
  values (v_kiosk, v_uid, v_patient, p_method) returning id into v_session;
  select to_jsonb(x) into v_view from private.kiosk_patient_view(v_session) x;
  return v_view;
end $$;
revoke all on function public.kiosk_checkin(text, text, text) from public, anon;
grant execute on function public.kiosk_checkin(text, text, text) to authenticated;
