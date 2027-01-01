import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { Overview } from './pages/Overview';
import { Approvals } from './pages/Approvals';
import { Doctors } from './pages/Doctors';
import { People } from './pages/People';
import { Hubs } from './pages/Hubs';
import { Visits } from './pages/Visits';
import { Money } from './pages/Money';
import { Organisations } from './pages/Organisations';
import { Complaints } from './pages/Complaints';
import { Incidents } from './pages/Incidents';
import { Quality } from './pages/Quality';
import { AccessLog } from './pages/AccessLog';
import { Reports } from './pages/Reports';

export type PageId =
  | 'overview' | 'approvals' | 'doctors' | 'people' | 'hubs' | 'visits' | 'money'
  | 'organisations' | 'complaints' | 'incidents' | 'quality' | 'log' | 'reports';

const NAV: { group: string; items: { id: PageId; label: string }[] }[] = [
  { group: '', items: [{ id: 'overview', label: 'Overview' }] },
  { group: 'People', items: [{ id: 'approvals', label: 'Approvals' }, { id: 'doctors', label: 'Doctors' }, { id: 'people', label: 'Patients & operators' }, { id: 'hubs', label: 'Health hubs' }] },
  { group: 'Care', items: [{ id: 'visits', label: 'Visits' }, { id: 'quality', label: 'Service quality' }, { id: 'incidents', label: 'Referrals & incidents' }] },
  { group: 'Money', items: [{ id: 'money', label: 'Payments & settlements' }, { id: 'organisations', label: 'Corporate & cooperative' }, { id: 'complaints', label: 'Complaints & refunds' }] },
  { group: 'Oversight', items: [{ id: 'log', label: 'Security & access log' }, { id: 'reports', label: 'Reports' }] },
];

const PAGE_IDS = NAV.flatMap((g) => g.items.map((i) => i.id));
/** The page named in the address bar, or Overview if the address names no page (an old or mistyped link). */
function pageFromHash(): PageId {
  const id = location.hash.slice(1) as PageId;
  return PAGE_IDS.includes(id) ? id : 'overview';
}

type Gate = 'loading' | 'signed-out' | 'needs-code' | 'no-factor' | 'not-admin' | 'ok';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [gate, setGate] = useState<Gate>('loading');
  const [page, setPage] = useState<PageId>(pageFromHash);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    (async () => {
      if (!session) return setGate('signed-out');
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel !== 'aal2') {
        const { data: f } = await supabase.auth.mfa.listFactors();
        return setGate(f?.totp?.some((x) => x.status === 'verified') ? 'needs-code' : 'no-factor');
      }
      const { data: p } = await supabase.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
      setGate(p?.role === 'admin' ? 'ok' : 'not-admin');
    })();
  }, [session]);

  useEffect(() => {
    const onHash = () => setPage(pageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Sign out after 20 minutes without activity.
  useEffect(() => {
    if (gate !== 'ok') return;
    let t = window.setTimeout(() => supabase.auth.signOut(), 20 * 60 * 1000);
    const reset = () => {
      clearTimeout(t);
      t = window.setTimeout(() => supabase.auth.signOut(), 20 * 60 * 1000);
    };
    ['click', 'keydown'].forEach((e) => window.addEventListener(e, reset));
    return () => {
      clearTimeout(t);
      ['click', 'keydown'].forEach((e) => window.removeEventListener(e, reset));
    };
  }, [gate]);

  if (gate === 'loading') return <div className="center">Loading…</div>;
  if (gate === 'signed-out') return <SignIn />;
  if (gate === 'needs-code') return <Code onDone={() => supabase.auth.getSession().then(({ data }) => setSession(data.session))} />;
  if (gate === 'no-factor')
    return (
      <Shell>
        <h2>Two-step sign-in needed</h2>
        <p>Admin work needs an authenticator code. Set up two-step sign-in in the LanDu app first (Profile › Two-step sign-in), then sign in here again.</p>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </Shell>
    );
  if (gate === 'not-admin')
    return (
      <Shell>
        <h2>Not an admin account</h2>
        <p>This website is for LanDu administrators only.</p>
        <button className="btn" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </Shell>
    );

  const go = (id: PageId) => {
    location.hash = id;
    setPage(id);
  };

  return (
    <div className="layout">
      <nav className="side" aria-label="Admin sections">
        <div className="brand">
          LanDu<span>Admin</span>
        </div>
        {NAV.map((g) => (
          <div key={g.group || 'top'} className="nav-group">
            {g.group ? <div className="nav-title">{g.group}</div> : null}
            {g.items.map((i) => (
              <button key={i.id} className={page === i.id ? 'nav-item on' : 'nav-item'} aria-current={page === i.id ? 'page' : undefined} onClick={() => go(i.id)}>
                {i.label}
              </button>
            ))}
          </div>
        ))}
        <div className="side-foot">
          <div className="who">{session?.user.email}</div>
          <button className="btn ghost small" onClick={() => supabase.auth.signOut()}>
            Sign out
          </button>
        </div>
      </nav>
      {page === 'overview' && <Overview go={go} />}
      {page === 'approvals' && <Approvals />}
      {page === 'doctors' && <Doctors />}
      {page === 'people' && <People />}
      {page === 'hubs' && <Hubs />}
      {page === 'visits' && <Visits />}
      {page === 'money' && <Money />}
      {page === 'organisations' && <Organisations />}
      {page === 'complaints' && <Complaints />}
      {page === 'incidents' && <Incidents />}
      {page === 'quality' && <Quality />}
      {page === 'log' && <AccessLog />}
      {page === 'reports' && <Reports />}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="center">
      <div className="card auth">
        <div className="brand dark">
          LanDu<span>Admin</span>
        </div>
        {children}
      </div>
    </div>
  );
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    setPassword('');
    if (err) setError(err.status === 429 ? 'Too many tries. Wait a few minutes.' : 'Wrong email or password.');
  }
  return (
    <Shell>
      <h2>Sign in</h2>
      <form onSubmit={submit} className="form">
        <label>
          Email
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error ? <div className="notice bad" role="alert">{error}</div> : null}
        <button className="btn" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </Shell>
  );
}

function Code({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data: f } = await supabase.auth.mfa.listFactors();
    const factor = f?.totp?.find((x) => x.status === 'verified');
    if (!factor) return setBusy(false);
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
    setBusy(false);
    setCode('');
    if (err) setError('That code did not work. Use the newest code from your authenticator app.');
    else onDone();
  }
  return (
    <Shell>
      <h2>Authenticator code</h2>
      <p>Enter the 6-digit code from your authenticator app.</p>
      <form onSubmit={submit} className="form">
        <input className="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus aria-label="6-digit code" />
        {error ? <div className="notice bad" role="alert">{error}</div> : null}
        <button className="btn" disabled={busy || code.length !== 6}>
          {busy ? 'Checking…' : 'Continue'}
        </button>
        <button type="button" className="btn ghost" onClick={() => supabase.auth.signOut()}>
          Use another account
        </button>
      </form>
    </Shell>
  );
}
