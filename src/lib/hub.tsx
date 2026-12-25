import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Tap } from '@/components/Tap';
import { Button } from '@/components/ui';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { safeMessage } from './errors';
import { colors, fonts, icon, radius, space, tabular } from './theme';

/**
 * LanDu health hubs. The hub tablet works for ONE checked-in patient at a time. Everything it can
 * see or do goes through that check-in, which ends on "Finish" or after 2 hours.
 */

export type HubPatient = {
  session_id: string;
  patient_id: string;
  full_name: string;
  landu_number: string | null;
  age: number | null;
  sex: string | null;
  expires_at: string;
  upcoming: { id: string; starts_at: string; mode: string; status: string; doctor: string }[];
  tests: { id: string; test: string; status: string; ordered_at: string }[];
};

export type HubStats = {
  hub: { name: string; town: string | null; state: string | null; active: boolean } | null;
  waiting: number;
  completed: number;
  doctors_available: number;
  cash_kobo: number;
  receipts: number;
};

/** The patient checked in on this tablet now, if any. Re-checks each time the screen shows. */
export function useHubPatient() {
  const { aal } = useAuth();
  const twoStep = aal.current === 'aal2';
  const [patient, setPatient] = useState<HubPatient | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!twoStep) {
      setPatient(null);
      return;
    }
    const { data, error: err } = await supabase.rpc('kiosk_current');
    if (err) {
      setError(safeMessage(err, 'Could not reach LanDu. Check your network.'));
      setPatient(null);
      return;
    }
    setError(null);
    setPatient(((data as HubPatient[] | null) ?? [])[0] ?? null);
  }, [twoStep]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { patient, error, reload, twoStep };
}

export async function finishCheckIn(sessionId: string) {
  await supabase.rpc('kiosk_end_session', { p_session: sessionId });
}

/** Minutes left on the check-in, ticking each minute. */
export function useMinutesLeft(expiresAt: string | undefined) {
  const calc = () => (expiresAt ? Math.max(0, Math.round((new Date(expiresAt).getTime() - Date.now()) / 60000)) : 0);
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    const t = setInterval(() => setLeft(calc()), 30000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt]);
  return left;
}

/** The checked-in patient, shown at the top of every hub action screen. */
export function HubPatientBar({ patient, onFinish }: { patient: HubPatient; onFinish?: () => void }) {
  const left = useMinutesLeft(patient.expires_at);
  const facts = [patient.landu_number, patient.age != null ? `${patient.age} yrs` : null, patient.sex].filter(Boolean).join(' · ');
  return (
    <View style={styles.bar} accessibilityRole="summary" accessibilityLabel={`Checked in: ${patient.full_name}. ${facts}. ${left} minutes left.`}>
      <View style={styles.barIcon}>
        <Ionicons name="person" size={icon.md} color={colors.onBrand} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.barName} numberOfLines={1}>
          {patient.full_name || 'Patient'}
        </Text>
        <Text style={styles.barFacts} numberOfLines={1}>
          {facts || 'Checked in'} · <Text style={tabular}>{left} min left</Text>
        </Text>
      </View>
      {onFinish ? (
        <Tap feedback="dim" onPress={onFinish} style={styles.barFinish} accessibilityLabel="Finish with this patient">
          <Text style={styles.barFinishText}>Finish</Text>
        </Tap>
      ) : null}
    </View>
  );
}

/** Shown on a hub action screen when nobody is checked in. */
export function NeedsPatient() {
  return (
    <View style={styles.needs}>
      <View style={styles.needsIcon}>
        <Ionicons name="person-add-outline" size={icon.lg} color={colors.brand} />
      </View>
      <Text style={styles.needsTitle}>Check a patient in first</Text>
      <Text style={styles.needsText}>
        Use the patient's app code, or their LanDu card and PIN. You only ever see the person who is checked in.
      </Text>
      <Button label="Find patient" onPress={() => router.replace('/hub/checkin')} style={{ alignSelf: 'stretch' }} />
      <Button label="Register new patient" variant="outline" onPress={() => router.replace('/hub/register')} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

/** Shown when the operator hasn't done two-step sign-in in this session. */
export function NeedsTwoStep() {
  return (
    <View style={styles.needs}>
      <View style={styles.needsIcon}>
        <Ionicons name="shield-checkmark-outline" size={icon.lg} color={colors.brand} />
      </View>
      <Text style={styles.needsTitle}>Two-step sign-in needed</Text>
      <Text style={styles.needsText}>
        Hub work handles other people's health details, so LanDu asks for a code from your authenticator app each time you sign in.
      </Text>
      <Button label="Set up or enter code" onPress={() => router.push('/two-step')} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

export const hubStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  content: { padding: space.lg, gap: space.lg, paddingBottom: 48, width: '100%', maxWidth: 760, alignSelf: 'center' },
  label: { fontSize: 14, fontFamily: fonts.semibold, color: colors.ink },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.field,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 17,
    color: colors.ink,
    backgroundColor: colors.card,
    fontFamily: fonts.body,
  },
  bigInput: { fontSize: 28, letterSpacing: 6, textAlign: 'center', fontFamily: fonts.bold, ...tabular },
  hint: { fontSize: 13, color: colors.muted, fontFamily: fonts.body, lineHeight: 19 },
  error: { fontSize: 15, color: colors.danger, fontFamily: fonts.semibold, lineHeight: 21 },
  section: { fontSize: 18, fontFamily: fonts.display, color: colors.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.lg, gap: space.md },
});

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.night,
    borderRadius: radius.md,
    padding: space.md,
  },
  barIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  barName: { fontSize: 17, fontFamily: fonts.bold, color: colors.onNight },
  barFacts: { fontSize: 13, fontFamily: fonts.body, color: colors.onNightSoft, marginTop: 2 },
  barFinish: { minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.nightRaised, justifyContent: 'center' },
  barFinishText: { fontSize: 15, fontFamily: fonts.semibold, color: colors.onNight },
  needs: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl, maxWidth: 480, alignSelf: 'center', width: '100%' },
  needsIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brandTint, alignItems: 'center', justifyContent: 'center' },
  needsTitle: { fontSize: 22, fontFamily: fonts.display, color: colors.ink, textAlign: 'center' },
  needsText: { fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22, fontFamily: fonts.body },
});
