import { useState } from 'react';
import { naira, downloadCsv } from '../supabase';
import { Badge, Notice, Page, State, ask, useAction, useRpc } from '../ui';

type D = {
  id: string; display_name: string; provider_type: string; specialty: string | null; licence_body: string | null; mdcn_number: string | null;
  verified: boolean; accepting_now: boolean; fee_video_kobo: number; fee_audio_kobo: number; email: string; phone: string | null;
  visits_completed: number; no_shows: number; cancelled: number; rating: number | null; ratings: number; complaints: number;
};

export function Doctors() {
  const { data, error, loading, reload } = useRpc<D[]>('admin_list_doctors');
  const { busy, note, run } = useAction();
  const [q, setQ] = useState('');
  const rows = (data ?? []).filter((d) => !q || `${d.display_name} ${d.specialty} ${d.mdcn_number} ${d.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Page
      title="Doctors"
      sub="Credentials, status and performance. Suspending takes a doctor off LanDu straight away."
      actions={<><input className="search" placeholder="Search name, licence, email" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn ghost" onClick={() => downloadCsv('landu-doctors', rows)}>Export CSV</button></>}
    >
      <Notice note={note} />
      <State loading={loading && !data} error={error} empty={!!data && rows.length === 0} onRetry={reload} />
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Name</th><th>Licence</th><th>Fees (video / audio)</th><th>Visits</th><th>No-shows</th><th>Rating</th><th>Complaints</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td><b>{d.display_name}</b><div className="muted">{d.specialty ?? d.provider_type} · {d.email}</div></td>
                  <td>{d.licence_body ?? 'MDCN'} {d.mdcn_number ?? '–'}</td>
                  <td className="num">{naira(d.fee_video_kobo)} / {naira(d.fee_audio_kobo)}</td>
                  <td className="num">{d.visits_completed}</td>
                  <td className="num">{d.no_shows}</td>
                  <td className="num">{d.rating != null ? `${d.rating} ★ (${d.ratings})` : '–'}</td>
                  <td className="num">{d.complaints}</td>
                  <td>{d.verified ? (d.accepting_now ? <Badge tone="good">Online</Badge> : <Badge>Verified</Badge>) : <Badge tone="bad">Suspended</Badge>}</td>
                  <td>
                    {d.verified ? (
                      <button className="btn ghost small" disabled={busy} onClick={() => { const r = ask(`Why suspend ${d.display_name}?`); if (r) run('admin_set_doctor_status', { p_doctor: d.id, p_verified: false, p_note: r }, 'Suspended.', reload); }}>Suspend</button>
                    ) : (
                      <button className="btn ghost small" disabled={busy} onClick={() => { const r = ask(`Note for reinstating ${d.display_name}:`); if (r) run('admin_set_doctor_status', { p_doctor: d.id, p_verified: true, p_note: r }, 'Reinstated.', reload); }}>Reinstate</button>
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
