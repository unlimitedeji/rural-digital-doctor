import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Loading } from '@/components/ui';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors, fonts, icon, radius, space, tabular } from '@/lib/theme';

type Visit = { started_at: string; ended_at: string | null; expires_at: string; kiosk: string; town: string | null; method: string };

/**
 * Check in at a LanDu health hub: show a one-time 6-digit code to the hub worker. It works once,
 * for 10 minutes, and lets that hub see only your name, age, upcoming visits and ordered tests
 * for 2 hours, or until they press Finish. Every check-in is listed here.
 */
export default function CheckInCode() {
  const [code, setCode] = useState<{ code: string; expires_at: string } | null>(null);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<Visit[] | null>(null);

  const loadHistory = useCallback(async () => {
    const { data } = await supabase.rpc('my_kiosk_checkins');
    setHistory((data as Visit[]) ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory]),
  );

  useEffect(() => {
    if (!code) return;
    const tick = () => setLeft(Math.max(0, Math.floor((new Date(code.expires_at).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [code]);

  async function newCode() {
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('my_checkin_code');
    setBusy(false);
    if (err) return setError(safeMessage(err, 'Could not get a code. Check your network and try again.'));
    setCode(((data as { code: string; expires_at: string }[]) ?? [])[0] ?? null);
  }

  const expired = code && left === 0;
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, '0');

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.codeCard}>
        {code && !expired ? (
          <>
            <Text style={styles.kicker}>Show this to the hub worker</Text>
            <Text style={styles.code} accessibilityLabel={`Code ${code.code.split('').join(' ')}`} selectable>
              {code.code.slice(0, 3)} {code.code.slice(3)}
            </Text>
            <Text style={styles.timer} accessibilityLiveRegion="polite">
              Works once · {mm}:{ss} left
            </Text>
          </>
        ) : (
          <>
            <Ionicons name="storefront-outline" size={icon.lg + 8} color={colors.onNight} />
            <Text style={styles.kicker}>{expired ? 'That code has expired' : 'At a LanDu health hub?'}</Text>
            <Text style={styles.explain}>Get a one-time code and read it to the hub worker. No one else can use it.</Text>
          </>
        )}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label={code && !expired ? 'Get a new code' : 'Get my code'} onPress={newCode} busy={busy} />

      <View style={styles.note}>
        <Ionicons name="lock-closed-outline" size={icon.sm} color={colors.brand} />
        <Text style={styles.noteText}>
          The hub sees only your name, age, upcoming visits and ordered tests, for 2 hours or until they finish. Never your records or notes.
        </Text>
      </View>

      <Text style={styles.section}>Your hub check-ins</Text>
      {history === null ? (
        <Loading />
      ) : history.length === 0 ? (
        <Text style={styles.muted}>None yet.</Text>
      ) : (
        history.map((h, i) => (
          <View key={i} style={styles.row}>
            <Ionicons name="storefront-outline" size={icon.md} color={colors.brand} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{[h.kiosk, h.town].filter(Boolean).join(', ')}</Text>
              <Text style={styles.muted}>
                {new Date(h.started_at).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
                {h.method === 'app_code' ? 'app code' : h.method === 'card_pin' ? 'card and PIN' : 'registered'}
                {!h.ended_at && new Date(h.expires_at) > new Date() ? ' · open now' : ''}
              </Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, paddingBottom: 48, backgroundColor: colors.ground, flexGrow: 1 },
  codeCard: { backgroundColor: colors.night, borderRadius: radius.lg, padding: space.xl, alignItems: 'center', gap: space.sm, minHeight: 200, justifyContent: 'center' },
  kicker: { fontSize: 15, fontFamily: fonts.semibold, color: colors.onNightSoft, textAlign: 'center' },
  code: { fontSize: 56, fontFamily: fonts.bold, color: colors.onNight, letterSpacing: 6, ...tabular },
  timer: { fontSize: 15, fontFamily: fonts.semibold, color: colors.onNight, ...tabular },
  explain: { fontSize: 15, fontFamily: fonts.body, color: colors.onNightSoft, textAlign: 'center', lineHeight: 22 },
  error: { fontSize: 15, color: colors.danger, fontFamily: fonts.semibold },
  note: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.brandTint, borderRadius: radius.md, padding: space.md },
  noteText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.ink, fontFamily: fonts.body },
  section: { fontSize: 20, fontFamily: fonts.display, color: colors.ink },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, padding: space.md },
  rowTitle: { fontSize: 15, fontFamily: fonts.semibold, color: colors.ink },
  muted: { fontSize: 13, color: colors.muted, fontFamily: fonts.body },
});
