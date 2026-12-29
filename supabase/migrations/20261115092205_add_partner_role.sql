-- Applied to Supabase project as migration 20261115092205 (add_partner_role).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

alter type public.user_role add value if not exists 'partner';
