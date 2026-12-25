import { useState } from 'react';
import { when, day, downloadCsv } from '../supabase';
import { Badge, Notice, Page, State, Tabs, ask, useAction, useRpc } from '../ui';

type I = { id: string; created_at: string; severity: string; category: string; description: string; status: string; outcome: string | null; reported_by: string; reporter_role: string; visit_at: string | null; doctor: string | null };
type R = { id: string; created_at: string; refer_to: string; urgency: string; doctor: string; patient: string; patient_state: string | null };
const SEV: Record<string, 'bad' | 'warn' | 'muted'> = { critical: 'bad', severe: 'bad', moderate: 'warn', low: 'muted' };

export function Incidents() {
  const [tab, setTab] = useState<'incidents' | 'referrals'>('incidents');
  const inc = useRpc<I[]>('admin_list_incidents', {});
  const ref = useRpc<R[]>('admin_list_referrals', {});
  const { busy, note, run } = useAction();
  return (
    <Page title="Referrals & clinical incidents" sub="Incidents are reported by doctors and patients. Referral reasons are clinical and stay in the patient's record.">
      <Tabs value={tab} onChange={setTab} options={[{ id: 'incidents', label: 'Clinical incidents' }, { id: 'referrals', label: 'Hospital referrals' }]} />
      <Notice note={note} />
      {tab === 'incidents' ? (
        <>
          <State loading={inc.loading && !inc.data} error={inc.error} empty={!!inc.data && inc.data.length === 0} onRetry={inc.reload} />
          <div className="cards">
            {(inc.data ?? []).map((i) => (
              <article key={i.id} className="card">
                <div className="row-between">
                  <div className="row"><Badge tone={SEV[i.severity]}>{i.severity}</Badge><Badge>{i.category}</Badge><Badge tone={i.status === 'closed' ? 'good' : 'warn'}>{i.status}</Badge></div>
                  <span className="muted">{when(i.created_at)}</span>
                </div>
                <p className="quote">{i.description}</p>
                <p className="muted">Reported by {i.reported_by} ({i.reporter_role}){i.doctor ? ` · visit ${when(i.visit_at)} with ${i.doctor}` : ''}</p>
                {i.outcome ? <p><b>Outcome:</b> {i.outcome}</p> : null}
                {i.status !== 'closed' ? (
                  <div className="row">
                    {i.status === 'open' ? <button className="btn ghost small" disabled={busy} onClick={() => run('admin_update_incident', { p_id: i.id, p_status: 'investigating' }, 'Investigating.', inc.reload)}>Start investigation</button> : null}
                    <button className="btn small" disabled={busy} onClick={() => { const r = ask('Outcome and what was changed:'); if (r) run('admin_update_incident', { p_id: i.id, p_status: 'closed', p_outcome: r }, 'Closed.', inc.reload); }}>Close with outcome</button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="row"><button className="btn ghost small" onClick={() => ref.data && downloadCsv('landu-referrals', ref.data)}>Export CSV</button></div>
          <State loading={ref.loading && !ref.data} error={ref.error} empty={!!ref.data && ref.data.length === 0} onRetry={ref.reload} />
          {ref.data?.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Referred to</th><th>Urgency</th><th>Doctor</th><th>Patient</th><th>State</th></tr></thead>
                <tbody>{ref.data.map((r) => <tr key={r.id}><td>{day(r.created_at)}</td><td>{r.refer_to}</td><td><Badge tone={r.urgency === 'emergency' || r.urgency === 'urgent' ? 'bad' : 'muted'}>{r.urgency}</Badge></td><td>{r.doctor}</td><td>{r.patient}</td><td>{r.patient_state ?? '–'}</td></tr>)}</tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
    </Page>
  );
}
