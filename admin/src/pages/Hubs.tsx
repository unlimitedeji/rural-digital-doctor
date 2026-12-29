import { useState, type FormEvent } from 'react';
import { naira, day, downloadCsv, supabase } from '../supabase';
import { Badge, Notice, Page, State, ask, useAction, useRpc } from '../ui';

type H = {
  id: string; name: string; town: string | null; state: string | null; phone: string | null; active: boolean; operators: number;
  checkins_today: number; checkins_30d: number; registrations_30d: number; visits_30d: number; cash_30d_kobo: number; sponsored_30d: number; created_at: string;
};

export function Hubs() {
  const { data, error, loading, reload } = useRpc<H[]>('admin_list_hubs');
  const { busy, note, run } = useAction();
  const [edit, setEdit] = useState<{ id: string; name: string; address: string; phone: string; lat: string; lng: string; hours: string } | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!edit) return;
    const lat = edit.lat.trim() ? Number(edit.lat) : null;
    const lng = edit.lng.trim() ? Number(edit.lng) : null;
    if ((lat != null && (Number.isNaN(lat) || lat < -90 || lat > 90)) || (lng != null && (Number.isNaN(lng) || lng < -180 || lng > 180))) {
      alert('Latitude must be between -90 and 90, longitude between -180 and 180 (for example 6.5244 and 3.3792).');
      return;
    }
    const ok = await run('admin_set_hub_details', { p_hub: edit.id, p_address: edit.address, p_phone: edit.phone, p_lat: lat, p_lng: lng, p_hours: edit.hours }, 'Hub details saved. Patients see them in "Find a health hub".', reload);
    if (ok) setEdit(null);
  }

  return (
    <Page title="Health hubs" sub="Activity at each hub. New hubs join through Approvals." actions={<><button className="btn ghost" onClick={reload}>Refresh</button><button className="btn ghost" onClick={() => data && downloadCsv('landu-hubs', data)}>Export CSV</button></>}>
      <Notice note={note} />
      {edit ? (
        <form className="card form grid2" onSubmit={save}>
          <h2 className="span2">{edit.name}: details patients see</h2>
          <label className="span2">Address<input maxLength={300} value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></label>
          <label>Phone<input maxLength={40} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></label>
          <label>Opening hours<input maxLength={200} placeholder="Mon–Sat 8am–5pm" value={edit.hours} onChange={(e) => setEdit({ ...edit, hours: e.target.value })} /></label>
          <label>Latitude<input inputMode="decimal" placeholder="6.5244" value={edit.lat} onChange={(e) => setEdit({ ...edit, lat: e.target.value })} /></label>
          <label>Longitude<input inputMode="decimal" placeholder="3.3792" value={edit.lng} onChange={(e) => setEdit({ ...edit, lng: e.target.value })} /></label>
          <p className="hint span2">To get the location: open Google Maps, press and hold on the hub, and copy the two numbers shown (latitude, longitude). With a location, patients see how far the hub is.</p>
          <div className="row span2"><button className="btn" disabled={busy}>Save</button><button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      ) : null}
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
                  <td className="row" style={{ marginTop: 0 }}>
                    <button className="btn ghost small" onClick={async () => {
                      // Start from what's saved, so saving never blanks a field.
                      const { data: list } = await supabase.rpc('public_health_hubs');
                      const cur = (list ?? []).find((x) => x.id === h.id);
                      setEdit({ id: h.id, name: h.name, address: cur?.address ?? '', phone: cur?.phone ?? h.phone ?? '', lat: cur?.lat != null ? String(cur.lat) : '', lng: cur?.lng != null ? String(cur.lng) : '', hours: cur?.opening_hours ?? '' });
                    }}>Details</button>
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
