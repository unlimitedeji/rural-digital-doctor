-- Applied to Supabase project as migration 20261220170623 (private_notifications).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

create extension if not exists pg_net;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('result_in','result_ready','test_ordered','order_received','visit_booked','visit_confirmed','visit_cancelled','application_reviewed')),
  ref_table text not null check (ref_table in ('records', 'lab_orders', 'appointments', 'provider_applications')),
  ref_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_created on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "own notifications: read" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own notifications: mark read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke insert, delete, update on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create table public.push_devices (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,}\]$'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);
alter table public.push_devices enable row level security;
create policy "own devices: read" on public.push_devices
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.push_devices from anon, authenticated;
grant select on public.push_devices to authenticated;

create or replace function public.register_push_device(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.push_devices (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now();
end $$;

create or replace function public.unregister_push_device(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_devices where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.register_push_device(text, text) from public, anon;
revoke all on function public.unregister_push_device(text) from public, anon;
grant execute on function public.register_push_device(text, text) to authenticated;
grant execute on function public.unregister_push_device(text) to authenticated;

create or replace function public.mark_notifications_read(p_id uuid default null)
returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_id is null or id = p_id);
$$;
revoke all on function public.mark_notifications_read(uuid) from public, anon;
grant execute on function public.mark_notifications_read(uuid) to authenticated;

create or replace function private.notify(p_user uuid, p_kind text, p_table text, p_ref uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, ref_table, ref_id)
  select p_user, p_kind, p_table, p_ref where p_user is not null;
$$;
revoke all on function private.notify(uuid, text, text, uuid) from public, anon, authenticated;

create or replace function private.on_record_share() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(new.doctor_id, 'result_in', 'records', new.record_id);
  return new;
end $$;
create trigger notify_record_share after insert on public.record_shares
  for each row execute function private.on_record_share();

create or replace function private.on_lab_order() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  if tg_op = 'INSERT' then
    perform private.notify(new.patient_id, 'test_ordered', 'lab_orders', new.id);
  end if;
  if new.partner_id is not null and (tg_op = 'INSERT' or old.partner_id is distinct from new.partner_id) then
    for m in select user_id from public.partner_members where partner_id = new.partner_id loop
      perform private.notify(m.user_id, 'order_received', 'lab_orders', new.id);
    end loop;
  end if;
  if tg_op = 'UPDATE' and new.status = 'result_ready' and old.status is distinct from 'result_ready' then
    perform private.notify(new.patient_id, 'result_ready', 'lab_orders', new.id);
  end if;
  return new;
end $$;
create trigger notify_lab_order after insert or update of status, partner_id on public.lab_orders
  for each row execute function private.on_lab_order();

create or replace function private.on_appointment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    perform private.notify(new.patient_id, 'visit_confirmed', 'appointments', new.id);
    perform private.notify(new.doctor_id, 'visit_booked', 'appointments', new.id);
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status is distinct from 'cancelled'
        and old.status <> 'pending_payment' then
    if auth.uid() is distinct from new.patient_id then
      perform private.notify(new.patient_id, 'visit_cancelled', 'appointments', new.id);
    end if;
    if auth.uid() is distinct from new.doctor_id then
      perform private.notify(new.doctor_id, 'visit_cancelled', 'appointments', new.id);
    end if;
  end if;
  return new;
end $$;
create trigger notify_appointment after insert or update of status on public.appointments
  for each row execute function private.on_appointment();

create or replace function private.on_application() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'pending' and old.status = 'pending' then
    perform private.notify(new.user_id, 'application_reviewed', 'provider_applications', new.id);
  end if;
  return new;
end $$;
create trigger notify_application after update of status on public.provider_applications
  for each row execute function private.on_application();

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_hook_secret', 'send-push webhook secret')
where not exists (select 1 from vault.secrets where name = 'push_hook_secret');

create or replace function private.on_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare secret text;
begin
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_hook_secret';
  if secret is null then return new; end if;
  perform net.http_post(
    url := 'https://nspcfsujugrfagievcos.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret),
    body := jsonb_build_object('notification_id', new.id),
    timeout_milliseconds := 5000
  );
  return new;
end $$;
create trigger deliver_notification after insert on public.notifications
  for each row execute function private.on_notification();

create or replace function public.push_hook_secret_ok(p_secret text)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'push_hook_secret' and decrypted_secret = p_secret);
$$;
revoke all on function public.push_hook_secret_ok(text) from public, anon, authenticated;
grant execute on function public.push_hook_secret_ok(text) to service_role;
