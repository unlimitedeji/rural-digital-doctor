import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tap } from '@/components/Tap';
import { Button } from '@/components/ui';
import { TextField } from '@/components/TextField';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius, space } from '@/lib/theme';

const WORDS = ['', 'Poor', 'Not good', 'Okay', 'Good', 'Excellent'];

/** After a completed visit: rate it 1–5 and say why. Shown to LanDu's quality team, not the doctor by name. */
export function RateVisit({ appointmentId }: { appointmentId: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.from('visit_feedback').select('rating, comment').eq('appointment_id', appointmentId).maybeSingle().then(({ data }) => {
      if (data) {
        setRating(data.rating);
        setComment(data.comment ?? '');
        setSaved(true);
      }
    });
  }, [appointmentId]);

  async function save() {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('submit_feedback', { p_appointment: appointmentId, p_rating: rating, p_comment: comment || undefined });
    setBusy(false);
    if (err) return setError(safeMessage(err, 'Could not save. Try again.'));
    setSaved(true);
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{saved ? 'Thanks for rating this visit' : 'How was this visit?'}</Text>
      <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Rating out of 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <Tap
            key={n}
            feedback="scale"
            onPress={() => { setRating(n); setSaved(false); }}
            accessibilityRole="radio"
            accessibilityState={{ checked: rating === n }}
            accessibilityLabel={`${n} out of 5, ${WORDS[n]}`}
            style={styles.star}
          >
            <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={32} color={n <= rating ? colors.amber : colors.field} />
          </Tap>
        ))}
      </View>
      {rating ? <Text style={styles.word}>{WORDS[rating]}</Text> : null}
      {rating && !saved ? (
        <>
          <TextField label="Anything to add? (optional)" value={comment} onChangeText={setComment} maxLength={1000} multiline />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label="Send rating" onPress={save} busy={busy} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.lg, gap: space.md },
  title: { fontSize: 17, fontFamily: fonts.bold, color: colors.ink },
  stars: { flexDirection: 'row', gap: space.xs },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  word: { fontSize: 14, fontFamily: fonts.semibold, color: colors.muted },
  error: { fontSize: 14, color: colors.danger, fontFamily: fonts.semibold },
});
