-- Security audit, round 3 (24 Dec 2026). Applied as migration audit_round3_hardening.
-- 1. pg_net: app users must never be able to make the database send web requests or read replies.
revoke execute on all functions in schema net from anon, authenticated;
revoke select, insert, update, delete on all tables in schema net from anon, authenticated;
revoke usage on schema net from anon, authenticated;
-- 2. Signed-out visitors get no table rights on the new notification tables.
revoke all on public.notifications, public.push_devices from anon;
-- 3. kiosk_checkin: unknown card, card with no PIN and locked card give the same answer
--    ("Card number or PIN is wrong.") and all count toward the 5-tries-per-10-minutes limit.
--    Full function body: see the migration as applied (same as 20261213_kiosks.sql's
--    kiosk_checkin_counts_failures version, with that change).
