import { useState } from 'react';
import { naira, when, downloadCsv } from '../supabase';
import { Badge, Notice, Page, State, ask, useAction, useRpc } from '../ui';

type V = {
  id: string; starts_at: string; status: string; mode: string; fee_kobo: number; patient: string; doctor: string; hub: string | null;
  payment_id: string | null; payment_method: string | null; payment_status: string | null;
};
const TONE: Record<string, 'good' | 'warn' | 'bad' | 'muted'> = { completed: 'good', confirmed: 'good', in_progress: 'warn', pending_payment: 'warn', cancelled: 'muted', no_show: 'bad' };
const LABEL: Record<string, string> = { pending_payment: 'Unpaid', confirmed: 'Confirmed', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' };

export function Visits() {
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useRpc<V[]>('admin_list_appointments', { p_status: status || null, p_limit: 300 });
  const { busy, note, run } = useAction();
  return (
    <Page
      title="Visits"
      sub="Appointments and consultations. Clinical notes stay between doctor and patient."
      actions={<>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All</option>
          {Object.entries(LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn ghost" onClick={() => data && downloadCsv('landu-visits', data)}>Export CSV</button>
      </>}
    >
      <Notice note={note} />
      <State loading={loading && !data} error={error} empty={!!data && data.length === 0} onRetry={reload} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>When</th><th>Patient</th><th>Doctor</th><th>Type</th><th>Fee</th><th>Payment</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.map((v) => (
                <tr key={v.id}>
                  <td>{when(v.starts_at)}</td>
                  <td>{v.patient}{v.hub ? <div className="muted">at {v.hub}</div> : null}</td>
                  <td>{v.doctor}</td>
                  <td>{v.mode}</td>
                  <td className="num">{naira(v.fee_kobo)}</td>
                  <td>{v.payment_method ? `${v.payment_method === 'agent' ? 'hub cash' : v.payment_method} · ${v.payment_status}` : '–'}</td>
                  <td><Badge tone={TONE[v.status]}>{LABEL[v.status] ?? v.status}</Badge></td>
                  <td>
                    {['pending_payment', 'confirmed', 'in_progress'].includes(v.status) ? (
                      <button className="btn ghost small" disabled={busy} onClick={() => { const r = ask('Why cancel this visit? A paid visit is refunded to the patient\'s LanDu wallet.'); if (r) run('admin_cancel_appointment', { p_appointment: v.id, p_reason: r }, 'Visit cancelled.', reload); }}>Cancel</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Page>
  );
}
