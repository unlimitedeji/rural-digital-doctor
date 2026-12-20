// send-push: nudges a user's phones that something new is waiting in LanDu.
//
// Privacy rule: the push only ever says "LanDu / You have a new update. Sign in to view it."
// and carries a random reference. Apple's and Google's servers, the lock screen and anyone
// looking over a shoulder learn nothing about the person's health. The details are read inside
// the app, after sign-in, from the notification the reference points to.
//
// Called by the database (trigger on public.notifications) with a secret header kept in the Vault.
import { createClient } from 'npm:@supabase/supabase-js@2';

const TITLE = 'LanDu';
const BODY = 'You have a new update. Sign in to view it.';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = req.headers.get('x-push-secret') ?? '';
  if (secret.length < 32) return new Response('Forbidden', { status: 403 });
  const { data: ok } = await admin.rpc('push_hook_secret_ok', { p_secret: secret });
  if (ok !== true) return new Response('Forbidden', { status: 403 });

  let id: string | undefined;
  try {
    id = (await req.json())?.notification_id;
  } catch {
    /* fall through */
  }
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return new Response('Bad request', { status: 400 });

  const { data: note } = await admin.from('notifications').select('id, user_id').eq('id', id).maybeSingle();
  if (!note) return new Response('Not found', { status: 404 });

  const { data: devices } = await admin.from('push_devices').select('token').eq('user_id', note.user_id);
  if (!devices?.length) return Response.json({ sent: 0 });

  const messages = devices.map((d) => ({
    to: d.token,
    title: TITLE,
    body: BODY,
    data: { ref: note.id },
    channelId: 'updates',
    sound: 'default',
    priority: 'high',
  }));

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  const out = await res.json().catch(() => null);

  // Forget phones that uninstalled the app or turned LanDu's notifications off.
  const tickets: { status: string; details?: { error?: string } }[] = out?.data ?? [];
  const gone = tickets
    .map((t, i) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? devices[i].token : null))
    .filter((t): t is string => !!t);
  if (gone.length) await admin.from('push_devices').delete().in('token', gone);

  return Response.json({ sent: tickets.filter((t) => t.status === 'ok').length });
});
