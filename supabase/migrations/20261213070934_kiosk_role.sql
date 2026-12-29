-- Applied to Supabase project as migration 20261213070934 (kiosk_role).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

alter type public.user_role add value if not exists 'kiosk';
