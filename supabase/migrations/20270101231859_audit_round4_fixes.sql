-- Audit round 4 (2027-01-02): fixes from the full security, link and button check.

-- 1. Money: a visit paid in cash or by a sponsor at a health hub was refunded into the patient's
--    app wallet when the patient cancelled it, turning cash or sponsor money into spendable app credit.
--    Now only wallet payments go back to the wallet by themselves. Hub-paid visits are cancelled by
--    LanDu support, who can refund the right person.
create or replace function public.cancel_appointment(p_appointment uuid)
returns void language plpgsql security definer set search_path = '' as $$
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
    if found and p.method <> 'wallet' then
      raise exception 'This visit was paid at a health hub. Ask the hub or LanDu support (Help & support) to cancel it.';
    end if;
    if found then
      update public.payments set status = 'refunded', updated_at = now() where id = p.id;
      update public.wallets set balance_kobo = balance_kobo + p.amount_kobo where user_id = uid;
      insert into public.wallet_transactions (wallet_user_id, amount_kobo, description, payment_id)
      values (uid, p.amount_kobo, 'Refund for cancelled visit', p.id);
    end if;
  end if;
  update public.appointments set status = 'cancelled' where id = a.id;
end $$;

-- 2. Money: an admin refund of a SPONSORED visit no longer lands in the patient's wallet.
--    The sponsor's money is returned to the sponsor outside the app; the payment is marked refunded.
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
  if pay.method <> 'sponsor' then
    insert into public.wallets (user_id, balance_kobo) values (pay.patient_id, 0) on conflict (user_id) do nothing;
    update public.wallets set balance_kobo = balance_kobo + pay.amount_kobo where user_id = pay.patient_id;
    insert into public.wallet_transactions (wallet_user_id, amount_kobo, description, payment_id)
    values (pay.patient_id, pay.amount_kobo, 'Refund', pay.id);
  end if;
  if p_complaint is not null then
    update public.complaints set refund_payment_id = pay.id, updated_at = now() where id = p_complaint;
  end if;
  perform private.audit('payment_refunded', 'payments', pay.id,
    jsonb_build_object('reason', btrim(p_reason), 'amount_kobo', pay.amount_kobo,
                       'to', case when pay.method = 'sponsor' then 'sponsor (outside the app)' else 'patient wallet' end));
end $$;

-- 3. Privacy: a lab attaching a result could point the record at ANY file of that patient
--    (for example a scan the patient never shared), which the ordering doctor could then open.
--    Now a lab may only attach files stored under the new record itself, and only for an open order.
create or replace function public.partner_attach_result(p_record uuid, p_lab_order uuid, p_paths text[])
returns void language plpgsql security definer set search_path = '' as $$
declare r public.records%rowtype; o public.lab_orders%rowtype; p text;
begin
  select * into r from public.records where id = p_record;
  select * into o from public.lab_orders where id = p_lab_order;
  if r.id is null or o.id is null or r.uploaded_by is distinct from auth.uid()
     or r.patient_id <> o.patient_id or not private.is_partner_member(o.partner_id) then
    raise exception 'Not allowed';
  end if;
  if o.status not in ('sent', 'sample_taken', 'result_ready') then raise exception 'This order is not open'; end if;
  if r.created_at < now() - interval '1 hour' then raise exception 'Upload took too long. Start again.'; end if;
  if coalesce(cardinality(p_paths), 0) = 0 then raise exception 'Attach the result file'; end if;
  foreach p in array p_paths loop
    if split_part(p, '/', 1) <> r.patient_id::text or split_part(p, '/', 2) <> r.id::text then raise exception 'Not allowed'; end if;
  end loop;
  update public.records set storage_paths = p_paths, lab_order_id = o.id where id = r.id;
end $$;

-- 4. Record integrity: a patient adding their own reading could fill in "recorded by" with someone
--    else's id (a hub operator or doctor), making it look measured at a hub. Patients may now only
--    send the reading itself.
revoke insert on public.vitals from authenticated;
grant insert (patient_id, kind, value_1, value_2, note, measured_at) on public.vitals to authenticated;

-- 5. Tidy: dependants' id, owner and creation time can't be changed after they are added.
revoke update on public.dependents from authenticated;
grant update (full_name, date_of_birth, sex, relationship, allergies) on public.dependents to authenticated;
