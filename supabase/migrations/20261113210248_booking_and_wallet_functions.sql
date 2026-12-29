-- Applied to Supabase project as migration 20261113210248 (booking_and_wallet_functions).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- Booking defaults now also free a slot whose unpaid hold is older than 15 minutes.
create or replace function public.set_appointment_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d public.doctors%rowtype;
begin
  select * into d from public.doctors where id = new.doctor_id and verified;
  if not found then raise exception 'Doctor not available'; end if;
  if new.starts_at <= now() then raise exception 'That time has passed'; end if;
  update public.appointments set status = 'cancelled'
   where doctor_id = new.doctor_id and starts_at = new.starts_at
     and status = 'pending_payment' and created_at < now() - interval '15 minutes';
  new.fee_kobo := case new.mode
    when 'video' then d.fee_video_kobo
    when 'audio' then d.fee_audio_kobo
    else d.fee_clinic_kobo end;
  new.ends_at := new.starts_at + make_interval(mins => d.slot_minutes);
  new.status := 'pending_payment';
  return new;
end $$;
revoke execute on function public.set_appointment_defaults() from public, anon, authenticated;

-- Times already taken for a doctor, with no patient details, so the app can hide them.
create function public.booked_slots(p_doctor uuid, p_from timestamptz, p_to timestamptz)
returns setof timestamptz
language sql stable security definer set search_path = '' as $$
  select a.starts_at from public.appointments a
  where a.doctor_id = p_doctor and a.starts_at >= p_from and a.starts_at < p_to
    and (a.status in ('confirmed','in_progress')
         or (a.status = 'pending_payment' and a.created_at >= now() - interval '15 minutes'));
$$;
revoke execute on function public.booked_slots(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.booked_slots(uuid, timestamptz, timestamptz) to authenticated;

-- Pay for a visit from the wallet. The money is held until the visit is completed.
create function public.pay_with_wallet(p_appointment uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  a public.appointments%rowtype;
  bal bigint;
  pay_id uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into a from public.appointments where id = p_appointment and patient_id = uid for update;
  if not found then raise exception 'Visit not found'; end if;
  if a.status <> 'pending_payment' then raise exception 'This visit is not waiting for payment'; end if;
  select balance_kobo into bal from public.wallets where user_id = uid for update;
  if bal is null or bal < a.fee_kobo then raise exception 'Not enough money in your wallet'; end if;
  update public.wallets set balance_kobo = balance_kobo - a.fee_kobo where user_id = uid;
  insert into public.payments (appointment_id, patient_id, amount_kobo, method, status)
  values (a.id, uid, a.fee_kobo, 'wallet', 'held') returning id into pay_id;
  insert into public.wallet_transactions (wallet_user_id, amount_kobo, description, payment_id)
  values (uid, -a.fee_kobo, 'Doctor visit', pay_id);
  update public.appointments set status = 'confirmed' where id = a.id;
  return pay_id;
end $$;
revoke execute on function public.pay_with_wallet(uuid) from public, anon;
grant execute on function public.pay_with_wallet(uuid) to authenticated;

-- Patient cancels before the visit starts. A paid visit is refunded in full to the wallet.
create function public.cancel_appointment(p_appointment uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  a public.appointments%rowtype;
  p public.payments%rowtype;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into a from public.appointments where id = p_appointment and patient_id = uid for update;
  if not found then raise exception 'Visit not found'; end if;
  if a.status not in ('pending_payment','confirmed') then raise exception 'This visit can no longer be cancelled'; end if;
  if a.status = 'confirmed' and a.starts_at <= now() then raise exception 'This visit has already started'; end if;
  if a.status = 'confirmed' then
    select * into p from public.payments where appointment_id = a.id and status = 'held' for update;
    if found then
      update public.payments set status = 'refunded', updated_at = now() where id = p.id;
      update public.wallets set balance_kobo = balance_kobo + p.amount_kobo where user_id = uid;
      insert into public.wallet_transactions (wallet_user_id, amount_kobo, description, payment_id)
      values (uid, p.amount_kobo, 'Refund for cancelled visit', p.id);
    end if;
  end if;
  update public.appointments set status = 'cancelled' where id = a.id;
end $$;
revoke execute on function public.cancel_appointment(uuid) from public, anon;
grant execute on function public.cancel_appointment(uuid) to authenticated;

-- Doctor moves their own visit forward. Completing a visit releases the held payment.
create function public.doctor_update_visit(p_appointment uuid, p_status public.appointment_status) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  a public.appointments%rowtype;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into a from public.appointments where id = p_appointment and doctor_id = uid for update;
  if not found then raise exception 'Visit not found'; end if;
  if not ((a.status = 'confirmed' and p_status in ('in_progress','no_show'))
       or (a.status = 'in_progress' and p_status = 'completed')) then
    raise exception 'That change is not allowed';
  end if;
  update public.appointments set status = p_status where id = a.id;
  if p_status = 'completed' then
    update public.payments set status = 'released', updated_at = now()
     where appointment_id = a.id and status = 'held';
  end if;
end $$;
revoke execute on function public.doctor_update_visit(uuid, public.appointment_status) from public, anon;
grant execute on function public.doctor_update_visit(uuid, public.appointment_status) to authenticated;
