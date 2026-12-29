import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Chip, Loading } from '@/components/ui';
import { finishCheckIn, hubStyles as s, HubPatientBar, NeedsPatient, NeedsTwoStep, useHubPatient } from '@/lib/hub';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { VITALS, type VitalKind } from '@/lib/vitals';
import { colors } from '@/lib/theme';

/** Record vital signs for the checked-in patient. They go into the patient's own record. */
export default function HubVitals() {
  const { patient, twoStep, reload } = useHubPatient();
  const [kind, setKind] = useState<VitalKind>('blood_pressure');
  const [v1, setV1] = useState('');
  const [v2, setV2] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string[]>([]);

  if (!twoStep) return <NeedsTwoStep />;
  if (patient === undefined) return <Loading />;
  if (!patient) return <NeedsPatient />;

  const info = VITALS.find((v) => v.id === kind)!;
  const isBp = kind === 'blood_pressure';
  const n1 = Number(v1.replace(',', '.'));
  const n2 = Number(v2.replace(',', '.'));
  const ready = v1 !== '' && n1 > 0 && (!isBp || (v2 !== '' && n2 > 0));

  async function save() {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('hub_record_vitals', {
      p_session: patient!.session_id,
      p_kind: kind,
      p_value_1: n1,
      p_value_2: isBp ? n2 : undefined,
      p_note: note || undefined,
    });
    setBusy(false);
    if (err) return setError(safeMessage(err, 'Could not save. Check the network and try again.'));
    setSaved((list) => [`${info.label}: ${isBp ? `${n1}/${n2}` : n1} ${info.unit}`, ...list]);
    setV1('');
    setV2('');
    setNote('');
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <HubPatientBar
          patient={patient}
          onFinish={async () => {
            await finishCheckIn(patient.session_id);
            await reload();
            router.back();
          }}
        />
        <View style={s.row}>
          {VITALS.map((v) => (
            <Chip key={v.id} label={v.label} selected={kind === v.id} onPress={() => { setKind(v.id); setV1(''); setV2(''); setError(null); }} />
          ))}
        </View>
        <Text style={s.hint}>{info.hint}</Text>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={s.label}>{isBp ? 'Top number' : `Reading (${info.unit})`}</Text>
            <TextInput style={[s.input, s.bigInput]} value={v1} onChangeText={setV1} keyboardType="decimal-pad" accessibilityLabel={isBp ? 'Top number' : info.label} />
          </View>
          {isBp ? (
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={s.label}>Bottom number</Text>
              <TextInput style={[s.input, s.bigInput]} value={v2} onChangeText={setV2} keyboardType="decimal-pad" accessibilityLabel="Bottom number" />
            </View>
          ) : null}
        </View>
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Note (optional)</Text>
          <TextInput style={s.input} value={note} onChangeText={setNote} placeholder="For example after walking, fasting" placeholderTextColor={colors.muted} maxLength={300} />
        </View>
        {error ? <Text style={s.error} accessibilityLiveRegion="assertive">{error}</Text> : null}
        <Button label="Save reading" onPress={save} disabled={!ready} busy={busy} />
        {saved.length ? (
          <View style={s.card} accessibilityLiveRegion="polite">
            <Text style={s.section}>Saved just now</Text>
            {saved.map((line, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <Text style={s.hint}>{line}</Text>
              </View>
            ))}
            <Button label="Start consultation" variant="outline" onPress={() => router.replace('/hub/consult')} />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
