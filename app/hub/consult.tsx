import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Tap } from '@/components/Tap';
import { Avatar, Button, Chip, Loading } from '@/components/ui';
import { finishCheckIn, hubStyles as s, HubPatientBar, NeedsPatient, NeedsTwoStep, useHubPatient } from '@/lib/hub';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors, fonts, naira, radius, space, tabular } from '@/lib/theme';

type Doc = { id: string; display_name: string; specialty: string | null; fee_video_kobo: number; fee_audio_kobo: number; languages: string[] | null };
type Booked = { id: string; starts_at: string; fee_kobo: number; status: string };
type Receipt = { receipt_no: string; amount_kobo: number; method: string; sponsor: string | null; created_at: string };

/**
 * Start a consultation for the checked-in patient: pick an available doctor, take cash or note the
 * sponsor, print the receipt number, then open the call on this tablet.
 */
export default function HubConsult() {
  const { patient, twoStep, reload } = useHubPatient();
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [mode, setMode] = useState<'video' | 'audio'>('video');
  const [pick, setPick] = useState<Doc | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [method, setMethod] = useState<'cash' | 'sponsored'>('cash');
  const [sponsor, setSponsor] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('doctors')
      .select('id, display_name, specialty, fee_video_kobo, fee_audio_kobo, languages')
      .eq('verified', true)
      .eq('accepting_now', true)
      .order('display_name')
      .then(({ data }) => setDocs((data as Doc[]) ?? []));
  }, []);

  if (!twoStep) return <NeedsTwoStep />;
  if (patient === undefined || docs === null) return <Loading />;
  if (!patient) return <NeedsPatient />;

  const fee = (d: Doc) => (mode === 'video' ? d.fee_video_kobo : d.fee_audio_kobo);

  async function book() {
    if (!pick) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('hub_book_visit', { p_session: patient!.session_id, p_doctor: pick.id, p_mode: mode });
    setBusy(false);
    if (err) return setError(safeMessage(err, 'Could not book. Check the network and try again.'));
    setBooked(data as Booked);
  }

  async function pay() {
    if (!booked) return;
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('hub_take_payment', {
      p_session: patient!.session_id,
      p_appointment: booked.id,
      p_method: method,
      p_sponsor: method === 'sponsored' ? sponsor : undefined,
    });
    setBusy(false);
    if (err) return setError(safeMessage(err, 'Could not record the payment. Try again.'));
    setReceipt(data as Receipt);
  }

  const bar = (
    <HubPatientBar
      patient={patient}
      onFinish={async () => {
        await finishCheckIn(patient.session_id);
        await reload();
        router.back();
      }}
    />
  );

  // 3. Paid: show the receipt and open the call.
  if (booked && receipt) {
    return (
      <ScrollView contentContainerStyle={s.content}>
        {bar}
        <View style={styles.receipt} accessible accessibilityLabel={`Receipt ${receipt.receipt_no}, ${naira(receipt.amount_kobo)}, ${receipt.method}`}>
          <Text style={styles.receiptKicker}>Receipt</Text>
          <Text style={styles.receiptNo} selectable>
            {receipt.receipt_no}
          </Text>
          <Text style={styles.receiptAmount}>{naira(receipt.amount_kobo)}</Text>
          <Text style={styles.receiptLine}>
            {receipt.method === 'cash' ? 'Paid in cash' : `Sponsored by ${receipt.sponsor}`} · {pick?.display_name}
          </Text>
          <Text style={styles.receiptLine}>{new Date(receipt.created_at).toLocaleString('en-NG')}</Text>
        </View>
        <Text style={s.hint}>Write the receipt number on the patient's paper receipt. The call opens on this tablet; the doctor joins from their phone.</Text>
        <Button label={mode === 'video' ? 'Open video call' : 'Open audio call'} onPress={() => router.push({ pathname: '/call/[id]', params: { id: booked.id } })} />
      </ScrollView>
    );
  }

  // 2. Booked: take payment.
  if (booked) {
    return (
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {bar}
        <View style={s.card}>
          <Text style={s.section}>Payment</Text>
          <Text style={styles.feeBig}>{naira(booked.fee_kobo)}</Text>
          <Text style={s.hint}>
            {pick?.display_name} · {mode === 'video' ? 'Video' : 'Audio'} · starts {new Date(booked.starts_at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}
          </Text>
          <View style={s.row}>
            <Chip label="Cash" selected={method === 'cash'} onPress={() => setMethod('cash')} />
            <Chip label="Sponsored (free visit)" selected={method === 'sponsored'} onPress={() => setMethod('sponsored')} />
          </View>
          {method === 'sponsored' ? (
            <View style={{ gap: 8 }}>
              <Text style={s.label}>Sponsor</Text>
              <TextInput
                style={s.input}
                value={sponsor}
                onChangeText={setSponsor}
                placeholder="For example Omu Women's Cooperative"
                placeholderTextColor={colors.muted}
                maxLength={120}
                accessibilityLabel="Sponsor name"
              />
            </View>
          ) : (
            <Text style={s.hint}>Count the cash before you confirm. It shows in today's receipts for the end-of-day count.</Text>
          )}
        </View>
        {error ? <Text style={s.error} accessibilityLiveRegion="assertive">{error}</Text> : null}
        <Button
          label={method === 'cash' ? `Cash received: ${naira(booked.fee_kobo)}` : 'Confirm sponsored visit'}
          onPress={pay}
          disabled={method === 'sponsored' && !sponsor.trim()}
          busy={busy}
        />
      </ScrollView>
    );
  }

  // 1. Choose a doctor.
  return (
    <ScrollView contentContainerStyle={s.content}>
      {bar}
      <View style={s.row}>
        <Chip label="Video call" selected={mode === 'video'} onPress={() => setMode('video')} />
        <Chip label="Audio only (weak network)" selected={mode === 'audio'} onPress={() => setMode('audio')} />
      </View>
      <Text style={s.section}>Doctors available now</Text>
      {docs.length === 0 ? (
        <View style={s.card}>
          <Text style={s.hint}>No doctor is taking calls right now. Try again in a few minutes, or book the patient for later from their app.</Text>
        </View>
      ) : (
        docs.map((d) => {
          const on = pick?.id === d.id;
          return (
            <Tap
              key={d.id}
              onPress={() => setPick(d)}
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${d.display_name}, ${d.specialty ?? 'General practice'}, ${naira(fee(d))}`}
              style={[styles.doc, on && styles.docOn]}
            >
              <Avatar name={d.display_name} />
              <View style={{ flex: 1 }}>
                <Text style={styles.docName}>{d.display_name}</Text>
                <Text style={s.hint}>
                  {d.specialty ?? 'General practice'}
                  {d.languages?.length ? ` · ${d.languages.join(', ')}` : ''}
                </Text>
              </View>
              <Text style={styles.docFee}>{naira(fee(d))}</Text>
            </Tap>
          );
        })
      )}
      {error ? <Text style={s.error} accessibilityLiveRegion="assertive">{error}</Text> : null}
      <Button label={pick ? `Book ${pick.display_name} now` : 'Choose a doctor'} onPress={book} disabled={!pick} busy={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  doc: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, borderWidth: 2, borderColor: 'transparent' },
  docOn: { borderColor: colors.brand },
  docName: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  docFee: { fontSize: 16, fontFamily: fonts.bold, color: colors.brand, ...tabular },
  feeBig: { fontSize: 40, fontFamily: fonts.display, color: colors.ink, ...tabular },
  receipt: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, alignItems: 'center', gap: space.xs, borderWidth: 2, borderColor: colors.line, borderStyle: 'dashed' },
  receiptKicker: { fontSize: 13, fontFamily: fonts.semibold, color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 },
  receiptNo: { fontSize: 28, fontFamily: fonts.bold, color: colors.ink, letterSpacing: 2, ...tabular },
  receiptAmount: { fontSize: 22, fontFamily: fonts.display, color: colors.brand, marginTop: space.sm, ...tabular },
  receiptLine: { fontSize: 14, fontFamily: fonts.body, color: colors.muted },
});
