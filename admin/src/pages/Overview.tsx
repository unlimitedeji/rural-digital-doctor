import type { PageId } from '../App';
import { naira } from '../supabase';
import { Page, Stat, State, useRpc } from '../ui';

type O = Record<string, number>;

export function Overview({ go }: { go: (p: PageId) => void }) {
  const { data, error, loading, reload } = useRpc<O>('admin_overview');
  const todo = data
    ? [
        { n: data.applications_pending, label: 'applications to review', page: 'approvals' as PageId },
        { n: data.identity_pending, label: 'identity checks', page: 'approvals' as PageId },
        { n: data.deletions_pending, label: 'deletion requests', page: 'approvals' as PageId },
        { n: data.complaints_open, label: 'open complaints', page: 'complaints' as PageId },
        { n: data.incidents_open, label: 'open clinical incidents', page: 'incidents' as PageId },
      ].filter((t) => t.n > 0)
    : [];
  return (
    <Page title="Overview" sub="LanDu today" actions={<button className="btn ghost" onClick={reload}>Refresh</button>}>
      <State loading={loading && !data} error={error} onRetry={reload} />
      {data ? (
        <>
          {todo.length ? (
            <section className="card todo">
              <h2>Needs you</h2>
              <ul>
                {todo.map((t) => (
                  <li key={t.label}>
                    <button className="link" onClick={() => go(t.page)}>
                      <b>{t.n}</b> {t.label}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section className="card todo calm">Nothing waiting for you.</section>
          )}
          <div className="stats">
            <Stat label="Visits today" value={data.visits_today} />
            <Stat label="Completed visits, 30 days" value={data.visits_30d} />
            <Stat label="Paid in, 30 days" value={naira(data.revenue_30d_kobo)} />
            <Stat label="Owed to doctors (pending)" value={naira(data.settlements_pending_kobo)} tone={data.settlements_pending_kobo > 0 ? 'warn' : undefined} />
          </div>
          <div className="stats">
            <Stat label="Patients" value={data.patients} />
            <Stat label="Registered at hubs" value={data.patients_from_hubs} />
            <Stat label="Verified doctors" value={data.doctors_verified} />
            <Stat label="Doctors online now" value={data.doctors_online} tone="good" />
          </div>
          <div className="stats">
            <Stat label="Active health hubs" value={data.hubs_active} />
            <Stat label="Hub check-ins today" value={data.hub_checkins_today} />
            <Stat label="Commission" value={`${data.commission_percent}%`} />
          </div>
        </>
      ) : null}
    </Page>
  );
}
