import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { supabase, errorText } from './supabase';
import type { Database } from '../../src/types/database';

/** Any LanDu database function. A misspelt name fails the build. */
export type DbFunction = keyof Database['public']['Functions'];

/** Calls a database function and keeps its result, loading state and error. */
export function useRpc<T>(fn: DbFunction, args: Record<string, unknown> = {}, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    const { data: d, error: e } = await supabase.rpc(fn, args as never);
    setLoading(false);
    if (e) {
      setError(errorText(e, 'Could not load. Check your connection and try again.'));
      return;
    }
    setError(null);
    setData(d as T);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fn, JSON.stringify(args), ...deps]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, loading, reload: load };
}

/** Runs an action, then reports success or the database's own error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  async function run(fn: DbFunction, args: Record<string, unknown>, okText: string, after?: () => void) {
    setBusy(true);
    setNote(null);
    const { error } = await supabase.rpc(fn, args as never);
    setBusy(false);
    if (error) setNote({ ok: false, text: errorText(error) });
    else {
      setNote({ ok: true, text: okText });
      after?.();
    }
    return !error;
  }
  return { busy, note, run, setNote };
}

export function Page({ title, sub, actions, children }: { title: string; sub?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <main className="page">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          {sub ? <p className="sub">{sub}</p> : null}
        </div>
        {actions ? <div className="actions">{actions}</div> : null}
      </header>
      {children}
    </main>
  );
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'warn' | 'good' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: 'good' | 'warn' | 'bad' | 'muted' }) {
  return <span className={`badge ${tone ?? ''}`}>{children}</span>;
}

export function Notice({ note }: { note: { ok: boolean; text: string } | null }) {
  if (!note) return null;
  return (
    <div className={`notice ${note.ok ? 'ok' : 'bad'}`} role={note.ok ? 'status' : 'alert'}>
      {note.text}
    </div>
  );
}

export function State({ loading, error, empty, onRetry }: { loading: boolean; error: string | null; empty?: boolean; onRetry?: () => void }) {
  if (error)
    return (
      <div className="state bad" role="alert">
        {error} {onRetry ? <button className="btn ghost" onClick={onRetry}>Try again</button> : null}
      </div>
    );
  if (loading) return <div className="state">Loading…</div>;
  if (empty) return <div className="state">Nothing here yet.</div>;
  return null;
}

/** Asks for a short reason before a consequential action. */
export function ask(question: string, required = true): string | null {
  const answer = window.prompt(question);
  if (answer === null) return null;
  if (required && !answer.trim()) return null;
  return answer.trim();
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button key={o.id} role="tab" aria-selected={value === o.id} className={value === o.id ? 'tab on' : 'tab'} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
