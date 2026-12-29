import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Chip } from '@/components/ui';
import { TextField } from '@/components/TextField';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@/lib/useQuery';
import { colors, fonts, formatWhen, radius, space } from '@/lib/theme';

type Cat = 'doctor' | 'payment' | 'hub' | 'app' | 'other';
const CATS: { id: Cat; label: string }[] = [
  { id: 'payment', label: 'Payment or refund' },
  { id: 'doctor', label: 'A doctor or visit' },
  { id: 'hub', label: 'A health hub' },
  { id: 'app', label: 'The app' },
  { id: 'other', label: 'Something else' },
];
const STATUS: Record<string, { label: string; color: string }> = {
  open: { label: 'Sent', color: colors.amberText },
  in_review: { label: 'Being looked at', color: colors.amberText },
  resolved: { label: 'Answered', color: colors.success },
  rejected: { label: 'Answered', color: colors.muted },
};

/** Help & support: send LanDu a problem or complaint and see our answer. Goes to the admin team. */
export default function Support() {
  const [cat, setCat] = useState<Cat>('payment');
  const [visit, setVisit] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const visits = useQuery(
    () => supabase.from('appointments').select('id, starts_at, doctors(display_name)').order('starts_at', { ascending: false }).limit(5),
    [],
    { onFocus: false },
  );
  const mine = useQuery(
    () => supabase.from('complaints').select('id, created_at, category, message, status, resolution').order('created_at', { ascending: false }).limit(20),
    [],
  );

  async function send() {
    setBusy(true);
    setNote(null);
    const { error } = await supabase.rpc('submit_complaint', { p_category: cat, p_message: message, ...(visit ? { p_appointment: visit } : {}) });
    setBusy(false);
    if (error) return setNote({ ok: false, text: safeMessage(error, 'Could not send. Check your network and try again.') });
    setMessage('');
    setVisit(null);
    setNote({ ok: true, text: "Sent. We'll answer here, usually within 2 working days." });
    mine.reload();
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.lead}>Tell us what went wrong or what you need. A person on the LanDu team reads every message.</Text>
      <View style={styles.row}>
        {CATS.map((c) => (
          <Chip key={c.id} label={c.label} selected={cat === c.id} onPress={() => setCat(c.id)} />
        ))}
      </View>
      {(cat === 'payment' || cat === 'doctor') && visits.data?.length ? (
        <View style={{ gap: space.sm }}>
          <Text style={styles.label}>Which visit? (optional)</Text>
          <View style={styles.row}>
            {(visits.data as unknown as { id: string; starts_at: string; doctors: { display_name: string } | null }[]).map((v) => (
              <Chip key={v.id} label={v.doctors?.display_name ?? 'Visit'} note={formatWhen(v.starts_at)} selected={visit === v.id} onPress={() => setVisit(visit === v.id ? null : v.id)} />
            ))}
          </View>
        </View>
      ) : null}
      <TextField label="Your message" value={message} onChangeText={setMessage} multiline maxLength={2000} placeholder="What happened, and what would you like us to do?" />
      {note ? <Text style={[styles.note, { color: note.ok ? colors.success : colors.danger }]} accessibilityLiveRegion="polite">{note.text}</Text> : null}
      <Button label="Send to LanDu" onPress={send} busy={busy} disabled={message.trim().length < 5} />
      <Text style={styles.hint}>Never share your password or PIN. LanDu staff will never ask for them.</Text>

      {mine.data?.length ? (
        <View style={{ gap: space.sm }}>
          <Text style={styles.section}>Your messages</Text>
          {mine.data.map((m) => (
            <View key={m.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={[styles.status, { color: STATUS[m.status]?.color ?? colors.muted }]}>{STATUS[m.status]?.label ?? m.status}</Text>
                <Text style={styles.hint}>{formatWhen(m.created_at)}</Text>
              </View>
              <Text style={styles.message} numberOfLines={4}>{m.message}</Text>
              {m.resolution ? (
                <View style={styles.answer}>
                  <Text style={styles.answerLabel}>LanDu's answer</Text>
                  <Text style={styles.message}>{m.resolution}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, paddingBottom: 48, backgroundColor: colors.ground, flexGrow: 1 },
  lead: { fontSize: 15, fontFamily: fonts.body, color: colors.ink, lineHeight: 22 },
  label: { fontSize: 14, fontFamily: fonts.semibold, color: colors.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  note: { fontSize: 15, fontFamily: fonts.semibold },
  hint: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, lineHeight: 19 },
  section: { fontSize: 20, fontFamily: fonts.display, color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, gap: space.sm },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  status: { fontSize: 13, fontFamily: fonts.bold },
  message: { fontSize: 15, fontFamily: fonts.body, color: colors.ink, lineHeight: 21 },
  answer: { backgroundColor: colors.brandTint, borderRadius: radius.sm, padding: space.md, gap: 4 },
  answerLabel: { fontSize: 12, fontFamily: fonts.bold, color: colors.brand, textTransform: 'uppercase', letterSpacing: 0.5 },
});
