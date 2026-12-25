import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Tap } from '@/components/Tap';
import { Button, Chip, TickBox } from '@/components/ui';
import { hubStyles as s, NeedsTwoStep } from '@/lib/hub';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, space, tabular } from '@/lib/theme';

const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'pcm', label: 'Pidgin' },
  { id: 'yo', label: 'Yorùbá' },
  { id: 'ha', label: 'Hausa' },
  { id: 'ig', label: 'Igbo' },
];

const CONSENT =
  'LanDu will keep your name, age and health records so doctors can care for you. ' +
  'Only you, the doctors you see, and the hub that checks you in while you are here can see them. ' +
  'You will get a LanDu card number. Keep your 4-digit PIN secret: anyone with your card and PIN can check you in. ' +
  'You can ask us to delete your records at any time. Do you agree?';

/**
 * Register someone with no email address or phone. They get their own account (not a shared one),
 * a LanDu card number to write on their card, and a PIN only they know.
 */
export default function HubRegister() {
  const { aal } = useAuth();
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [sex, setSex] = useState<'female' | 'male' | null>(null);
  const [town, setTown] = useState('');
  const [state, setState] = useState('');
  const [language, setLanguage] = useState('en');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState<string | null>(null);

  if (aal.current !== 'aal2') return <NeedsTwoStep />;

  // Typed as DD/MM/YYYY, sent as YYYY-MM-DD.
  const m = dob.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const isoDob = m ? `${m[3]}-${m[2]}-${m[1]}` : '';

  const problems = [
    name.trim().split(/\s+/).length < 2 ? 'first and last name' : null,
    !isoDob ? 'date of birth' : null,
    !sex ? 'female or male' : null,
    !/^\d{4}$/.test(pin) ? 'a 4-digit PIN' : pin !== pin2 ? 'the same PIN twice' : null,
    !agreed ? 'consent' : null,
  ].filter(Boolean);

  async function register() {
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.functions.invoke('hub-register', {
      body: { full_name: name, date_of_birth: isoDob, sex, town, state, language, pin, consent: agreed },
    });
    setBusy(false);
    setPin('');
    setPin2('');
    if (err) {
      let msg = 'Could not register. Check the network and try again.';
      try {
        const body = await (err as { context?: Response }).context?.json();
        if (body?.error) msg = body.error;
      } catch {
        /* keep the general message */
      }
      return setError(msg);
    }
    setCard((data as { patient?: { landu_number?: string } })?.patient?.landu_number ?? null);
  }

  if (card) {
    return (
      <ScrollView contentContainerStyle={[s.content, { alignItems: 'stretch' }]}>
        <View style={styles.done}>
          <Text style={styles.doneKicker}>Registered and checked in</Text>
          <Text style={styles.doneName}>{name.trim()}</Text>
          <Text style={styles.cardLabel}>LanDu card number</Text>
          <Text style={styles.card} selectable accessibilityLabel={`Card number ${card.split('').join(' ')}`}>
            {card}
          </Text>
          <Text style={styles.doneHint}>Write this number clearly on their LanDu card now. Remind them to keep their PIN secret.</Text>
        </View>
        <Button label="Record vital signs" onPress={() => router.replace('/hub/vitals')} />
        <Button label="Back to the hub" variant="outline" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.hint}>
          For someone without an email address or phone. Each person gets their own record: never register a family on one card.
          Children are added as dependants of a parent or guardian.
        </Text>

        <Field label="Full name" value={name} onChange={setName} placeholder="For example Amaka Okafor" />
        <Field
          label="Date of birth (DD/MM/YYYY)"
          value={dob}
          onChange={(t) => {
            const d = t.replace(/\D/g, '').slice(0, 8);
            setDob([d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join('/'));
          }}
          keyboard="number-pad"
          placeholder="DD/MM/YYYY"
        />
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Sex</Text>
          <View style={s.row}>
            <Chip label="Female" selected={sex === 'female'} onPress={() => setSex('female')} />
            <Chip label="Male" selected={sex === 'male'} onPress={() => setSex('male')} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Field label="Town or village" value={town} onChange={setTown} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="State" value={state} onChange={setState} />
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Language they prefer</Text>
          <View style={s.row}>
            {LANGS.map((l) => (
              <Chip key={l.id} label={l.label} selected={language === l.id} onPress={() => setLanguage(l.id)} />
            ))}
          </View>
        </View>

        <View style={s.card}>
          <Text style={s.section}>Read this aloud, in their language</Text>
          <Text style={styles.consent}>{CONSENT}</Text>
          <Tap
            feedback="dim"
            onPress={() => setAgreed((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            style={styles.agree}
          >
            <TickBox checked={agreed} />
            <Text style={styles.agreeText}>I read it aloud and they agreed. I am the witness.</Text>
          </Tap>
        </View>

        <View style={s.card}>
          <Text style={s.section}>Their PIN</Text>
          <Text style={s.hint}>Turn the tablet to the patient. They choose 4 digits, not their birth year, and type them twice.</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 1 }}>
              <Field label="PIN" value={pin} onChange={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))} keyboard="number-pad" secret />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="PIN again" value={pin2} onChange={(t) => setPin2(t.replace(/\D/g, '').slice(0, 4))} keyboard="number-pad" secret />
            </View>
          </View>
        </View>

        {error ? <Text style={s.error} accessibilityLiveRegion="assertive">{error}</Text> : null}
        {problems.length ? <Text style={s.hint}>Still needed: {problems.join(', ')}.</Text> : null}
        <Button label="Register and check in" onPress={register} disabled={problems.length > 0} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboard,
  secret,
}: {
  label: string;
  value: string;
  onChange: (t: string) => void;
  placeholder?: string;
  keyboard?: 'number-pad';
  secret?: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={[s.input, secret && { letterSpacing: 8, textAlign: 'center' }]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboard}
        secureTextEntry={secret}
        maxLength={secret ? 4 : 120}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  consent: { fontSize: 17, lineHeight: 26, color: colors.ink, fontFamily: fonts.body },
  agree: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  agreeText: { flex: 1, fontSize: 15, fontFamily: fonts.semibold, color: colors.ink },
  done: { backgroundColor: colors.night, borderRadius: radius.lg, padding: space.xl, gap: space.sm, alignItems: 'center' },
  doneKicker: { fontSize: 13, fontFamily: fonts.semibold, color: colors.onNightSoft, textTransform: 'uppercase', letterSpacing: 1 },
  doneName: { fontSize: 24, fontFamily: fonts.display, color: colors.onNight, textAlign: 'center' },
  cardLabel: { fontSize: 14, fontFamily: fonts.semibold, color: colors.onNightSoft, marginTop: space.md },
  card: { fontSize: 44, fontFamily: fonts.bold, color: colors.onNight, letterSpacing: 4, ...tabular },
  doneHint: { fontSize: 15, fontFamily: fonts.body, color: colors.onNightSoft, textAlign: 'center', lineHeight: 22, marginTop: space.sm },
});
