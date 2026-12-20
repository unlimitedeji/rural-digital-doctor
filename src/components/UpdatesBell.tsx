import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Tap } from '@/components/Tap';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { colors, fonts, icon } from '@/lib/theme';

/** A bell that opens Updates, with the number of unread ones. Checks again each time the screen shows. */
export function UpdatesBell() {
  const { session } = useAuth();
  const [unread, setUnread] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      let alive = true;
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null)
        .then(({ count }) => {
          if (alive) setUnread(count ?? 0);
        });
      return () => {
        alive = false;
      };
    }, [session]),
  );

  const label = unread > 0 ? `Updates, ${unread} new` : 'Updates';
  return (
    <Tap accessibilityLabel={label} onPress={() => router.push('/updates')} style={styles.bell} hitSlop={6}>
      <Ionicons name={unread > 0 ? 'notifications' : 'notifications-outline'} size={icon.md} color={colors.ink} />
      {unread > 0 ? (
        <View style={styles.badge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
    </Tap>
  );
}

const styles = StyleSheet.create({
  bell: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 5,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.card,
  },
  badgeText: { fontSize: 10, fontFamily: fonts.bold, color: colors.onBrand, fontVariant: ['tabular-nums'] },
});
