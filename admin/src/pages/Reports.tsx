import { useState } from 'react';
import { naira, downloadCsv } from '../supabase';
import { Page, State, Stat, useRpc } from '../ui';

type R = {
  period: { from: string; to: string };
  visits: Record<string, number>;
  by_week: { week: string; completed: number }[];
  people: Record<string, number>;
  by_state: { state: string; visits: number }[];
  money: Record<string, number>;
  quality: Record<string, number | null>;
};
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function Reports() {
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 864e5)));
  const [to, setTo] = useState(iso(new Date()));
  const { data, error, loading, reload } = useRpc<R>('admin_report', { p_from: from, p_to: to });
  const max = Math.max(1, ...(data?.by_week ?? []).map((w) => w.completed));

  function exportAll() {
    if (!data) return;
    const rows = [
      ...Object.entries(data.visits).map(([k, v]) => ({ section: 'visits', measure: k, value: v })),
      ...Object.entries(data.people).map(([k, v]) => ({ section: 'people', measure: k, value: v })),
      ...Object.entries(data.money).map(([k, v]) => ({ section: 'money', measure: k, value: k.endsWith('_kobo') ? v / 100 : v })),
      ...Object.entries(data.quality).map(([k, v]) => ({ section: 'quality', measure: k, value: v })),
      ...data.by_state.map((s) => ({ section: 'visits by state', measure: s.state, value: s.visits })),
      ...data.by_week.map((w) => ({ section: 'visits by week', measure: w.week, value: w.completed })),
    ];
    downloadCsv(`landu-report-${from}-to-${to}`, rows);
  }

  return (
    <Page
      title="Reports"
      sub="Operations and impact, for the team, sponsors and partners. Money in naira."
      actions={<>
        <label className="inline">From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="inline">To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button className="btn ghost" onClick={exportAll} disabled={!data}>Export CSV</button>
        <button className="btn ghost" onClick={() => window.print()}>Print / PDF</button>
      </>}
    >
      <State loading={loading && !data} error={error} onRetry={reload} />
      {data ? (
        <>
          <h2>Impact</h2>
          <div className="stats">
            <Stat label="Patients seen" value={data.people.patients_seen} />
            <Stat label="Women seen" value={data.people.women_seen} />
            <Stat label="Completed visits" value={data.visits.completed} />
            <Stat label="Visits at health hubs" value={data.visits.at_hubs} />
          </div>
          <div className="stats">
            <Stat label="New patients" value={data.people.new_patients} />
            <Stat label="Registered at hubs (no phone)" value={data.people.new_from_hubs} />
            <Stat label="Sponsored visits" value={data.money.sponsored_visits} />
            <Stat label="Hospital referrals" value={data.quality.referrals ?? 0} />
          </div>
          <section className="card">
            <h2>Completed visits by week</h2>
            {data.by_week.length ? (
              <div className="bars" role="img" aria-label="Completed visits by week">
                {data.by_week.map((w) => (
                  <div key={w.week} className="bar-col">
                    <div className="bar-val">{w.completed}</div>
                    <div className="bar" style={{ height: `${(w.completed / max) * 140}px` }} />
                    <div className="bar-lab">{new Date(w.week).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</div>
                  </div>
                ))}
              </div>
            ) : <p className="muted">No completed visits in this period.</p>}
          </section>
          <div className="two">
            <section className="card">
              <h2>Visits</h2>
              <table><tbody>
                <tr><td>Video</td><td className="num">{data.visits.video}</td></tr>
                <tr><td>Audio</td><td className="num">{data.visits.audio}</td></tr>
                <tr><td>Clinic</td><td className="num">{data.visits.clinic}</td></tr>
                <tr><td>Cancelled</td><td className="num">{data.visits.cancelled}</td></tr>
                <tr><td>No-show</td><td className="num">{data.visits.no_show}</td></tr>
              </tbody></table>
            </section>
            <section className="card">
              <h2>By state</h2>
              <table><tbody>{data.by_state.map((s) => <tr key={s.state}><td>{s.state}</td><td className="num">{s.visits}</td></tr>)}</tbody></table>
            </section>
          </div>
          <h2>Money and quality</h2>
          <div className="stats">
            <Stat label="Paid in" value={naira(data.money.paid_kobo)} />
            <Stat label="Hub cash" value={naira(data.money.hub_cash_kobo)} />
            <Stat label="Sponsored value" value={naira(data.money.sponsored_kobo)} />
            <Stat label="Refunded" value={naira(data.money.refunded_kobo)} />
          </div>
          <div className="stats">
            <Stat label="Paid to doctors" value={naira(data.money.settled_kobo)} />
            <Stat label="Average rating" value={data.quality.avg_rating != null ? `${data.quality.avg_rating} ★` : '–'} />
            <Stat label="Complaints" value={data.quality.complaints ?? 0} />
            <Stat label="Clinical incidents" value={data.quality.incidents ?? 0} />
          </div>
        </>
      ) : null}
    </Page>
  );
}
