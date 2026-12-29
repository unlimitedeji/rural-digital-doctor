-- Applied to Supabase project as migration 20261124233930 (provider_invites).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- Doctors the admin has invited. Admin-only: phone, email and licence details never reach patients.
create table public.provider_invites (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text check (char_length(phone) <= 30),
  email text check (char_length(email) <= 200 and (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  mdcn_number text check (char_length(mdcn_number) <= 40),
  specialty text check (char_length(specialty) <= 120),
  note text check (char_length(note) <= 500),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index provider_invites_email_key on public.provider_invites (lower(email)) where email is not null;
alter table public.provider_invites enable row level security;
create policy "admin manages invites" on public.provider_invites for all to authenticated
  using (private.is_admin()) with check (private.is_admin());
revoke all on public.provider_invites from anon, authenticated;
grant select, delete on public.provider_invites to authenticated;
grant insert (full_name, phone, email, mdcn_number, specialty, note) on public.provider_invites to authenticated;
grant update (full_name, phone, email, mdcn_number, specialty, note, updated_at) on public.provider_invites to authenticated;

-- The admin's list, with progress worked out from the doctor's own account (matched by email).
create or replace function public.list_provider_invites()
returns table(id uuid, full_name text, phone text, email text, mdcn_number text, specialty text, note text, progress text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select i.id, i.full_name, i.phone, i.email, i.mdcn_number, i.specialty, i.note,
      case
        when exists (select 1 from auth.users u join public.doctors d on d.id = u.id and d.verified
                     where i.email is not null and lower(u.email) = lower(i.email)) then 'approved'
        when exists (select 1 from auth.users u join public.provider_applications a on a.user_id = u.id and a.status = 'pending'
                     where i.email is not null and lower(u.email) = lower(i.email)) then 'applied'
        when exists (select 1 from auth.users u where i.email is not null and lower(u.email) = lower(i.email)) then 'signed_up'
        else 'invited' end,
      i.created_at
    from public.provider_invites i
    order by i.full_name;
end $$;
revoke all on function public.list_provider_invites() from public, anon;
grant execute on function public.list_provider_invites() to authenticated;

-- A doctor who was invited sees their own invite details, to pre-fill the application form.
create or replace function public.my_invite()
returns table(full_name text, phone text, mdcn_number text, specialty text)
language sql stable security definer set search_path = '' as $$
  select i.full_name, i.phone, i.mdcn_number, i.specialty
  from public.provider_invites i
  join auth.users u on u.id = (select auth.uid())
  where i.email is not null and lower(i.email) = lower(u.email)
  limit 1;
$$;
revoke all on function public.my_invite() from public, anon;
grant execute on function public.my_invite() to authenticated;

-- [Personal data removed from the repository copy] The applied migration also inserted the first
-- 10 invited doctors (names, and one doctor's phone and email). That list lives only in the database
-- and is managed from the admin Invites screen; it is not needed to rebuild the schema.
