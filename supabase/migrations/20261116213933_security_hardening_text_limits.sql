-- Applied to Supabase project as migration 20261116213933 (security_hardening_text_limits).
-- Exported exactly from supabase_migrations.schema_migrations on 2026-12-29.

do $$
declare
  r record;
  long_cols text[] := array['bio','allergies','conditions','past_surgeries','finding','patient_summary','notes',
                            'reason','advice','diagnosis','instructions','review_note','note','address'];
  lim int;
begin
  for r in select table_name, column_name from information_schema.columns
           where table_schema = 'public' and data_type = 'text'
             and table_name not in ('payments','wallet_transactions') loop
    lim := case when r.column_name = any(long_cols) then 4000 else 300 end;
    execute format('alter table public.%I add constraint %I check (char_length(%I) <= %s)',
                   r.table_name, left(r.table_name || '_' || r.column_name || '_len', 63), r.column_name, lim);
  end loop;
  for r in select table_name, column_name from information_schema.columns
           where table_schema = 'public' and data_type = 'ARRAY' and column_name = 'languages' loop
    execute format('alter table public.%I add constraint %I check (cardinality(%I) <= 10)',
                   r.table_name, r.table_name || '_languages_count', r.column_name);
  end loop;
end $$;
