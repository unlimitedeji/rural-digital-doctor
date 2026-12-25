import { Page, State, Stat, useRpc } from '../ui';

type D = { id: string; display_name: string; verified: boolean; visits_completed: number; no_shows: number; cancelled: number; rating: number | null; ratings: number; complaints: number };

export function Quality() {
  const { data, error, loading, reload } = useRpc<D[]>('admin_list_doctors');
  const report = useRpc<{ quality: Record<string, number | null> }>('admin_report', { p_from: new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10), p_to: new Date().toISOString().slice(0, 10) });
  const q = report.data?.quality;
  const rows = (data ?? []).filter((d) => d.visits_completed + d.no_shows + d.cancelled > 0)
    .map((d) => ({ ...d, total: d.visits_completed + d.no_shows + d.cancelled, noShowRate: d.no_shows / Math.max(1, d.visits_completed + d.no_shows) }))
    .sort((a, b) => (a.rating ?? 6) - (b.rating ?? 6) || b.noShowRate - a.noShowRate);
  return (
    <Page title="Service quality" sub="Last 30 days, and each doctor over all time. Lowest-rated first.">
      <div className="stats">
        <Stat label="Average rating, 30 days" value={q?.avg_rating != null ? `${q.avg_rating} ★` : '–'} />
        <Stat label="Ratings given" value={q?.ratings ?? '–'} />
        <Stat label="Complaints" value={q?.complaints ?? '–'} tone={(q?.complaints ?? 0) > 0 ? 'warn' : undefined} />
        <Stat label="Clinical incidents" value={q?.incidents ?? '–'} tone={(q?.incidents ?? 0) > 0 ? 'warn' : undefined} />
      </div>
      <State loading={loading && !data} error={error} empty={!!data && rows.length === 0} onRetry={reload} />
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Doctor</th><th>Rating</th><th>Visits</th><th>No-show rate</th><th>Cancelled</th><th>Complaints</th></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className={(d.rating != null && d.rating < 3.5) || d.noShowRate > 0.15 ? 'flag' : ''}>
                  <td><b>{d.display_name}</b>{!d.verified ? <div className="muted">Suspended</div> : null}</td>
                  <td className="num">{d.rating != null ? `${d.rating} ★ (${d.ratings})` : 'No ratings'}</td>
                  <td className="num">{d.visits_completed}</td>
                  <td className="num">{Math.round(d.noShowRate * 100)}%</td>
                  <td className="num">{d.cancelled}</td>
                  <td className="num">{d.complaints}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">Highlighted: rating under 3.5 or more than 15% no-shows.</p>
        </div>
      ) : null}
    </Page>
  );
}
