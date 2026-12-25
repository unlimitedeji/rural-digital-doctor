import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Loading, Message } from '@/components/ui';
import { hubStyles as s, NeedsTwoStep } from '@/lib/hub';
import { useAuth } from '@/lib/auth';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors, fonts, naira, radius, space, tabular } from '@/lib/theme';

type Row = { receipt_no: string; amount_kobo: number; method: 'cash' | 'sponsored'; sponsor: string | null; created_at: string; patient: string; operator: string };

/** Today's receipts at this hub, for the end-of-day cash count. First names only. */
export default function HubReceipts() {
  const { aal } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.rpc('hub_receipts_today');
    if (err) return setError(safeMessage(err, 'Could not load receipts.'));
    setError(null);
    setRows((data as Row[]) ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (aal.current === 'aal2') load();
    }, [aal, load]),
  );

  if (aal.current !== 'aal2') return <NeedsTwoStep />;
  if (error) return <Message title="Couldn't load receipts" text={error} onAction={load} />;
  if (!rows) return <Loading />;

  const cash = rows.filter((r) => r.method === 'cash').reduce((n, r) => n + r.amount_kobo, 0);
  const sponsored = rows.filter((r) => r.method === 'sponsored');

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={[s.content, { gap: space.sm }]}
      data={rows}
      keyExtractor={(r) => r.receipt_no}
      ListHeaderComponent={
        <View style={styles.summary}>
          <View style={styles.sumBox}>
            <Text style={styles.sumValue}>{naira(cash)}</Text>
            <Text style={styles.sumLabel}>Cash to hand in today</Text>
          </View>
          <View style={styles.sumBox}>
            <Text style={styles.sumValue}>{sponsored.length}</Text>
            <Text style={styles.sumLabel}>Sponsored visits</Text>
          </View>
        </View>
      }
      ListEmptyComponent={<Text style={[s.hint, { textAlign: 'center', marginTop: space.xl }]}>No receipts yet today.</Text>}
      renderItem={({ item }) => (
        <View style={styles.row} accessible accessibilityLabel={`${item.receipt_no}, ${naira(item.amount_kobo)}, ${item.method === 'cash' ? 'cash' : `sponsored by ${item.sponsor}`}, ${item.patient}`}>
          <View style={{ flex: 1 }}>
            <Text style={styles.no}>{item.receipt_no}</Text>
            <Text style={s.hint}>
              {new Date(item.created_at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })} · {item.patient} · by {item.operator}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.amount}>{naira(item.amount_kobo)}</Text>
            <Text style={[styles.method, item.method === 'sponsored' && { color: colors.amberText }]}>
              {item.method === 'cash' ? 'Cash' : item.sponsor ?? 'Sponsored'}
            </Text>
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  sumBox: { flex: 1, backgroundColor: colors.night, borderRadius: radius.md, padding: space.lg, gap: 2 },
  sumValue: { fontSize: 28, fontFamily: fonts.display, color: colors.onNight, ...tabular },
  sumLabel: { fontSize: 13, fontFamily: fonts.semibold, color: colors.onNightSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: radius.md, padding: space.md },
  no: { fontSize: 15, fontFamily: fonts.bold, color: colors.ink, ...tabular },
  amount: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink, ...tabular },
  method: { fontSize: 13, fontFamily: fonts.semibold, color: colors.brand },
});
