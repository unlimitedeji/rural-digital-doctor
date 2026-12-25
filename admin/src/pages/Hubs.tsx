import { naira, day, downloadCsv } from '../supabase';
import { Badge, Notice, Page, State, ask, useAction, useRpc } from '../ui';

type H = {
  id: string; name: string; town: string | null; state: string | null; phone: string | null; active: boolean; operators: number;
  checkins_today: number; checkins_30d: number; registrations_30d: number; visits_30d: number; cash_30d_kobo: number; sponsored_30d: number; created_at: string;
};

export function Hubs() {
  const { data, error, loading, reload } = useRpc<H[]>('admin_list_hubs');
  const { busy, note, run } = useAction();
  return (
    <Page title="Health hubs" sub="Activity at each hub. New hubs join through Approvals." actions={<><button className="btn ghost" onClick={reload}>Refresh</button><button className="btn ghost" onClick={() => data && downloadCsv('landu-hubs', data)}>Export CSV</button></>}>
      <Notice note={note} />
      <State loading={loading && !data} error={error} empty={!!data && data.length === 0} onRetry={reload} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Hub</th><th>Operators</th><th>Check-ins today</th><th>Check-ins 30 days</th><th>Registered 30 days</th><th>Visits 30 days</th><th>Cash 30 days</th><th>Sponsored 30 days</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.map((h) => (
                <tr key={h.id}>
                  <td><b>{h.name}</b><div className="muted">{[h.town, h.state].filter(Boolean).join(', ')} · since {day(h.created_at)}</div></td>
                  <td className="num">{h.operators}</td>
                  <td className="num">{h.checkins_today}</td>
                  <td className="num">{h.checkins_30d}</td>
                  <td className="num">{h.registrations_30d}</td>
                  <td className="num">{h.visits_30d}</td>
                  <td className="num">{naira(h.cash_30d_kobo)}</td>
                  <td className="num">{h.sponsored_30d}</td>
                  <td>{h.active ? <Badge tone="good">Open</Badge> : <Badge tone="bad">Closed</Badge>}</td>
                  <td>
                    {h.active ? (
                      <button className="btn ghost small" disabled={busy} onClick={() => { const r = ask(`Why close ${h.name}? Its check-ins end now.`); if (r) run('admin_set_hub_active', { p_hub: h.id, p_active: false, p_note: r }, 'Hub closed.', reload); }}>Close</button>
                    ) : (
                      <button className="btn ghost small" disabled={busy} onClick={() => { const r = ask(`Note for reopening ${h.name}:`); if (r) run('admin_set_hub_active', { p_hub: h.id, p_active: true, p_note: r }, 'Hub reopened.', reload); }}>Reopen</button>
                    )}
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
