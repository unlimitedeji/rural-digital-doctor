import { Tabs } from 'expo-router';
import { Loading } from '@/components/ui';
import { FloatingTabBar } from '@/components/nav/FloatingTabBar';
import { useProfile } from '@/lib/profile';
import { colors } from '@/lib/theme';

/**
 * Tabs per role, drawn by LanDu's floating pill bar. A tab with href null is hidden.
 * Patients (and admins) get Home, Visits, Care, Profile; doctors get Queue and Schedule;
 * pharmacies and labs get Orders; health hub tablets get the Hub dashboard; admins also get Review.
 */
export default function TabsLayout() {
  const { profile, loading } = useProfile();
  if (loading) return <Loading />;

  const role = profile?.role ?? 'patient';
  const show = (roles: string[]) => (roles.includes(role) ? {} : { href: null });
  const patientTabs = ['patient', 'admin'];

  return (
    <Tabs
      // A health hub tablet has one screen of its own and no tab bar.
      tabBar={(props) => (role === 'kiosk' ? null : <FloatingTabBar {...props} />)}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.ground } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', ...show(patientTabs) }} />
      <Tabs.Screen name="visits" options={{ title: 'Visits', ...show(patientTabs) }} />
      <Tabs.Screen name="care" options={{ title: 'Care', ...show(patientTabs) }} />
      <Tabs.Screen name="review" options={{ title: 'Review', ...show(['admin']) }} />
      <Tabs.Screen name="queue" options={{ title: 'Queue', ...show(['doctor']) }} />
      <Tabs.Screen name="schedule" options={{ title: 'Schedule', ...show(['doctor']) }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', ...show(['partner']) }} />
      <Tabs.Screen name="hub" options={{ title: 'Hub', ...show(['kiosk']) }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', ...show(patientTabs) }} />
      {/* Reached from Care and Profile, not shown in the tab bar. */}
      <Tabs.Screen name="records" options={{ href: null }} />
      <Tabs.Screen name="wallet" options={{ href: null }} />
    </Tabs>
  );
}
