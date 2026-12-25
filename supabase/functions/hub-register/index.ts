// hub-register: a health hub operator registers a person who has no email address or phone.
//
// Each person gets their OWN LanDu account (never a shared hub account). The account has no
// working email and a random password nobody knows, so it can't be signed into from an app.
// The person proves who they are at any hub with their LanDu card number and a 4-digit PIN they
// choose. The consent text is read aloud and the operator is recorded as its witness.
//
// Only a signed-in hub operator with two-step sign-in can call this. The service key never
// leaves the server.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CONSENT_VERSION = 'hub-2026-12 (read aloud)';
const LANGUAGES = ['en', 'yo', 'ig', 'ha', 'pcm'];

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function randomPassword(): string {
  const bytes = new Uint8Array(36);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'Not allowed' });

  // 1. The caller must be a hub operator with two-step sign-in.
  const asCaller = createClient(URL_, ANON, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  });
  const { data: who } = await asCaller.auth.getUser();
  if (!who?.user) return reply(401, { error: 'Please sign in again.' });
  const { data: me } = await asCaller.rpc('hub_whoami');
  if (!me?.operator) return reply(403, { error: 'Hub work needs two-step sign-in.' });

  // 2. Check what was typed.
  let b: Record<string, unknown> = {};
  try {
    b = await req.json();
  } catch {
    return reply(400, { error: 'Bad request' });
  }
  const fullName = String(b.full_name ?? '').trim().replace(/\s+/g, ' ');
  const dob = String(b.date_of_birth ?? '');
  const sex = String(b.sex ?? '');
  const town = String(b.town ?? '').trim();
  const state = String(b.state ?? '').trim();
  const language = LANGUAGES.includes(String(b.language)) ? String(b.language) : 'en';
  const pin = String(b.pin ?? '');
  const consent = b.consent === true;

  if (fullName.length < 3 || fullName.length > 120 || !/^[\p{L}][\p{L} .'-]+$/u.test(fullName)) {
    return reply(400, { error: 'Enter the full name (letters only).' });
  }
  const born = new Date(`${dob}T00:00:00Z`);
  const age = (Date.now() - born.getTime()) / (365.25 * 24 * 3600 * 1000);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(born.getTime()) || age < 0 || age > 120) {
    return reply(400, { error: 'Enter the date of birth.' });
  }
  if (age < 16) {
    return reply(400, { error: 'Children are added as dependants of a parent or guardian, not registered alone.' });
  }
  if (sex !== 'female' && sex !== 'male') return reply(400, { error: 'Choose female or male.' });
  if (!/^\d{4}$/.test(pin)) return reply(400, { error: 'The PIN must be 4 digits.' });
  if (!consent) return reply(400, { error: 'Read the consent aloud and tick that the person agreed.' });

  // 3. Make the person's own account: no working email, a password nobody knows.
  const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: `p-${crypto.randomUUID()}@hub.landu.invalid`,
    password: randomPassword(),
    email_confirm: true,
    user_metadata: { full_name: fullName },
    app_metadata: { registered_at_hub: true },
  });
  if (createError || !created?.user) {
    console.error('hub-register createUser failed', createError?.status);
    return reply(500, { error: 'Could not register right now. Try again.' });
  }

  // 4. Fill in the profile, card number, PIN and consent, and check them in.
  const { data: view, error } = await admin.rpc('hub_finish_registration', {
    p_operator: who.user.id,
    p_patient: created.user.id,
    p_full_name: fullName,
    p_date_of_birth: dob,
    p_sex: sex,
    p_town: town,
    p_state: state,
    p_language: language,
    p_pin: pin,
    p_consent_version: CONSENT_VERSION,
  });
  if (error) {
    // Undo the half-made account so nothing is left behind.
    await admin.auth.admin.deleteUser(created.user.id).catch(() => undefined);
    const msg = error.code === 'P0001' ? error.message : 'Could not register right now. Try again.';
    return reply(400, { error: msg });
  }
  return reply(200, { patient: view });
});
