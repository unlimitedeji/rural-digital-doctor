import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Loading } from '@/components/ui';
import { AuthProvider, needsCode, useAuth } from '@/lib/auth';
import { LockProvider, useLock } from '@/lib/lock';
import { ProfileProvider, useProfile } from '@/lib/profile';
import { registerThisPhone, rememberTapped, signOut, takeTapped } from '@/lib/push';
import { colors, fonts } from '@/lib/theme';

function Gate() {
  const { session, loading, aal } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const lock = useLock();
  const segments = useSegments();
  const router = useRouter();
  const mustUnlock = !!session && lock.locked && segments[0] !== 'reset-password';

  // Ask for the fingerprint as soon as the lock screen appears.
  useEffect(() => {
    if (mustUnlock) lock.unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mustUnlock]);

  useEffect(() => {
    if (loading) return;
    const onSignIn = segments[0] === 'sign-in';
    // The password reset link opens the app before there is a session.
    const onReset = segments[0] === 'reset-password';
    if (!session && !onSignIn && !onReset) router.replace('/sign-in');
    if (session && onSignIn) router.replace('/');
    // Accounts with two-step sign-in must enter a code before anything else.
    if (session && needsCode(aal) && segments[0] !== 'two-step') router.replace('/two-step');
  }, [session, loading, aal, segments, router]);

  // Everyone agrees to the privacy notice and fills in basic details once, before using the app.
  useEffect(() => {
    if (!session || profileLoading || !profile) return;
    const here = segments[0];
    const exempt = here === 'onboarding' || here === 'privacy' || here === 'reset-password' || here === 'two-step';
    if (!profile.consent_at && !exempt) router.replace('/onboarding');
  }, [session, profile, profileLoading, segments, router]);

  // Private notifications: link this phone once the person is fully signed in and unlocked.
  const ready = !!session && !needsCode(aal) && !mustUnlock && !!profile?.consent_at;
  const registeredFor = useRef<string | null>(null);
  useEffect(() => {
    const uid = session?.user.id ?? null;
    if (!ready || !uid || registeredFor.current === uid) return;
    registeredFor.current = uid;
    registerThisPhone();
  }, [ready, session?.user.id]);

  // A tapped notification only carries a reference. It opens Updates after sign-in and unlock,
  // never before, so the details are always behind the person's own sign-in.
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (tapped) rememberTapped(tapped.notification.request.content.data?.ref);
  }, [tapped]);
  useEffect(() => {
    if (!ready || segments[0] === 'onboarding') return;
    const ref = takeTapped();
    if (ref) router.push({ pathname: '/updates', params: { ref } });
  }, [ready, tapped, segments, router]);

  if (loading || !lock.ready) return <Loading />;

  if (mustUnlock) {
    return (
      <View style={lockStyles.screen}>
        <Text style={lockStyles.brand}>LanDu</Text>
        <Text style={lockStyles.title}>Locked</Text>
        <Text style={lockStyles.note}>Use your fingerprint to open your health records.</Text>
        <Button label="Unlock" onPress={() => lock.unlock()} style={{ alignSelf: 'stretch' }} />
        <Button label="Sign out" variant="outline" onPress={() => signOut()} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.ground },
        headerShadowVisible: false,
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 },
        contentStyle: { backgroundColor: colors.ground },
        // Pages slide in over the last one, and on iPhone you can swipe back from anywhere on the screen.
        animation: 'slide_from_right',
        fullScreenGestureEnabled: true,
        gestureEnabled: true,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      <Stack.Screen name="privacy" options={{ title: 'Privacy notice' }} />
      <Stack.Screen name="two-step" options={{ title: 'Two-step sign-in' }} />
      <Stack.Screen name="invites" options={{ title: 'Invited doctors' }} />
      <Stack.Screen name="updates" options={{ title: 'Updates' }} />
      <Stack.Screen name="call/[id]" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="delete-account" options={{ title: 'Delete my account' }} />
      <Stack.Screen name="join" options={{ title: 'Join as a provider' }} />
      <Stack.Screen name="vitals" options={{ title: 'Vitals' }} />
      <Stack.Screen name="health-record" options={{ title: 'Health record' }} />
      <Stack.Screen name="verify" options={{ title: 'Verify your identity' }} />
      <Stack.Screen name="profile-edit" options={{ title: 'My details' }} />
      <Stack.Screen name="doctors/index" options={{ title: 'Find a doctor' }} />
      <Stack.Screen name="doctors/[id]" options={{ title: 'Book a visit' }} />
      <Stack.Screen name="pay/[appointmentId]" options={{ title: 'Pay for your visit' }} />
      <Stack.Screen name="visit/[id]" options={{ title: 'Visit summary' }} />
      <Stack.Screen name="doctor/visit/[id]" options={{ title: 'Patient visit' }} />
      <Stack.Screen name="checkin-code" options={{ title: 'Check in at a health hub' }} />
      <Stack.Screen name="now" options={{ title: 'See a doctor now' }} />
      <Stack.Screen name="hubs" options={{ title: 'Health hubs near you' }} />
      <Stack.Screen name="support" options={{ title: 'Help & support' }} />
      <Stack.Screen name="hub/checkin" options={{ title: 'Find patient' }} />
      <Stack.Screen name="hub/register" options={{ title: 'Register patient' }} />
      <Stack.Screen name="hub/vitals" options={{ title: 'Record vital signs' }} />
      <Stack.Screen name="hub/consult" options={{ title: 'Start consultation' }} />
      <Stack.Screen name="hub/results" options={{ title: 'Upload test results' }} />
      <Stack.Screen name="hub/receipts" options={{ title: 'Payment and receipts' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsReady, fontError] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  // If the fonts fail to load the app still opens, in the phone's own font.
  if (!fontsReady && !fontError) return <Loading />;
  return (
    <AuthProvider>
      <ProfileProvider>
        <LockProvider>
          <StatusBar style="dark" />
          <Gate />
        </LockProvider>
      </ProfileProvider>
    </AuthProvider>
  );
}

const lockStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  brand: { fontSize: 14, fontFamily: fonts.bold, color: colors.brand },
  title: { fontSize: 28, fontFamily: fonts.display, color: colors.ink },
  note: { fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22, marginBottom: 12, fontFamily: fonts.body },
});
