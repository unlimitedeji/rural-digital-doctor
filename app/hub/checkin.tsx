import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Chip } from '@/components/ui';
import { hubStyles as s, NeedsTwoStep } from '@/lib/hub';
import { useAuth } from '@/lib/auth';
import { safeMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

/**
 * Find patient. There is no search by name or phone on purpose: the patient proves they're here,
 * with a 6-digit code from their own app, or their LanDu card and PIN. Then only they are shown.
 */
export default function HubCheckIn() {
  const { aal } = useAuth();
  const [method, setMethod] = useState<'app_code' | 'card_pin'>('app_code');
  const [code, setCode] = useState('');
  const [card, setCard] = useState('LD-');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (aal.current !== 'aal2') return <NeedsTwoStep />;

  const ready = method === 'app_code' ? /^\d{6}$/.test(code) : /^LD-[A-Z2-9]{6}$/.test(card) && /^\d{4}$/.test(pin);

  async function checkIn() {
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('kiosk_checkin', {
      p_method: method,
      p_code: method === 'app_code' ? code : pin,
      p_card: method === 'card_pin' ? card : undefined,
    });
    setBusy(false);
    setPin('');
    if (err) return setError(safeMessage(err, 'Could not check in. Check the network and try again.'));
    const res = data as { error?: string } | null;
    if (res?.error) return setError(res.error);
    setCode('');
    router.back();
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.row}>
          <Chip label="Code from their app" selected={method === 'app_code'} onPress={() => { setMethod('app_code'); setError(null); }} />
          <Chip label="LanDu card and PIN" selected={method === 'card_pin'} onPress={() => { setMethod('card_pin'); setError(null); }} />
        </View>

        {method === 'app_code' ? (
          <View style={{ gap: 8 }}>
            <Text style={s.label}>6-digit code</Text>
            <TextInput
              style={[s.input, s.bigInput]}
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="000000"
              placeholderTextColor={colors.muted}
              accessibilityLabel="6-digit check-in code"
              autoFocus
            />
            <Text style={s.hint}>The patient opens Profile › Check in at a health hub in their LanDu app. The code works once, for 10 minutes.</Text>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>LanDu card number</Text>
              <TextInput
                style={[s.input, s.bigInput, { letterSpacing: 3 }]}
                value={card}
                onChangeText={(t) => {
                  const clean = t.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^LD/, '').slice(0, 6);
                  setCard(`LD-${clean}`);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                accessibilityLabel="LanDu card number"
              />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>PIN (the patient types it)</Text>
              <TextInput
                style={[s.input, s.bigInput]}
                value={pin}
                onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 4))}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={4}
                accessibilityLabel="4-digit PIN"
              />
              <Text style={s.hint}>Turn the tablet to the patient so they type their own PIN. After 5 wrong PINs the card locks for 30 minutes.</Text>
            </View>
          </View>
        )}

        {error ? <Text style={s.error} accessibilityLiveRegion="assertive">{error}</Text> : null}
        <Button label="Check in" onPress={checkIn} disabled={!ready} busy={busy} />
        <Button label="Register a new patient instead" variant="outline" onPress={() => router.replace('/hub/register')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
