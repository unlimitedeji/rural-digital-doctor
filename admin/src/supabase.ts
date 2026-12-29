import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../src/types/database';

// Public values: the publishable key is designed to be shipped to browsers. Every admin
// action is checked again in the database (admin role + two-step sign-in).
// Same generated database types as the phone app (../../src/types/database.ts).
export const supabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL ?? 'https://nspcfsujugrfagievcos.supabase.co',
  import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_bnMzjZ_CBHD5biOsdP6GXg_JLTcXh8q',
  {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      // Signed in for this browser tab only: closing the tab signs out.
      storage: window.sessionStorage,
    },
  },
);

type AnyError = { code?: string; message?: string } | null | undefined;

/** Only messages written by LanDu's own database checks are shown; anything else gets a plain fallback. */
export function errorText(err: AnyError, fallback = 'Something went wrong. Try again.'): string {
  if (err?.code === 'P0001' && err.message) return err.message;
  return fallback;
}

export const naira = (kobo: number | null | undefined) => '₦' + Math.round((kobo ?? 0) / 100).toLocaleString('en-NG');

export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '–';

export const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';

/** Downloads rows as a CSV file (opens in Excel or Google Sheets). */
export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    // Neutralise spreadsheet formulas in cells (=, +, -, @ at the start).
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
