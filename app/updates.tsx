import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Notifications from 'expo-notifications';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Tap } from '@/components/Tap';
import { Loading, Message } from '@/components/ui';
import { useProfile } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import { colors, fonts, formatWhen, icon, motion, radius, space } from '@/lib/theme';

type Kind =
  | 'result_in'
  | 'result_ready'
  | 'test_ordered'
  | 'order_received'
  | 'visit_booked'
  | 'visit_confirmed'
  | 'visit_cancelled'
  | 'application_reviewed'
  | 'queue_matched'
  | 'visit_soon'
  | 'follow_up_due'
  | 'complaint_answered';

type Row = { id: string; kind: Kind; ref_table: string; ref_id: string; created_at: string; read_at: string | null };

/** What the person sees once signed in. The push itself never carries any of this. */
type Shown = Row & { title: string; detail: string; go: () => void };

const ICONS: Record<Kind, keyof typeof Ionicons.glyphMap> = {
  result_in: 'document-text-outline',
  result_ready: 'document-text-outline',
  test_ordered: 'flask-outline',
  order_received: 'cube-outline',
  visit_booked: 'calendar-outline',
  visit_confirmed: 'calendar-outline',
  visit_cancelled: 'close-circle-outline',
  application_reviewed: 'shield-checkmark-outline',
  queue_matched: 'medkit-outline',
  visit_soon: 'alarm-outline',
  follow_up_due: 'repeat-outline',
  complaint_answered: 'chatbubble-ellipses-outline',
};

async function describe(rows: Row[], role: string | undefined): Promise<Shown[]> {
  const ids = (table: string) => [...new Set(rows.filter((r) => r.ref_table === table).map((r) => r.ref_id))];

  // Each lookup goes through the same privacy rules as the rest of the app: you only see what you may.
  const [orders, records, visits, apps, follows] = await Promise.all([
    ids('lab_orders').length
      ? supabase.from('lab_orders').select('id, test_name, status').in('id', ids('lab_orders'))
      : Promise.resolve({ data: [] as { id: string; test_name: string; status: string }[] }),
    ids('records').length
      ? supabase.from('records').select('id, title').in('id', ids('records'))
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    ids('appointments').length
      ? supabase.from('appointments').select('id, starts_at, doctors(display_name)').in('id', ids('appointments'))
      : Promise.resolve({ data: [] as unknown[] }),
    ids('provider_applications').length
      ? supabase.from('provider_applications').select('id, status').in('id', ids('provider_applications'))
      : Promise.resolve({ data: [] as { id: string; status: string }[] }),
    ids('follow_ups').length
      ? supabase.from('follow_ups').select('id, due_on, note, doctor_id, doctors(display_name)').in('id', ids('follow_ups'))
      : Promise.resolve({ data: [] as unknown[] }),
  ]);

  const order = new Map((orders.data ?? []).map((o) => [o.id, o]));
  const record = new Map((records.data ?? []).map((r) => [r.id, r]));
  const visit = new Map(
    ((visits.data ?? []) as { id: string; starts_at: string; doctors: { display_name: string } | null }[]).map((v) => [v.id, v]),
  );
  const app = new Map((apps.data ?? []).map((a) => [a.id, a]));
  const follow = new Map(
    ((follows.data ?? []) as { id: string; due_on: string; note: string | null; doctor_id: string; doctors: { display_name: string } | null }[]).map((f) => [f.id, f]),
  );
  const isDoctor = role === 'doctor';

  return rows.map((r) => {
    const o = order.get(r.ref_id);
    const rec = record.get(r.ref_id);
    const v = visit.get(r.ref_id);
    const a = app.get(r.ref_id);
    const f = follow.get(r.ref_id);
    const openVisit = () =>
      isDoctor ? router.push(`/doctor/visit/${r.ref_id}`) : router.push(`/visit/${r.ref_id}`);
    switch (r.kind) {
      case 'result_in':
        return { ...r, title: 'A test result came in', detail: rec?.title ?? 'Open your queue to see it.', go: () => router.push('/queue') };
      case 'result_ready':
        return { ...r, title: 'Your test result is ready', detail: o?.test_name ?? 'Open Test results to see it.', go: () => router.push('/records') };
      case 'test_ordered':
        return { ...r, title: 'Your doctor ordered a test', detail: o?.test_name ?? 'Open Test results to see it.', go: () => router.push('/records') };
      case 'order_received':
        return { ...r, title: 'New order', detail: o?.test_name ?? 'Open Orders to see it.', go: () => router.push('/orders') };
      case 'visit_booked':
        return { ...r, title: 'New visit booked', detail: v ? formatWhen(v.starts_at) : 'Open to see the time.', go: openVisit };
      case 'visit_confirmed':
        return {
          ...r,
          title: 'Your visit is confirmed',
          detail: v ? `${v.doctors?.display_name ?? 'Your doctor'} · ${formatWhen(v.starts_at)}` : 'Open to see the time.',
          go: openVisit,
        };
      case 'visit_cancelled':
        return { ...r, title: 'A visit was cancelled', detail: v ? formatWhen(v.starts_at) : 'Open to see which one.', go: openVisit };
      case 'queue_matched':
        return {
          ...r,
          title: 'A doctor will see you now',
          detail: v ? `${v.doctors?.display_name ?? 'Your doctor'} · pay to join the call` : 'Open to pay and join.',
          go: () => router.push({ pathname: '/pay/[appointmentId]', params: { appointmentId: r.ref_id } }),
        };
      case 'visit_soon':
        return { ...r, title: 'Your visit starts in about an hour', detail: v ? formatWhen(v.starts_at) : 'Open to see the time.', go: openVisit };
      case 'follow_up_due':
        return {
          ...r,
          title: `Time for your follow-up${f?.doctors?.display_name ? ` with ${f.doctors.display_name}` : ''}`,
          detail: f?.note ?? 'Book a visit when you are ready.',
          go: () => (f ? router.push({ pathname: '/doctors/[id]', params: { id: f.doctor_id } }) : router.push('/')),
        };
      case 'complaint_answered':
        return { ...r, title: 'LanDu answered your message', detail: 'Open Help & support to read it.', go: () => router.push('/support') };
      case 'application_reviewed':
        return {
          ...r,
          title: a?.status === 'approved' ? 'Your application was approved' : 'Your application was reviewed',
          detail: a?.status === 'approved' ? 'You can start seeing patients.' : 'Open to see the note from our team.',
          go: () => router.push('/join'),
        };
    }
  });
}

function ago(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return formatWhen(iso);
}

export default function Updates() {
  const { ref } = useLocalSearchParams<{ ref?: string }>();
  const { profile } = useProfile();
  const [items, setItems] = useState<Shown[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const opened = useRef(false);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('notifications')
      .select('id, kind, ref_table, ref_id, created_at, read_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (err) {
      setError('Could not load your updates. Check your network and try again.');
      return;
    }
    setError(null);
    setItems(await describe((data ?? []) as Row[], profile?.role));
  }, [profile?.role]);

  useEffect(() => {
    load();
  }, [load]);

  const open = useCallback(async (item: Shown) => {
    if (!item.read_at) {
      setItems((list) => list?.map((x) => (x.id === item.id ? { ...x, read_at: new Date().toISOString() } : x)) ?? null);
      await supabase.rpc('mark_notifications_read', { p_id: item.id });
    }
    item.go();
  }, []);

  // Opened from a tapped notification: go straight to what it points to.
  useEffect(() => {
    if (!ref || !items || opened.current) return;
    const hit = items.find((x) => x.id === ref);
    if (hit) {
      opened.current = true;
      open(hit);
    }
  }, [ref, items, open]);

  const markAll = async () => {
    setItems((list) => list?.map((x) => ({ ...x, read_at: x.read_at ?? new Date().toISOString() })) ?? null);
    await supabase.rpc('mark_notifications_read', {});
    Notifications.setBadgeCountAsync(0).catch(() => false);
  };

  if (error) return <Message title="Couldn't load updates" text={error} onAction={load} />;
  if (!items) return <Loading />;

  const unread = items.filter((x) => !x.read_at).length;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(x) => x.id}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.brand}
          colors={[colors.brand]}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
      ListHeaderComponent={
        <View style={styles.head}>
          <View style={styles.privacy}>
            <Ionicons name="lock-closed-outline" size={icon.sm} color={colors.brand} accessibilityElementsHidden importantForAccessibility="no" />
            <Text style={styles.privacyText}>
              Notifications on your lock screen only say "You have a new update". The details are here, behind your sign-in.
            </Text>
          </View>
          {unread > 0 ? (
            <Tap feedback="dim" onPress={markAll} style={styles.markAll} accessibilityLabel={`Mark all ${unread} as read`}>
              <Text style={styles.markAllText}>Mark all as read</Text>
            </Tap>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="notifications-outline" size={icon.lg} color={colors.brand} />
          </View>
          <Text style={styles.emptyTitle}>No updates yet</Text>
          <Text style={styles.emptyText}>When a visit is confirmed or a result is ready, you'll see it here.</Text>
        </View>
      }
      renderItem={({ item, index }) => (
        <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * motion.stagger).duration(motion.open)}>
          <Tap
            onPress={() => open(item)}
            style={[styles.card, !item.read_at && styles.cardNew]}
            accessibilityLabel={`${item.read_at ? '' : 'New. '}${item.title}. ${item.detail}. ${ago(item.created_at)}`}
            accessibilityHint="Opens it"
          >
            <View style={[styles.iconWrap, !item.read_at && styles.iconWrapNew]}>
              <Ionicons name={ICONS[item.kind]} size={icon.md} color={item.read_at ? colors.muted : colors.brand} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.title, !item.read_at && styles.titleNew]}>{item.title}</Text>
              <Text style={styles.detail} numberOfLines={2}>
                {item.detail}
              </Text>
              <Text style={styles.when}>{ago(item.created_at)}</Text>
            </View>
            {!item.read_at ? <View style={styles.dot} /> : <Ionicons name="chevron-forward" size={icon.sm} color={colors.muted} />}
          </Tap>
        </Animated.View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  list: { padding: space.lg, gap: space.sm, paddingBottom: space.xxl },
  head: { gap: space.md, marginBottom: space.sm },
  privacy: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'flex-start',
    backgroundColor: colors.brandTint,
    borderRadius: radius.md,
    padding: space.md,
  },
  privacyText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.ink, fontFamily: fonts.body },
  markAll: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm },
  markAllText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.brand },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    minHeight: 72,
  },
  cardNew: { borderLeftWidth: 3, borderLeftColor: colors.brand },
  iconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center' },
  iconWrapNew: { backgroundColor: colors.brandTint },
  title: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink },
  titleNew: { fontFamily: fonts.bold },
  detail: { fontSize: 14, color: colors.muted, fontFamily: fonts.body, lineHeight: 20 },
  when: { fontSize: 12, color: colors.muted, fontFamily: fonts.body, marginTop: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand },
  empty: { alignItems: 'center', gap: space.md, paddingTop: space.xxl, paddingHorizontal: space.xl },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brandTint, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 20, fontFamily: fonts.display, color: colors.ink },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22, fontFamily: fonts.body },
});
