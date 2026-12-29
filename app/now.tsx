import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Chip, Loading, Message } from '@/components/ui';
import { TextField } from '@/components/TextField';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@/lib/useQuery';
import { colors, fonts, icon, naira, radius, space, tabular } from '@/lib/theme';

type Status = {
  id: string;
  status: 'waiting' | 'matched' | 'cancelled' | 'expired';
  mode: 'video' | 'audio';
  created_at: string;
  appointment_id: string | null;
  doctor: string | null;
  fee_kobo: number | null;
  position: number | null;
  doctors_online: number;
} | null;

/**
 * See a doctor now: join one queue and the first free doctor takes you. You pay only once a doctor
 * has taken you (the fee is that doctor's), then the call opens.
 */
export default function SeeADoctorNow() {
  // Checks every 5 seconds while this screen is open, so the patient sees the moment a doctor takes them.
  const { data, error, loading, reload } = useQuery(async () => {
    const r = await supabase.rpc('queue_status', {});
    return { data: r.data as Status, error: r.error };
  }, [], { pollMs: 5000 });
  const [mode, setMode] = useState<'video' | 'audio'>('video');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (loading && !data) return <Loading />;
  if (error && !data) return <Message title="Couldn't reach LanDu" text={error} onAction={reload} />;

  async function join() {
    setBusy(true);
    setNote(null);
    const { error: err } = await supabase.rpc('queue_join', { p_mode: mode, p_reason: reason });
    setBusy(false);
    if (err) return setNote(safeMessage(err, 'Could not join. Check your network and try again.'));
    setReason('');
    reload();
  }

  async function leave() {
    setBusy(true);
    await supabase.rpc('queue_cancel');
    setBusy(false);
    reload();
  }

  // A doctor has taken you.
  if (data?.status === 'matched' && data.appointment_id) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.hero, styles.heroGood]} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle" size={44} color={colors.onBrand} />
          <Text style={styles.heroTitle}>{data.doctor ?? 'A doctor'} will see you now</Text>
          <Text style={styles.heroText}>
            {data.mode === 'video' ? 'Video call' : 'Audio call'} · <Text style={tabular}>{naira(data.fee_kobo ?? 0)}</Text>
          </Text>
        </View>
        <Text style={styles.hint}>Pay to confirm, then the call opens. If you don't pay within 15 minutes, the doctor moves to the next patient.</Text>
        <Button label={`Pay ${naira(data.fee_kobo ?? 0)} and join`} onPress={() => router.replace({ pathname: '/pay/[appointmentId]', params: { appointmentId: data.appointment_id! } })} />
      </ScrollView>
    );
  }

  // Waiting.
  if (data?.status === 'waiting') {
    const waited = Math.max(0, Math.round((Date.now() - new Date(data.created_at).getTime()) / 60000));
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero} accessibilityLiveRegion="polite">
          <Text style={styles.kicker}>You're in the queue</Text>
          <Text style={styles.position} accessibilityLabel={`Number ${data.position} in the queue`}>
            {data.position ?? '–'}
          </Text>
          <Text style={styles.heroText}>
            {data.doctors_online > 0
              ? `${data.doctors_online} ${data.doctors_online === 1 ? 'doctor is' : 'doctors are'} online · waiting ${waited} min`
              : 'No doctor is online right now. Stay here: we will take you as soon as one comes online.'}
          </Text>
        </View>
        <View style={styles.tip}>
          <Ionicons name="notifications-outline" size={icon.sm} color={colors.brand} />
          <Text style={styles.tipText}>You can leave this screen. We'll send a notification when a doctor takes you.</Text>
        </View>
        <Text style={styles.hint}>If no doctor takes you within an hour, you leave the queue and are not charged.</Text>
        <Button label="Leave the queue" variant="outline" onPress={leave} busy={busy} />
      </ScrollView>
    );
  }

  // Not in the queue yet (or the last try ended).
  const online = data?.doctors_online ?? 0;
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>See the first free doctor</Text>
        <Text style={styles.heroText}>
          {online > 0 ? `${online} ${online === 1 ? 'doctor is' : 'doctors are'} online now` : 'No doctor is online right now, but you can still wait.'}
        </Text>
      </View>
      {data?.status === 'expired' ? <Text style={styles.hint}>Your last wait ended after an hour with no doctor. You were not charged.</Text> : null}
      <View style={styles.row}>
        <Chip label="Video call" selected={mode === 'video'} onPress={() => setMode('video')} />
        <Chip label="Audio only (weak network)" selected={mode === 'audio'} onPress={() => setMode('audio')} />
      </View>
      <TextField
        label="What's wrong? (in a few words)"
        value={reason}
        onChangeText={setReason}
        placeholder="For example fever and headache since Monday"
        maxLength={300}
        multiline
        hint="Only the doctor who takes you sees this."
      />
      {note ? <Text style={styles.error} accessibilityLiveRegion="assertive">{note}</Text> : null}
      <Button label="Join the queue" onPress={join} busy={busy} disabled={reason.trim().length < 3} />
      <View style={styles.tip}>
        <Ionicons name="warning-outline" size={icon.sm} color={colors.danger} />
        <Text style={styles.tipText}>Chest pain, heavy bleeding, trouble breathing or fainting? Call 112 or go to the nearest hospital now.</Text>
      </View>
      <Button label="Book a time instead" variant="outline" onPress={() => router.replace('/doctors')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, paddingBottom: 48, backgroundColor: colors.ground, flexGrow: 1 },
  hero: { backgroundColor: colors.night, borderRadius: radius.lg, padding: space.xl, alignItems: 'center', gap: space.sm },
  heroGood: { backgroundColor: colors.brand },
  kicker: { fontSize: 15, fontFamily: fonts.semibold, color: colors.onNightSoft },
  position: { fontSize: 72, fontFamily: fonts.display, color: colors.onNight, ...tabular },
  heroTitle: { fontSize: 24, fontFamily: fonts.display, color: colors.onNight, textAlign: 'center' },
  heroText: { fontSize: 15, fontFamily: fonts.body, color: colors.onNightSoft, textAlign: 'center', lineHeight: 22 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tip: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, alignItems: 'flex-start' },
  tipText: { flex: 1, fontSize: 14, fontFamily: fonts.body, color: colors.ink, lineHeight: 20 },
  hint: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, lineHeight: 19 },
  error: { fontSize: 15, fontFamily: fonts.semibold, color: colors.danger },
});
