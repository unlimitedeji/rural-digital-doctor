import { useState } from 'react';
import { day, when, downloadCsv } from '../supabase';
import { Badge, Page, State, Tabs, useRpc } from '../ui';

type P = {
  id: string; full_name: string; role: string; email: string | null; phone: string | null; landu_number: string | null; state: string | null; town: string | null;
  created_at: string; identity_verified: boolean; registered_at_hub: string | null; last_sign_in_at: string | null; total: number;
};

export function People() {
  const [role, setRole] = useState<'patient' | 'kiosk' | 'partner' | 'admin'>('patient');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const { data, error, loading, reload } = useRpc<P[]>('admin_list_people', { p_role: role, p_search: search || null, p_limit: 50, p_offset: page * 50 });
  const total = data?.[0]?.total ?? 0;
  return (
    <Page
      title="Patients & operators"
      sub="Contact and account details only. Health records are never shown here."
      actions={
        <form onSubmit={(e) => { e.preventDefault(); setPage(0); setSearch(q); }} className="row">
          <input className="search" placeholder="Name, email, phone or LD- card" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn ghost">Search</button>
          <button type="button" className="btn ghost" onClick={() => data && downloadCsv(`landu-${role}s`, data.map(({ total: _t, ...r }) => r))}>Export CSV</button>
        </form>
      }
    >
      <Tabs value={role} onChange={(r) => { setRole(r); setPage(0); }} options={[{ id: 'patient', label: 'Patients' }, { id: 'kiosk', label: 'Hub operators' }, { id: 'partner', label: 'Labs & pharmacies' }, { id: 'admin', label: 'Admins' }]} />
      <State loading={loading && !data} error={error} empty={!!data && data.length === 0} onRetry={reload} />
      {data?.length ? (
        <>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Contact</th><th>Card</th><th>Where</th><th>Joined</th><th>Last sign-in</th><th></th></tr></thead>
              <tbody>
                {data.map((p) => (
                  <tr key={p.id}>
                    <td><b>{p.full_name || '–'}</b></td>
                    <td>{p.email ?? <span className="muted">No email</span>}<div className="muted">{p.phone ?? ''}</div></td>
                    <td className="num">{p.landu_number ?? '–'}</td>
                    <td>{[p.town, p.state].filter(Boolean).join(', ') || '–'}</td>
                    <td>{day(p.created_at)}{p.registered_at_hub ? <div className="muted">at {p.registered_at_hub}</div> : null}</td>
                    <td>{p.registered_at_hub && !p.email ? <span className="muted">Uses card at hubs</span> : when(p.last_sign_in_at)}</td>
                    <td>{p.identity_verified ? <Badge tone="good">ID verified</Badge> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span className="muted">{page * 50 + 1}–{page * 50 + data.length} of {total}</span>
            <button className="btn ghost small" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="btn ghost small" disabled={(page + 1) * 50 >= total} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      ) : null}
    </Page>
  );
}
