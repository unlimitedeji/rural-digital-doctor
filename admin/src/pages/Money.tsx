import { useState } from 'react';
import { naira, day, downloadCsv } from '../supabase';
import { Badge, Notice, Page, State, Stat, ask, useAction, useRpc } from '../ui';

type Prev = { doctor_id: string; doctor: string; visits: number; gross_kobo: number; commission_kobo: number; net_kobo: number };
type S = { id: string; doctor: string; period_start: string; period_end: string; visits: number; gross_kobo: number; commission_kobo: number; net_kobo: number; status: string; paid_reference: string | null; paid_at: string | null };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const lastMonth = () => {
  const now = new Date();
  return { from: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: iso(new Date(now.getFullYear(), now.getMonth(), 0)) };
};

export function Money() {
  const [period, setPeriod] = useState(lastMonth);
  const overview = useRpc<Record<string, number>>('admin_overview');
  const preview = useRpc<Prev[]>('admin_settlement_preview', { p_from: period.from, p_to: period.to });
  const list = useRpc<S[]>('admin_list_settlements');
  const { busy, note, run } = useAction();
  const pct = overview.data?.commission_percent ?? 0;
  const total = (preview.data ?? []).reduce((n, r) => n + r.net_kobo, 0);
  const refresh = () => { preview.reload(); list.reload(); overview.reload(); };

  return (
    <Page title="Payments & settlements" sub="LanDu holds each visit fee until the visit is completed, then pays doctors in settlements.">
      <Notice note={note} />
      <div className="stats">
        <Stat label="Paid in, 30 days" value={naira(overview.data?.revenue_30d_kobo)} />
        <Stat label="Owed to doctors (pending)" value={naira(overview.data?.settlements_pending_kobo)} tone="warn" />
        <Stat label="LanDu commission" value={`${pct}%`} />
      </div>
      <section className="card">
        <div className="row-between">
          <h2>Commission</h2>
          <button className="btn ghost small" disabled={busy} onClick={() => {
            const v = ask(`LanDu's share of each doctor fee, in percent (now ${pct}%). 0 to 50:`);
            if (v === null) return;
            const n = Number(v);
            if (Number.isNaN(n) || n < 0 || n > 50) return alert('Enter a number from 0 to 50.');
            if (window.confirm(`Set commission to ${n}%? It applies to settlements created from now on.`)) run('admin_set_commission', { p_percent: n }, `Commission set to ${n}%.`, refresh);
          }}>Change</button>
        </div>
        <p className="hint">Applies to settlements created after the change. Doctors should be told before it changes.</p>
      </section>

      <section className="card">
        <div className="row-between">
          <h2>New settlement</h2>
          <div className="row">
            <label className="inline">From <input type="date" value={period.from} onChange={(e) => setPeriod({ ...period, from: e.target.value })} /></label>
            <label className="inline">To <input type="date" value={period.to} onChange={(e) => setPeriod({ ...period, to: e.target.value })} /></label>
          </div>
        </div>
        <State loading={preview.loading && !preview.data} error={preview.error} empty={!!preview.data && preview.data.length === 0} />
        {preview.data?.length ? (
          <>
            <table>
              <thead><tr><th>Doctor</th><th>Completed paid visits</th><th>Fees</th><th>Commission ({pct}%)</th><th>Doctor gets</th></tr></thead>
              <tbody>
                {preview.data.map((r) => (
                  <tr key={r.doctor_id}><td>{r.doctor}</td><td className="num">{r.visits}</td><td className="num">{naira(r.gross_kobo)}</td><td className="num">{naira(r.commission_kobo)}</td><td className="num"><b>{naira(r.net_kobo)}</b></td></tr>
                ))}
              </tbody>
            </table>
            <div className="row">
              <button className="btn" disabled={busy} onClick={() => window.confirm(`Create settlements for ${preview.data!.length} doctor(s), ${naira(total)} in all?`) && run('admin_create_settlements', { p_from: period.from, p_to: period.to }, 'Settlements created. Pay each doctor by bank transfer, then mark it paid below.', refresh)}>
                Create settlements ({naira(total)})
              </button>
            </div>
          </>
        ) : null}
      </section>

      <section className="card">
        <div className="row-between">
          <h2>Settlement history</h2>
          <button className="btn ghost small" onClick={() => list.data && downloadCsv('landu-settlements', list.data)}>Export CSV</button>
        </div>
        <State loading={list.loading && !list.data} error={list.error} empty={!!list.data && list.data.length === 0} />
        {list.data?.length ? (
          <table>
            <thead><tr><th>Doctor</th><th>Period</th><th>Visits</th><th>Fees</th><th>Commission</th><th>Doctor gets</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {list.data.map((s) => (
                <tr key={s.id}>
                  <td>{s.doctor}</td>
                  <td>{day(s.period_start)} – {day(s.period_end)}</td>
                  <td className="num">{s.visits}</td>
                  <td className="num">{naira(s.gross_kobo)}</td>
                  <td className="num">{naira(s.commission_kobo)}</td>
                  <td className="num"><b>{naira(s.net_kobo)}</b></td>
                  <td>{s.status === 'paid' ? <Badge tone="good">Paid {day(s.paid_at)}</Badge> : <Badge tone="warn">To pay</Badge>}{s.paid_reference ? <div className="muted">Ref {s.paid_reference}</div> : null}</td>
                  <td>{s.status === 'pending' ? (
                    <button className="btn ghost small" disabled={busy} onClick={() => { const r = ask(`Bank transfer reference for ${naira(s.net_kobo)} to ${s.doctor}:`); if (r) run('admin_mark_settlement_paid', { p_settlement: s.id, p_reference: r }, 'Marked paid.', refresh); }}>Mark paid</button>
                  ) : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
    </Page>
  );
}
