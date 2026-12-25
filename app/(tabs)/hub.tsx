import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Tap } from '@/components/Tap';
import { UpdatesBell } from '@/components/UpdatesBell';
import { finishCheckIn, HubPatientBar, NeedsTwoStep, useHubPatient, type HubStats } from '@/lib/hub';
import { signOut } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { colors, fonts, icon, motion, naira, radius, space, tabular } from '@/lib/theme';

type Action = {
  key: string;
  label: string;
  note: string;
  icon: keyof typeof Ionicons.glyphMap;
  href: '/hub/register' | '/hub/checkin' | '/hub/vitals' | '/hub/consult' | '/hub/results' | '/hub/receipts';
  needsPatient: boolean;
};

const ACTIONS: Action[] = [
  { key: 'register', label: 'Register patient', note: 'No phone or email needed', icon: 'person-add', href: '/hub/register', needsPatient: false },
  { key: 'find', label: 'Find patient', note: 'App code, or card and PIN', icon: 'search', href: '/hub/checkin', needsPatient: false },
  { key: 'vitals', label: 'Record vital signs', note: 'Blood pressure, sugar, weight…', icon: 'heart', href: '/hub/vitals', needsPatient: true },
  { key: 'consult', label: 'Start consultation', note: 'With an available doctor', icon: 'videocam', href: '/hub/consult', needsPatient: true },
  { key: 'results', label: 'Upload test results', note: 'Photo or PDF', icon: 'document-attach', href: '/hub/results', needsPatient: true },
  { key: 'pay', label: 'Payment and receipts', note: "Today's cash and sponsors", icon: 'receipt', href: '/hub/receipts', needsPatient: false },
];

/**
 * The health hub's own dashboard, built for a shared tablet on a counter: dark header with the hub's
 * name and live counts, big action tiles, and the one checked-in patient. No patient lists, ever.
 */
export default function HubDashboard() {
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  const { patient, reload: reloadPatient, twoStep } = useHubPatient();
  const [stats, setStats] = useState<HubStats | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);

  const loadStats = useCallback(async () => {
    if (!twoStep) return;
    const { data, error } = await supabase.rpc('hub_dashboard');
    setOffline(!!error);
    if (!error) setStats(data as HubStats);
  }, [twoStep]);

  useFocusEffect(
    useCallback(() => {
      loadStats();
      const t = setInterval(loadStats, 30000);
      return () => clearInterval(t);
    }, [loadStats]),
  );

  if (!twoStep) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <NeedsTwoStep />
      </SafeAreaView>
    );
  }

  const finish = async () => {
    if (!patient) return;
    await finishCheckIn(patient.session_id);
    await Promise.all([reloadPatient(), loadStats()]);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.onNight}
            onRefresh={async () => {
              setRefreshing(true);
              await Promise.all([loadStats(), reloadPatient()]);
              setRefreshing(false);
            }}
          />
        }
      >
        {/* Header: the hub, online state, live counts. */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>LanDu health hub</Text>
              <Text style={styles.hubName} accessibilityRole="header" numberOfLines={2}>
                {stats?.hub?.name ?? 'Your hub'}
              </Text>
              {stats?.hub?.town ? <Text style={styles.hubPlace}>{[stats.hub.town, stats.hub.state].filter(Boolean).join(', ')}</Text> : null}
            </View>
            <View style={styles.headerTools}>
              <UpdatesBell />
              <Tap feedback="dim" onPress={() => signOut()} style={styles.signOut} accessibilityLabel="Sign out of this hub tablet">
                <Ionicons name="log-out-outline" size={icon.md} color={colors.onNight} />
              </Tap>
            </View>
          </View>
          <View style={styles.status} accessibilityLiveRegion="polite">
            <View style={[styles.dot, { backgroundColor: offline ? colors.amber : colors.online }]} />
            <Text style={styles.statusText}>{offline ? 'Offline: check the network' : 'Online'}</Text>
          </View>
          <View style={styles.stats}>
            <Stat label="Waiting" value={stats?.waiting} />
            <Stat label="Completed" value={stats?.completed} />
            <Stat label="Doctors available" value={stats?.doctors_available} />
          </View>
        </View>

        {patient ? <HubPatientBar patient={patient} onFinish={finish} /> : (
          <View style={styles.nobody}>
            <Ionicons name="lock-closed-outline" size={icon.sm} color={colors.muted} />
            <Text style={styles.nobodyText}>No one is checked in. Find or register a patient to start.</Text>
          </View>
        )}

        <View style={[styles.grid, wide && styles.gridWide]}>
          {ACTIONS.map((a, i) => {
            const off = a.needsPatient && !patient;
            return (
              <Animated.View
                key={a.key}
                entering={FadeInDown.delay(i * motion.stagger).duration(motion.open)}
                style={wide ? styles.tileWide : styles.tileNarrow}
              >
                <Tap
                  onPress={() => router.push(a.href)}
                  disabled={off}
                  accessibilityState={{ disabled: off }}
                  accessibilityLabel={a.label}
                  accessibilityHint={off ? 'Check a patient in first' : a.note}
                  style={[styles.tile, off && styles.tileOff]}
                >
                  <View style={[styles.tileIcon, a.key === 'register' && styles.tileIconMain]}>
                    <Ionicons name={a.icon} size={icon.lg} color={a.key === 'register' ? colors.onBrand : colors.brand} />
                  </View>
                  <Text style={styles.tileLabel}>{a.label}</Text>
                  <Text style={styles.tileNote}>{off ? 'Check a patient in first' : a.note}</Text>
                </Tap>
              </Animated.View>
            );
          })}
        </View>

        {stats ? (
          <Text style={styles.footer}>
            Today: <Text style={tabular}>{stats.receipts}</Text> receipts · <Text style={tabular}>{naira(stats.cash_kobo)}</Text> cash
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: number | undefined }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value ?? 'loading'}`}>
      <Text style={styles.statValue}>{value ?? '–'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  content: { padding: space.lg, gap: space.lg, paddingBottom: 48, backgroundColor: colors.ground, flexGrow: 1 },
  header: { backgroundColor: colors.night, marginHorizontal: -space.lg, marginTop: -space.lg, padding: space.lg, paddingBottom: space.xl, gap: space.md },
  headerTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  headerTools: { flexDirection: 'row', gap: space.sm },
  kicker: { fontSize: 13, fontFamily: fonts.semibold, color: colors.onNightSoft, textTransform: 'uppercase', letterSpacing: 1 },
  hubName: { fontSize: 28, fontFamily: fonts.display, color: colors.onNight, marginTop: 4 },
  hubPlace: { fontSize: 15, fontFamily: fonts.body, color: colors.onNightSoft, marginTop: 2 },
  signOut: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.nightRaised, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.onNight },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, backgroundColor: colors.nightRaised, borderRadius: radius.md, padding: space.md, gap: 2 },
  statValue: { fontSize: 34, fontFamily: fonts.display, color: colors.onNight, ...tabular },
  statLabel: { fontSize: 13, fontFamily: fonts.semibold, color: colors.onNightSoft },
  nobody: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.sunken, borderRadius: radius.md, padding: space.md },
  nobodyText: { flex: 1, fontSize: 14, fontFamily: fonts.body, color: colors.muted },
  grid: { gap: space.md },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  tileWide: { width: '31.5%' },
  tileNarrow: { width: '100%' },
  tile: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, gap: space.sm, minHeight: 132 },
  tileOff: { opacity: 0.5 },
  tileIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.brandTint, alignItems: 'center', justifyContent: 'center' },
  tileIconMain: { backgroundColor: colors.brand },
  tileLabel: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  tileNote: { fontSize: 14, fontFamily: fonts.body, color: colors.muted },
  footer: { fontSize: 14, fontFamily: fonts.body, color: colors.muted, textAlign: 'center' },
});
