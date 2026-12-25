import { useState } from 'react';
import { when, downloadCsv } from '../supabase';
import { Badge, Page, State, Tabs, useRpc } from '../ui';

type L = { at: string; kind: string; who: string; what: string; detail: string };

export function AccessLog() {
  const [kind, setKind] = useState<'' | 'admin' | 'hub check-in'>('');
  const { data, error, loading, reload } = useRpc<L[]>('admin_access_log', { p_limit: 500 });
  const rows = (data ?? []).filter((r) => !kind || r.kind === kind);
  return (
    <Page title="Security & access log" sub="Every admin action and every hub check-in. Entries can't be edited or deleted." actions={<><button className="btn ghost" onClick={reload}>Refresh</button><button className="btn ghost" onClick={() => downloadCsv('landu-access-log', rows)}>Export CSV</button></>}>
      <Tabs value={kind} onChange={setKind} options={[{ id: '', label: 'Everything' }, { id: 'admin', label: 'Admin actions' }, { id: 'hub check-in', label: 'Hub check-ins' }]} />
      <State loading={loading && !data} error={error} empty={!!data && rows.length === 0} onRetry={reload} />
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>When</th><th>Type</th><th>Who</th><th>What</th><th>Detail</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{when(r.at)}</td>
                  <td><Badge tone={r.kind === 'admin' ? 'warn' : 'muted'}>{r.kind}</Badge></td>
                  <td>{r.who}</td>
                  <td>{r.what.replace(/_/g, ' ')}</td>
                  <td className="muted small">{r.detail === '{}' ? '' : r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <p className="hint">Sign-in history for each account is in Supabase › Authentication › Audit Logs.</p>
    </Page>
  );
}
