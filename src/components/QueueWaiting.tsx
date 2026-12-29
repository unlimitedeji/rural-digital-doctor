import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@/lib/useQuery';
import { colors, fonts, icon, radius, space, tabular } from '@/lib/theme';

/** Doctor's Queue tab: patients waiting for the first free doctor. Refreshes every 15 seconds. */
export function QueueWaiting({ accepting }: { accepting: boolean }) {
  const { data, reload } = useQuery(() => supabase.rpc('queue_waiting'), [], { pollMs: 15000 });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = data ?? [];
  if (!list.length) return null;

  async function take(id: string) {
    setBusy(id);
    setError(null);
    const { data: aid, error: err } = await supabase.rpc('queue_take', { p_id: id });
    setBusy(null);
    if (err || !aid) {
      setError(safeMessage(err, 'Could not take this patient. Try again.'));
      return reload();
    }
    router.push({ pathname: '/doctor/visit/[id]', params: { id: aid } });
  }

  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <View style={styles.head}>
        <Ionicons name="people" size={icon.md} color={colors.onBrand} />
        <Text style={styles.title}>Waiting now · <Text style={tabular}>{list.length}</Text></Text>
      </View>
      {!accepting ? <Text style={styles.soft}>Turn on "Taking patients now" to take someone.</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {list.map((p, i) => (
        <View key={p.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>
              {p.first_name || 'Patient'}
              {p.age != null ? `, ${p.age}` : ''}
              {p.sex ? ` · ${p.sex}` : ''}
            </Text>
            <Text style={styles.reason} numberOfLines={2}>"{p.reason}"</Text>
            <Text style={styles.soft}>
              {p.mode === 'video' ? 'Video' : 'Audio'} · waiting {p.waited_minutes} min{p.at_hub ? ` · at ${p.at_hub}` : ''}
            </Text>
          </View>
          {i === 0 || accepting ? (
            <Button label="Take" onPress={() => take(p.id)} busy={busy === p.id} disabled={!accepting || !!busy} style={styles.take} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.night, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { fontSize: 18, fontFamily: fonts.display, color: colors.onNight },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.nightRaised, borderRadius: radius.md, padding: space.md },
  name: { fontSize: 16, fontFamily: fonts.bold, color: colors.onNight },
  reason: { fontSize: 14, fontFamily: fonts.body, color: colors.onNight, marginTop: 2 },
  soft: { fontSize: 13, fontFamily: fonts.body, color: colors.onNightSoft, marginTop: 2 },
  error: { fontSize: 14, fontFamily: fonts.semibold, color: colors.amberTint },
  take: { minWidth: 88 },
});
