import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Chip } from '@/components/ui';
import { TextField } from '@/components/TextField';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, space } from '@/lib/theme';

const OPTIONS = [
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: '3 months', days: 90 },
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Doctor schedules a follow-up. The patient gets a private reminder on the day and a button to book. */
export function FollowUpForm({ appointmentId }: { appointmentId: string }) {
  const [days, setDays] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!days) return;
    const due = new Date(Date.now() + days * 864e5);
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('doctor_add_follow_up', { p_appointment: appointmentId, p_due_on: iso(due), p_note: note || undefined });
    setBusy(false);
    if (err) return setError(safeMessage(err, 'Could not save. Try again.'));
    setDone(due.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }));
    setNote('');
    setDays(null);
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Follow-up</Text>
      {done ? <Text style={styles.ok} accessibilityLiveRegion="polite">Follow-up set for {done}. The patient will get a reminder.</Text> : null}
      <View style={styles.row}>
        {OPTIONS.map((o) => (
          <Chip key={o.days} label={o.label} selected={days === o.days} onPress={() => setDays(o.days)} />
        ))}
      </View>
      <TextField label="What for? (the patient sees this)" value={note} onChangeText={setNote} maxLength={300} placeholder="For example recheck blood pressure" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Set follow-up" onPress={save} busy={busy} disabled={!days} variant="outline" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.lg, gap: space.md },
  title: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  ok: { fontSize: 14, color: colors.success, fontFamily: fonts.semibold },
  error: { fontSize: 14, color: colors.danger, fontFamily: fonts.semibold },
});
