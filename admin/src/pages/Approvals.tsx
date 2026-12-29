import { useCallback, useEffect, useState } from 'react';
import { supabase, day, naira, errorText } from '../supabase';
import { Badge, Notice, Page, State, Tabs, ask, useAction, type DbFunction } from '../ui';

type App = {
  id: string; kind: string; provider_type: string | null; full_name: string; organisation_name: string | null; specialty: string | null;
  licence_body: string; licence_number: string; years_experience: number | null; phone: string | null; town: string | null; state: string | null;
  fee_video_kobo: number | null; created_at: string; status: string;
};
type Idv = { id: string; user_id: string; address: string | null; proof_path: string | null; selfie_path: string | null; created_at: string };
type Del = { id: string; user_id: string; reason: string | null; created_at: string };

const KIND: Record<string, string> = { provider: 'Health worker', pharmacy: 'Pharmacy', lab: 'Lab', kiosk: 'Health hub' };

export function Approvals() {
  const [tab, setTab] = useState<'apps' | 'identity' | 'deletion'>('apps');
  const [apps, setApps] = useState<App[] | null>(null);
  const [ids, setIds] = useState<Idv[] | null>(null);
  const [dels, setDels] = useState<Del[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { busy, note, run } = useAction();

  const load = useCallback(async () => {
    const [a, i, d] = await Promise.all([
      supabase.from('provider_applications').select('*').eq('status', 'pending').order('created_at'),
      supabase.from('identity_verifications').select('id, user_id, address, proof_path, selfie_path, created_at').eq('status', 'pending').order('created_at'),
      supabase.from('deletion_requests').select('id, user_id, reason, created_at').eq('status', 'pending').order('created_at'),
    ]);
    if (a.error || i.error || d.error) setError(errorText(a.error ?? i.error ?? d.error, 'Could not load approvals.'));
    setApps((a.data as App[]) ?? []);
    setIds((i.data as Idv[]) ?? []);
    setDels((d.data as Del[]) ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function openFile(path: string | null) {
    if (!path) return;
    const { data } = await supabase.storage.from('identity').createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  const decide = (fn: DbFunction, idArg: string, id: string, approve: boolean, what: string) => {
    const reason = approve ? ask(`Note for the approval of this ${what} (optional):`, false) ?? '' : ask(`Why is this ${what} declined? The person will see this.`);
    if (reason === null) return;
    run(fn, { [idArg]: id, p_approve: approve, p_note: reason || null }, approve ? 'Approved.' : 'Declined.', load);
  };

  return (
    <Page title="Approvals" sub="Doctors, partners and hubs applying to join; identity checks; account deletions">
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { id: 'apps', label: `Applications (${apps?.length ?? '…'})` },
          { id: 'identity', label: `Identity checks (${ids?.length ?? '…'})` },
          { id: 'deletion', label: `Deletion requests (${dels?.length ?? '…'})` },
        ]}
      />
      <Notice note={note} />
      <State loading={apps === null} error={error} onRetry={load} />
      {tab === 'apps' && apps ? (
        apps.length === 0 ? <div className="state">No applications waiting.</div> : (
          <div className="cards">
            {apps.map((a) => (
              <article key={a.id} className="card">
                <div className="row-between">
                  <Badge>{KIND[a.kind] ?? a.kind}</Badge>
                  <span className="muted">{day(a.created_at)}</span>
                </div>
                <h3>{a.organisation_name ?? a.full_name}</h3>
                {a.organisation_name ? <p className="muted">Applicant: {a.full_name}</p> : null}
                <dl>
                  <dt>Licence</dt><dd>{a.licence_body} {a.licence_number}</dd>
                  {a.specialty ? (<><dt>Specialty</dt><dd>{a.specialty}</dd></>) : null}
                  {a.years_experience != null ? (<><dt>Experience</dt><dd>{a.years_experience} years</dd></>) : null}
                  {a.fee_video_kobo != null ? (<><dt>Video fee</dt><dd>{naira(a.fee_video_kobo)}</dd></>) : null}
                  <dt>Where</dt><dd>{[a.town, a.state].filter(Boolean).join(', ') || '–'}</dd>
                  <dt>Phone</dt><dd>{a.phone ?? '–'}</dd>
                </dl>
                <p className="hint">Check the licence with {a.licence_body} before approving.</p>
                <div className="row">
                  <button className="btn" disabled={busy} onClick={() => decide('review_application', 'p_application', a.id, true, 'application')}>Approve</button>
                  <button className="btn ghost" disabled={busy} onClick={() => decide('review_application', 'p_application', a.id, false, 'application')}>Decline</button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : null}
      {tab === 'identity' && ids ? (
        ids.length === 0 ? <div className="state">No identity checks waiting.</div> : (
          <div className="cards">
            {ids.map((v) => (
              <article key={v.id} className="card">
                <span className="muted">{day(v.created_at)}</span>
                <p>{v.address ?? 'No address given'}</p>
                <div className="row">
                  <button className="btn ghost small" onClick={() => openFile(v.proof_path)}>Open ID document</button>
                  <button className="btn ghost small" onClick={() => openFile(v.selfie_path)}>Open selfie</button>
                </div>
                <p className="hint">Links last 1 minute. Don't download or forward ID documents.</p>
                <div className="row">
                  <button className="btn" disabled={busy} onClick={() => decide('review_identity', 'p_id', v.id, true, 'identity check')}>Verified</button>
                  <button className="btn ghost" disabled={busy} onClick={() => decide('review_identity', 'p_id', v.id, false, 'identity check')}>Not verified</button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : null}
      {tab === 'deletion' && dels ? (
        dels.length === 0 ? <div className="state">No deletion requests.</div> : (
          <div className="cards">
            {dels.map((d) => (
              <article key={d.id} className="card">
                <span className="muted">{day(d.created_at)}</span>
                <p>{d.reason ?? 'No reason given'}</p>
                <p className="hint">Approving removes the account and its health records. This cannot be undone.</p>
                <div className="row">
                  <button className="btn danger" disabled={busy} onClick={() => window.confirm('Delete this account and its records permanently?') && decide('review_deletion', 'p_id', d.id, true, 'deletion request')}>Approve deletion</button>
                  <button className="btn ghost" disabled={busy} onClick={() => decide('review_deletion', 'p_id', d.id, false, 'deletion request')}>Decline</button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : null}
    </Page>
  );
}
