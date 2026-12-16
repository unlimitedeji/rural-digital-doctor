import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CompactBar, LargeTitle, useCollapsingTitle } from '@/components/nav/CollapsingTitle';
import { Avatar, Button, Loading, Message } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { callWindow, isCallVisit } from '@/lib/call';
import { supabase } from '@/lib/supabase';
import { colors, formatWhen, modeLabels, naira, radius, type VisitMode, fonts, motion } from '@/lib/theme';

type Visit = {
  id: string;
  starts_at: string;
  ends_at: string;
  mode: VisitMode;
  status: 'pending_payment' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  fee_kobo: number;
  doctors: { display_name: string; specialty: string } | null;
};

const statusLabels: Record<Visit['status'], string> = {
  pending_payment: 'Waiting for payment',
  confirmed: 'Confirmed',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'Missed',
};

export default function Visits() {
  const { scrollY, onScroll } = useCollapsingTitle();
  const { session } = useAuth();
  const router = useRouter();
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloads, setReloads] = useState(0);
  const [cancelling, setCancelling] = useState<string | null>(null);

  async function cancel(id: string) {
    setCancelling(id);
    // The server cancels the visit and refunds a paid visit to the wallet.
    const { error: err } = await supabase.rpc('cancel_appointment', { p_appointment: id });
    setCancelling(null);
    if (err) setError('Could not cancel this visit. Check your network and try again.');
    else setReloads((n) => n + 1);
  }

  useFocusEffect(
    useCallback(() => {
      const userId = session?.user.id;
      if (!userId) return;
      let active = true;
      supabase
        .from('appointments')
        .select('id, starts_at, ends_at, mode, status, fee_kobo, doctors(display_name, specialty)')
        .eq('patient_id', userId)
        .order('starts_at', { ascending: false })
        .then(({ data, error: err }) => {
          if (!active) return;
          if (err) setError('Could not load your visits. Check your network and try again.');
          else setVisits((data as unknown as Visit[]) ?? []);
        });
      return () => {
        active = false;
      };
    }, [session?.user.id, reloads]),
  );

  if (error) return <Message title="Couldn't load visits" text={error} onAction={() => { setError(null); setReloads((n) => n + 1); }} />;
  if (!visits) return <Loading />;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <CompactBar title="My visits" scrollY={scrollY} />
      <Animated.FlatList
        onScroll={onScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={<LargeTitle title="My visits" subtitle="Upcoming first. Calls open 10 minutes before." scrollY={scrollY} />}
        data={visits}
        keyExtractor={(v) => v.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>You have no visits yet.</Text>}
        renderItem={({ item, index }) => (
          <Animated.View
            style={styles.card}
            entering={FadeInDown.delay(Math.min(index, 8) * motion.stagger).springify().damping(18).reduceMotion(ReduceMotion.System)}
          >
            <View style={styles.row}>
              <Text style={styles.when}>{formatWhen(item.starts_at)}</Text>
              <Text style={styles.status}>{statusLabels[item.status]}</Text>
            </View>
            <View style={styles.doctor}>
              <Avatar name={item.doctors?.display_name ?? 'Doctor'} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.doctors?.display_name ?? 'Doctor'}</Text>
                <Text style={styles.meta}>
                  {item.doctors?.specialty ?? ''} · {modeLabels[item.mode].label} · {naira(item.fee_kobo)}
                </Text>
              </View>
            </View>
            {item.status === 'pending_payment' ? (
              <Button
                label="Pay now"
                onPress={() => router.push({ pathname: '/pay/[appointmentId]', params: { appointmentId: item.id } })}
              />
            ) : null}
            {isCallVisit(item) && callWindow(item) === 'open' ? (
              <Button
                label={item.mode === 'video' ? 'Join video call' : 'Join audio call'}
                onPress={() => router.push({ pathname: '/call/[id]', params: { id: item.id } })}
              />
            ) : null}
            {isCallVisit(item) && callWindow(item) === 'early' ? (
              <Text style={styles.callNote}>The call button appears here 10 minutes before your visit.</Text>
            ) : null}
            {item.status === 'completed' || item.status === 'in_progress' ? (
              <Button
                label="View summary and medicine"
                variant="outline"
                onPress={() => router.push({ pathname: '/visit/[id]', params: { id: item.id } })}
              />
            ) : null}
            {item.status === 'pending_payment' || (item.status === 'confirmed' && new Date(item.starts_at) > new Date()) ? (
              <Button label="Cancel visit" variant="outline" busy={cancelling === item.id} onPress={() => cancel(item.id)} />
            ) : null}
          </Animated.View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  callNote: { fontSize: 14, color: colors.muted, lineHeight: 20, fontFamily: fonts.body },
  screen: { flex: 1, backgroundColor: colors.ground },
  title: { fontSize: 26, fontFamily: fonts.display, color: colors.ink, paddingHorizontal: 20, paddingTop: 20 },
  list: { padding: 20, gap: 12 },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 40, fontFamily: fonts.body },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  when: { fontSize: 13, fontFamily: fonts.bold, color: colors.ink },
  status: {
    fontSize: 12,
    fontFamily: fonts.bold,
    color: colors.brandDark,
    backgroundColor: colors.brandTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
  },
  doctor: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, fontFamily: fonts.body },
});
