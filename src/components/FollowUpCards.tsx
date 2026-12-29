import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Tap } from '@/components/Tap';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@/lib/useQuery';
import { colors, fonts, icon, radius, space } from '@/lib/theme';

/** Home: follow-ups a doctor asked for, with Book and Not needed. Shown from 3 days before the date. */
export function FollowUpCards() {
  const { data, reload } = useQuery(() => supabase.rpc('my_follow_ups'), []);
  const soon = (data ?? []).filter((f) => new Date(f.due_on).getTime() - Date.now() < 3 * 864e5);
  if (!soon.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      {soon.map((f) => {
        const overdue = new Date(f.due_on) < new Date(new Date().toDateString());
        return (
          <View key={f.id} style={styles.card}>
            <View style={styles.top}>
              <Ionicons name="repeat" size={icon.md} color={colors.amberText} />
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Follow-up with {f.doctor}</Text>
                <Text style={styles.text}>
                  {overdue ? 'Was due ' : 'Due '}
                  {new Date(f.due_on).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })}
                  {f.note ? ` · ${f.note}` : ''}
                </Text>
              </View>
            </View>
            <View style={styles.actions}>
              <Tap onPress={() => router.push({ pathname: '/doctors/[id]', params: { id: f.doctor_id } })} style={styles.book} accessibilityLabel={`Book a follow-up with ${f.doctor}`}>
                <Text style={styles.bookText}>Book</Text>
              </Tap>
              <Tap feedback="dim" onPress={async () => { await supabase.rpc('dismiss_follow_up', { p_id: f.id }); reload(); }} style={styles.skip} accessibilityLabel="Not needed">
                <Text style={styles.skipText}>Not needed</Text>
              </Tap>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.amberTint, borderRadius: radius.md, padding: space.md, gap: space.md },
  top: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  title: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  text: { fontSize: 14, fontFamily: fonts.body, color: colors.amberText, marginTop: 2 },
  actions: { flexDirection: 'row', gap: space.sm },
  book: { minHeight: 44, paddingHorizontal: space.xl, borderRadius: radius.pill, backgroundColor: colors.brand, justifyContent: 'center' },
  bookText: { fontSize: 15, fontFamily: fonts.bold, color: colors.onBrand },
  skip: { minHeight: 44, paddingHorizontal: space.lg, justifyContent: 'center' },
  skipText: { fontSize: 15, fontFamily: fonts.semibold, color: colors.amberText },
});
