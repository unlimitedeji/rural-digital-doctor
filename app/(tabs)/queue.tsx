import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Switch, Text, View } from 'react-native';
import { Tap } from '@/components/Tap';
import { UpdatesBell } from '@/components/UpdatesBell';
import { signOut } from '@/lib/push';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FingerprintRow } from '@/components/FingerprintRow';
import { Avatar, Button, Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, formatWhen, modeLabels, radius, type VisitMode, fonts } from '@/lib/theme';
import { QueueWaiting } from '@/components/QueueWaiting';

type QueueItem = {
  id: string;
  starts_at: string;
  mode: VisitMode;
  status: 'confirmed' | 'in_progress';
  reason: string | null;
  patient: { full_name: string } | null;
};

export default function Queue() {
  const { session } = useAuth();
  const router = useRouter();
  const userId = session?.user.id;
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [name, setName] = useState('');
  const [accepting, setAccepting] = useState(false);
  // Results patients or labs sent that this doctor has not opened yet, grouped by patient.
  const [newResults, setNewResults] = useState<{ patientId: string; name: string; count: number; visitId: string | null }[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      (async () => {
        const [doctor, visits] = await Promise.all([
          supabase.from('doctors').select('display_name, accepting_now').eq('id', userId).maybeSingle(),
          supabase
            .from('appointments')
            .select('id, starts_at, mode, status, reason, patient:profiles!appointments_patient_id_fkey(full_name)')
            .eq('doctor_id', userId)
            .in('status', ['confirmed', 'in_progress'])
            .order('starts_at'),
        ]);
        if (!active) return;
        setName(doctor.data?.display_name ?? '');
        setAccepting(doctor.data?.accepting_now ?? false);
        setItems((visits.data as unknown as QueueItem[] | null) ?? []);

        const unseen = await supabase
          .from('record_shares')
          .select('record_id, records(patient_id, patient:profiles!records_patient_id_fkey(full_name))')
          .eq('doctor_id', userId)
          .is('seen_at', null);
        const rows = (unseen.data as unknown as { records: { patient_id: string; patient: { full_name: string } | null } | null }[] | null) ?? [];
        const byPatient = new Map<string, { patientId: string; name: string; count: number; visitId: string | null }>();
        for (const row of rows) {
          if (!row.records) continue;
          const key = row.records.patient_id;
          const cur = byPatient.get(key) ?? { patientId: key, name: row.records.patient?.full_name || 'A patient', count: 0, visitId: null };
          cur.count += 1;
          byPatient.set(key, cur);
        }
        if (byPatient.size) {
          // Open each patient's latest visit with this doctor, where the results are listed.
          const latest = await supabase
            .from('appointments')
            .select('id, patient_id, starts_at')
            .eq('doctor_id', userId)
            .in('patient_id', [...byPatient.keys()])
            .order('starts_at', { ascending: false });
          for (const a of (latest.data as { id: string; patient_id: string }[] | null) ?? []) {
            const entry = byPatient.get(a.patient_id);
            if (entry && !entry.visitId) entry.visitId = a.id;
          }
        }
        if (active) setNewResults([...byPatient.values()]);
      })();
      return () => {
        active = false;
      };
    }, [userId]),
  );

  async function toggleAccepting(value: boolean) {
    if (!userId) return;
    setAccepting(value);
    const { error } = await supabase.from('doctors').update({ accepting_now: value }).eq('id', userId);
    if (error) setAccepting(!value);
  }

  if (!items) return <Loading />;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brand}>LanDu · for doctors</Text>
                <Text style={styles.title}>{name || 'Doctor'}</Text>
              </View>
              <UpdatesBell />
              <Tap accessibilityRole="button" onPress={() => signOut()} style={styles.signOut}>
                <Text style={styles.signOutText}>Sign out</Text>
              </Tap>
            </View>
            {newResults.length > 0 ? (
              <View style={styles.resultsCard} accessibilityLiveRegion="polite">
                <Text style={styles.resultsTitle}>
                  Results in · {newResults.reduce((n, r) => n + r.count, 0)} new
                </Text>
                {newResults.map((r) => (
                  <Tap
                    key={r.patientId}
                    accessibilityRole="button"
                    disabled={!r.visitId}
                    onPress={() => r.visitId && router.push({ pathname: '/doctor/visit/[id]', params: { id: r.visitId } })}
                    style={styles.resultsRow}
                  >
                    <Text style={styles.resultsName}>{r.name}</Text>
                    <Text style={styles.resultsCount}>
                      {r.count} result{r.count > 1 ? 's' : ''} · Open
                    </Text>
                  </Tap>
                ))}
              </View>
            ) : null}
            <View style={[styles.onlineCard, accepting && styles.onlineCardOn]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.onlineLabel, accepting && { color: colors.onBrand }]}>
                  {accepting ? 'Taking patients now' : 'Not taking patients'}
                </Text>
                <Text style={[styles.onlineNote, accepting && { color: colors.onBrandSoft }]}>
                  {accepting ? 'You show as online to patients' : 'Booked visits still go ahead'}
                </Text>
              </View>
              <Switch
                value={accepting}
                onValueChange={toggleAccepting}
                accessibilityLabel="Taking patients now"
                trackColor={{ true: colors.amber, false: colors.track }}
                thumbColor={colors.onBrand}
              />
            </View>
            <QueueWaiting accepting={accepting} />
            <Text style={styles.section}>Booked visits</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>No paid visits waiting.</Text>}
        ListFooterComponent={
          <View style={{ gap: 12 }}>
            <FingerprintRow />
            <Button label="Two-step sign-in" variant="outline" onPress={() => router.push('/two-step')} />
          </View>
        }
        renderItem={({ item }) => (
          <Tap
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/doctor/visit/[id]', params: { id: item.id } })}
            style={styles.card}
          >
            <Avatar name={item.patient?.full_name || 'Patient'} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.patient?.full_name || 'Patient'}</Text>
              <Text style={styles.meta}>
                {formatWhen(item.starts_at)} · {modeLabels[item.mode].label}
              </Text>
              {item.reason ? <Text style={styles.meta}>{item.reason}</Text> : null}
            </View>
            <Text style={styles.status}>{item.status === 'in_progress' ? 'In progress' : 'Open'}</Text>
          </Tap>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  resultsCard: { backgroundColor: colors.amberTint, borderRadius: radius.md, padding: 14, gap: 8 },
  resultsTitle: { fontSize: 16, fontFamily: fonts.bold, color: colors.amberText },
  resultsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  resultsName: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink, flex: 1 },
  resultsCount: { fontSize: 14, fontFamily: fonts.bold, color: colors.brandDark },
  screen: { flex: 1, backgroundColor: colors.ground },
  list: { padding: 20, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brand: { fontSize: 13, fontFamily: fonts.semibold, color: colors.brand },
  title: { fontSize: 26, fontFamily: fonts.display, color: colors.ink },
  signOut: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  signOutText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.muted },
  onlineCard: {
    backgroundColor: colors.sunken,
    borderRadius: radius.md,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  onlineCardOn: { backgroundColor: colors.brand },
  onlineLabel: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink },
  onlineNote: { fontSize: 12, color: colors.muted, fontFamily: fonts.body },
  section: { fontSize: 17, fontFamily: fonts.semibold, color: colors.ink },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 24, fontFamily: fonts.body },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  name: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, fontFamily: fonts.body },
  status: { fontSize: 13, fontFamily: fonts.bold, color: colors.brand },
});
