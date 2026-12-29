-- Applied to Supabase project as migration 20261115104130 (admin_reads_profiles).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

-- Admins see the name and phone of people whose identity checks or applications they review.
create policy "admin reads profiles" on public.profiles for select to authenticated
  using (private.is_admin());
