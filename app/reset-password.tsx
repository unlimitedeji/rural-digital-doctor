import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors, radius, fonts } from '@/lib/theme';

// The password reset email opens the app here. The link carries a one-time code (PKCE) that only works
// on the phone that asked for the reset, so a link sent by someone else cannot sign this phone in.
export default function ResetPassword() {
  // The code can arrive as a route parameter (expo-router reads the link) or only in the raw link.
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const url = Linking.useURL();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (ready || tried) return;
    let alive = true;
    (async () => {
      const raw = url ?? (await Linking.getInitialURL());
      const fromLink = readLink(raw);
      const code = (typeof params.code === 'string' && params.code) || fromLink.code;
      const linkError = (typeof params.error_description === 'string' && params.error_description) || fromLink.error;
      if (!code) {
        // Give the link a moment to arrive before saying it is broken.
        if (!raw && !linkError) return;
        if (!alive) return;
        setTried(true);
        setNotice({
          text: linkError ? 'This reset link has expired. Ask for a new one.' : 'This reset link is not valid. Ask for a new one.',
          error: true,
        });
        return;
      }
      setTried(true);
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!alive) return;
      if (error) {
        setNotice({
          text: 'This link has expired, or was opened on a different phone. Ask for a new one on this phone.',
          error: true,
        });
      } else setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [url, params.code, params.error_description, ready, tried]);

  // If nothing has arrived after a few seconds, say so instead of showing a blank screen.
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => {
      setNotice((n) => n ?? { text: 'Open the newest reset email on this phone and tap its link again.', error: true });
    }, 6000);
    return () => clearTimeout(t);
  }, [ready]);

  async function save() {
    if (password.length < 8) {
      setNotice({ text: 'The password needs at least 8 characters.', error: true });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setNotice({ text: 'Could not save the new password. Please try again.', error: true });
    else router.replace('/');
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.brand}>LanDu</Text>
      <Text style={styles.title}>Choose a new password</Text>
      {ready ? (
        <View style={styles.form}>
          <Text style={styles.label}>New password</Text>
          <PasswordInput value={password} onChangeText={setPassword} label="New password" />
          <Button label="Save password" onPress={save} busy={busy} />
        </View>
      ) : null}
      {notice ? <Text style={[styles.notice, { color: notice.error ? colors.danger : colors.brandDark }]}>{notice.text}</Text> : null}
      {!ready ? <Button label="Back to sign in" variant="outline" onPress={() => router.replace('/sign-in')} /> : null}
    </SafeAreaView>
  );
}

/** Reads the one-time code (in the query) or an error (in the query or after '#') from a link. */
function readLink(raw: string | null): { code: string | null; error: string | null } {
  if (!raw) return { code: null, error: null };
  try {
    const u = new URL(raw);
    const hash = new URLSearchParams(u.hash.replace(/^#/, ''));
    return {
      code: u.searchParams.get('code'),
      error: u.searchParams.get('error_description') ?? hash.get('error_description'),
    };
  } catch {
    return { code: null, error: null };
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground, padding: 24, paddingTop: 48, gap: 12 },
  brand: { fontSize: 14, fontFamily: fonts.bold, color: colors.brand },
  title: { fontSize: 28, fontFamily: fonts.display, color: colors.ink },
  form: { gap: 10, marginTop: 12 },
  label: { fontSize: 14, fontFamily: fonts.semibold, color: colors.ink },
  input: {
    height: 52,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.field,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.ink, fontFamily: fonts.body },
  notice: { fontSize: 14, lineHeight: 20, fontFamily: fonts.body },
});
