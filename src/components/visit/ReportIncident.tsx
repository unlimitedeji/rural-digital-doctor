import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tap } from '@/components/Tap';
import { Button, Chip } from '@/components/ui';
import { TextField } from '@/components/TextField';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, space } from '@/lib/theme';

const SEVERITY = [
  { id: 'low', label: 'Low' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'severe', label: 'Severe' },
  { id: 'critical', label: 'Critical' },
] as const;
const CATEGORY = [
  { id: 'medication', label: 'Medicine' },
  { id: 'diagnosis', label: 'Diagnosis' },
  { id: 'connection', label: 'Call or connection' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'conduct', label: 'Conduct' },
  { id: 'other', label: 'Other' },
] as const;

/** Report a clinical incident about this visit to LanDu's clinical lead. Closed by default. */
export function ReportIncident({ appointmentId }: { appointmentId: string }) {
  const [open, setOpen] = useState(false);
  const [severity, setSeverity] = useState<(typeof SEVERITY)[number]['id']>('moderate');
  const [category, setCategory] = useState<(typeof CATEGORY)[number]['id']>('other');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function send() {
    setBusy(true);
    setNote(null);
    const { error } = await supabase.rpc('report_incident', { p_severity: severity, p_category: category, p_description: text, p_appointment: appointmentId });
    setBusy(false);
    if (error) return setNote({ ok: false, text: safeMessage(error, 'Could not send. Try again.') });
    setText('');
    setOpen(false);
    setNote({ ok: true, text: 'Reported. The clinical lead will follow up with you.' });
  }

  if (!open)
    return (
      <View style={{ gap: space.sm }}>
        {note ? <Text style={[styles.note, { color: note.ok ? colors.success : colors.danger }]}>{note.text}</Text> : null}
        <Tap feedback="dim" onPress={() => setOpen(true)} style={styles.link} accessibilityRole="button">
          <Text style={styles.linkText}>Report a clinical incident</Text>
        </Tap>
      </View>
    );

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Report a clinical incident</Text>
      <Text style={styles.hint}>For anything that harmed or could have harmed a patient. Goes to LanDu's clinical lead, not the patient.</Text>
      <View style={styles.row}>{SEVERITY.map((s) => <Chip key={s.id} label={s.label} selected={severity === s.id} onPress={() => setSeverity(s.id)} />)}</View>
      <View style={styles.row}>{CATEGORY.map((c) => <Chip key={c.id} label={c.label} selected={category === c.id} onPress={() => setCategory(c.id)} />)}</View>
      <TextField label="What happened?" value={text} onChangeText={setText} multiline maxLength={4000} />
      {note && !note.ok ? <Text style={[styles.note, { color: colors.danger }]}>{note.text}</Text> : null}
      <Button label="Send report" onPress={send} busy={busy} disabled={text.trim().length < 10} variant="danger" />
      <Button label="Cancel" variant="outline" onPress={() => setOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.lg, gap: space.md, borderWidth: 1.5, borderColor: colors.dangerLine },
  title: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  hint: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, lineHeight: 19 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  note: { fontSize: 14, fontFamily: fonts.semibold },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.danger, textDecorationLine: 'underline' },
});
