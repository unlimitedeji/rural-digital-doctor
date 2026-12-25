import { useState, type FormEvent } from 'react';
import { naira } from '../supabase';
import { Badge, Notice, Page, State, useAction, useRpc } from '../ui';

type O = { id: string; name: string; kind: string; contact_name: string | null; phone: string | null; email: string | null; state: string | null; notes: string | null; active: boolean; sponsored_visits: number; sponsored_kobo: number };
const KINDS: Record<string, string> = { corporate: 'Corporate', cooperative: 'Cooperative', ngo: 'NGO / charity', government: 'Government' };
const blank = { id: null as string | null, name: '', kind: 'cooperative', contact: '', phone: '', email: '', state: '', notes: '', active: true };

export function Organisations() {
  const { data, error, loading, reload } = useRpc<O[]>('admin_list_organisations');
  const { busy, note, run } = useAction();
  const [form, setForm] = useState<typeof blank | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const ok = await run('admin_save_organisation', {
      p_id: form.id, p_name: form.name, p_kind: form.kind, p_contact: form.contact, p_phone: form.phone, p_email: form.email, p_state: form.state, p_notes: form.notes, p_active: form.active,
    }, 'Saved.', reload);
    if (ok) setForm(null);
  }

  return (
    <Page title="Corporate & cooperative accounts" sub="Employers, cooperatives, NGOs and government programmes that sponsor visits at hubs." actions={<button className="btn" onClick={() => setForm({ ...blank })}>Add organisation</button>}>
      <Notice note={note} />
      {form ? (
        <form className="card form grid2" onSubmit={save}>
          <h2 className="span2">{form.id ? 'Edit organisation' : 'New organisation'}</h2>
          <label>Name<input required minLength={2} maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Type<select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Contact person<input maxLength={120} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></label>
          <label>Phone<input maxLength={40} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label>Email<input type="email" maxLength={160} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>State<input maxLength={80} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></label>
          <label className="span2">Notes (agreement, budget, which hubs)<textarea maxLength={2000} rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <label className="inline span2"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active (hubs can choose it as sponsor)</label>
          <div className="row span2"><button className="btn" disabled={busy}>Save</button><button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button></div>
        </form>
      ) : null}
      <State loading={loading && !data} error={error} empty={!!data && data.length === 0} onRetry={reload} />
      {data?.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Organisation</th><th>Contact</th><th>Sponsored visits</th><th>Value</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {data.map((o) => (
                <tr key={o.id}>
                  <td><b>{o.name}</b><div className="muted">{KINDS[o.kind]}{o.state ? ` · ${o.state}` : ''}</div></td>
                  <td>{o.contact_name ?? '–'}<div className="muted">{[o.phone, o.email].filter(Boolean).join(' · ')}</div></td>
                  <td className="num">{o.sponsored_visits}</td>
                  <td className="num">{naira(o.sponsored_kobo)}</td>
                  <td>{o.active ? <Badge tone="good">Active</Badge> : <Badge tone="muted">Inactive</Badge>}</td>
                  <td><button className="btn ghost small" onClick={() => setForm({ id: o.id, name: o.name, kind: o.kind, contact: o.contact_name ?? '', phone: o.phone ?? '', email: o.email ?? '', state: o.state ?? '', notes: o.notes ?? '', active: o.active })}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Page>
  );
}
