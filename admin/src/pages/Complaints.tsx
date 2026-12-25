import { useState } from 'react';
import { naira, when } from '../supabase';
import { Badge, Notice, Page, State, Tabs, ask, useAction, useRpc } from '../ui';

type C = {
  id: string; created_at: string; category: string; message: string; status: string; resolution: string | null; person: string; person_email: string | null;
  appointment_id: string | null; visit_at: string | null; doctor: string | null; payment_id: string | null; payment_kobo: number | null; payment_status: string | null; refunded: boolean;
};
const TONE: Record<string, 'warn' | 'good' | 'muted'> = { open: 'warn', in_review: 'warn', resolved: 'good', rejected: 'muted' };

export function Complaints() {
  const [status, setStatus] = useState<'' | 'open' | 'in_review' | 'resolved' | 'rejected'>('');
  const { data, error, loading, reload } = useRpc<C[]>('admin_list_complaints', { p_status: status || null });
  const { busy, note, run } = useAction();
  const close = (c: C, s: 'resolved' | 'rejected') => {
    const r = ask(s === 'resolved' ? 'What was done? The person will see this.' : 'Why is this complaint not upheld? The person will see this.');
    if (r) run('admin_update_complaint', { p_id: c.id, p_status: s, p_resolution: r }, 'Updated.', reload);
  };
  return (
    <Page title="Complaints & refunds" sub="From Help & support in the app. Refunds go back to the patient's LanDu wallet.">
      <Tabs value={status} onChange={setStatus} options={[{ id: '', label: 'All' }, { id: 'open', label: 'Open' }, { id: 'in_review', label: 'In review' }, { id: 'resolved', label: 'Resolved' }, { id: 'rejected', label: 'Not upheld' }]} />
      <Notice note={note} />
      <State loading={loading && !data} error={error} empty={!!data && data.length === 0} onRetry={reload} />
      <div className="cards">
        {(data ?? []).map((c) => (
          <article key={c.id} className="card">
            <div className="row-between">
              <div className="row"><Badge tone={TONE[c.status]}>{c.status.replace('_', ' ')}</Badge><Badge>{c.category}</Badge></div>
              <span className="muted">{when(c.created_at)}</span>
            </div>
            <p className="quote">{c.message}</p>
            <p className="muted">From {c.person}{c.person_email ? ` · ${c.person_email}` : ''}</p>
            {c.appointment_id ? <p className="muted">Visit {when(c.visit_at)} with {c.doctor} · {naira(c.payment_kobo)} {c.payment_status ?? ''}{c.refunded ? ' · refunded' : ''}</p> : null}
            {c.resolution ? <p><b>Outcome:</b> {c.resolution}</p> : null}
            {['open', 'in_review'].includes(c.status) ? (
              <div className="row">
                {c.status === 'open' ? <button className="btn ghost small" disabled={busy} onClick={() => run('admin_update_complaint', { p_id: c.id, p_status: 'in_review' }, 'Marked in review.', reload)}>Start review</button> : null}
                {c.payment_id && !c.refunded && ['held', 'released'].includes(c.payment_status ?? '') ? (
                  <button className="btn ghost small" disabled={busy} onClick={() => { const r = ask(`Refund ${naira(c.payment_kobo)} to ${c.person}'s LanDu wallet. Reason:`); if (r && window.confirm('Refund now? This cannot be undone.')) run('admin_refund_payment', { p_payment: c.payment_id, p_reason: r, p_complaint: c.id }, 'Refunded to wallet.', reload); }}>Refund {naira(c.payment_kobo)}</button>
                ) : null}
                <button className="btn small" disabled={busy} onClick={() => close(c, 'resolved')}>Resolve</button>
                <button className="btn ghost small" disabled={busy} onClick={() => close(c, 'rejected')}>Not upheld</button>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </Page>
  );
}
