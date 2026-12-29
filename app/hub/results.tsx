import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Chip, Loading } from '@/components/ui';
import { finishCheckIn, hubStyles as s, HubPatientBar, NeedsPatient, NeedsTwoStep, useHubPatient } from '@/lib/hub';
import { safeFileName } from '@/lib/upload';
import { supabase } from '@/lib/supabase';
import { sqlNullable } from '@/lib/db';
import { colors, icon } from '@/lib/theme';

/**
 * Upload a test result the patient brought (paper or a file) for the checked-in patient.
 * If it answers a test their doctor ordered, it goes straight to that doctor too.
 * After upload the hub cannot open it again.
 */
export default function HubResults() {
  const { patient, twoStep, reload } = useHubPatient();
  const [order, setOrder] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);

  if (!twoStep) return <NeedsTwoStep />;
  if (patient === undefined) return <Loading />;
  if (!patient) return <NeedsPatient />;

  const chosen = patient.tests.find((t) => t.id === order);

  async function upload(source: 'camera' | 'file') {
    setError(null);
    let file: { uri: string; name: string; mimeType: string } | null = null;
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setError('Allow camera access to photograph the result.');
      const shot = await ImagePicker.launchCameraAsync({ quality: 0.7 });
      const a = shot.canceled ? null : shot.assets[0];
      if (a) file = { uri: a.uri, name: a.fileName ?? 'result.jpg', mimeType: a.mimeType ?? 'image/jpeg' };
    } else {
      const doc = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
      const a = doc.canceled ? null : doc.assets[0];
      if (a) file = { uri: a.uri, name: a.name, mimeType: a.mimeType ?? 'application/pdf' };
    }
    if (!file) return;
    setBusy(true);
    try {
      const made = await supabase.rpc('hub_add_result', { p_session: patient!.session_id, p_lab_order: sqlNullable(order), p_title: sqlNullable(title || chosen?.test || null) });
      const row = (made.data as { record_id: string; patient_id: string }[] | null)?.[0];
      if (made.error || !row) throw made.error;
      const path = `${row.patient_id}/${row.record_id}/${safeFileName(file.name)}`;
      const body = await (await fetch(file.uri)).arrayBuffer();
      const up = await supabase.storage.from('records').upload(path, body, { contentType: file.mimeType });
      if (up.error) throw up.error;
      const fin = await supabase.rpc('hub_attach_result', { p_session: patient!.session_id, p_record: row.record_id, p_lab_order: sqlNullable(order), p_paths: [path] });
      if (fin.error) throw fin.error;
      setDone((d) => [title || chosen?.test || 'Test result', ...d]);
      setTitle('');
      setOrder(null);
      await reload();
    } catch {
      setError('Could not upload. Check the network and try again.');
    }
    setBusy(false);
  }

  return (
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <HubPatientBar
        patient={patient}
        onFinish={async () => {
          await finishCheckIn(patient.session_id);
          await reload();
          router.back();
        }}
      />
      <View style={{ gap: 8 }}>
        <Text style={s.label}>Which test is this for?</Text>
        <View style={s.row}>
          {patient.tests.map((t) => (
            <Chip key={t.id} label={t.test} note="Ordered by their doctor" selected={order === t.id} onPress={() => setOrder(order === t.id ? null : t.id)} />
          ))}
          <Chip label="Another result" selected={order === null} onPress={() => setOrder(null)} />
        </View>
        <Text style={s.hint}>
          {chosen ? 'It will go straight to the doctor who ordered it.' : 'It is saved in the patient\'s records. They can share it with a doctor.'}
        </Text>
      </View>
      {!chosen ? (
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Name of the test</Text>
          <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="For example Malaria test" placeholderTextColor={colors.muted} maxLength={120} />
        </View>
      ) : null}
      {error ? <Text style={s.error} accessibilityLiveRegion="assertive">{error}</Text> : null}
      <Button label="Take a photo of the result" onPress={() => upload('camera')} busy={busy} disabled={!chosen && !title.trim()} />
      <Button label="Choose a PDF or picture" variant="outline" onPress={() => upload('file')} disabled={busy || (!chosen && !title.trim())} />
      {done.length ? (
        <View style={s.card} accessibilityLiveRegion="polite">
          {done.map((d, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Ionicons name="checkmark-circle" size={icon.sm} color={colors.success} />
              <Text style={s.hint}>{d}: uploaded</Text>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
