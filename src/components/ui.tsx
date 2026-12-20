import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, initials, radius, fonts, icon, space } from '@/lib/theme';
import { Tap } from '@/components/Tap';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  busy,
  style,
  accessibilityHint,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'outline' | 'danger';
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
}) {
  const filled = variant === 'primary';
  const tint = variant === 'danger' ? colors.danger : colors.brand;
  const off = !!disabled || !!busy;
  return (
    <Tap
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off, busy: !!busy }}
      disabled={off}
      haptic={filled}
      onPress={onPress}
      style={[
        styles.button,
        filled ? styles.buttonPrimary : [styles.buttonOutline, { borderColor: tint }],
        off && styles.buttonDisabled,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={filled ? colors.onBrand : tint} />
      ) : (
        <Text style={[styles.buttonText, { color: filled ? colors.onBrand : tint }]}>{label}</Text>
      )}
    </Tap>
  );
}

export function Chip({ label, note, selected, onPress }: { label: string; note?: string; selected: boolean; onPress: () => void }) {
  return (
    <Tap
      accessibilityState={{ selected }}
      accessibilityLabel={note ? `${label}, ${note}` : label}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <View style={styles.chipRow}>
        {selected ? <Ionicons name="checkmark" size={icon.sm - 2} color={colors.onBrand} accessibilityElementsHidden importantForAccessibility="no" /> : null}
        <Text style={[styles.chipLabel, selected && styles.chipTextOn]}>{label}</Text>
      </View>
      {note ? <Text style={[styles.chipNote, selected && styles.chipTextOn]}>{note}</Text> : null}
    </Tap>
  );
}

/** A tick box drawn with a vector icon, so it looks the same on every phone. */
export function TickBox({ checked }: { checked: boolean }) {
  return (
    <View style={[styles.tick, checked && styles.tickOn]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {checked ? <Ionicons name="checkmark" size={icon.sm} color={colors.onBrand} /> : null}
    </View>
  );
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={[styles.avatarText, { fontSize: size * 0.32 }]}>{initials(name)}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Centered({ children }: { children: ReactNode }) {
  return <View style={styles.centered}>{children}</View>;
}

/** A soft pulsing block that holds the place of content still loading. Still when Reduce Motion is on. */
export function Skeleton({ style }: { style?: ViewStyle }) {
  const reduce = useReducedMotion();
  const glow = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    glow.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [reduce, glow]);
  const pulse = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * glow.value }));
  return <Animated.View style={[styles.skeleton, style, pulse]} />;
}

/**
 * The screen's shape while it loads (a title and three cards), instead of a lone spinner, so the
 * page doesn't jump when the content arrives.
 */
export function Loading() {
  return (
    <View style={styles.loading} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
      <Skeleton style={{ width: '55%', height: 28, borderRadius: radius.sm }} />
      <Skeleton style={{ width: '35%', height: 14, borderRadius: radius.sm }} />
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.loadingCard}>
          <Skeleton style={{ width: 44, height: 44, borderRadius: 22 }} />
          <View style={{ flex: 1, gap: space.sm }}>
            <Skeleton style={{ width: '70%', height: 14, borderRadius: 7 }} />
            <Skeleton style={{ width: '45%', height: 12, borderRadius: 6 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * A full-screen note, usually an error. It always offers a way forward: the action you pass,
 * or Go back.
 */
export function Message({
  text,
  title,
  iconName = 'alert-circle-outline',
  actionLabel,
  onAction,
}: {
  text: string;
  title?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const canGoBack = router.canGoBack();
  return (
    <Centered>
      <View style={styles.messageIcon}>
        <Ionicons name={iconName} size={icon.lg + 4} color={colors.brand} accessibilityElementsHidden importantForAccessibility="no" />
      </View>
      {title ? <Text style={styles.messageTitle} accessibilityRole="header">{title}</Text> : null}
      <Text style={styles.message} accessibilityLiveRegion="polite">{text}</Text>
      {onAction ? (
        <Button label={actionLabel ?? 'Try again'} onPress={onAction} style={styles.messageButton} />
      ) : canGoBack ? (
        <Button label="Go back" variant="outline" onPress={() => router.back()} style={styles.messageButton} />
      ) : null}
    </Centered>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
  buttonPrimary: { backgroundColor: colors.brand },
  buttonOutline: { backgroundColor: colors.card, borderWidth: 1.5 },
  buttonDisabled: { opacity: 0.45 },
  buttonText: { fontSize: 16, fontFamily: fonts.semibold, textAlign: 'center' },
  chip: {
    minHeight: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.field,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  chipOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipLabel: { fontSize: 14, fontFamily: fonts.semibold, color: colors.ink },
  chipNote: { fontSize: 12, color: colors.muted, fontFamily: fonts.body },
  chipTextOn: { color: colors.onBrand },
  tick: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.field,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  avatar: { backgroundColor: colors.brandTint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.brand, fontFamily: fonts.bold },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md, backgroundColor: colors.ground },
  skeleton: { backgroundColor: colors.sunken },
  loading: { flex: 1, backgroundColor: colors.ground, padding: space.lg, paddingTop: 72, gap: space.md },
  loadingCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, flexDirection: 'row', alignItems: 'center', gap: space.md },
  messageIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brandTint, alignItems: 'center', justifyContent: 'center' },
  messageTitle: { fontSize: 22, fontFamily: fonts.display, color: colors.ink, textAlign: 'center' },
  message: { fontSize: 16, color: colors.muted, textAlign: 'center', lineHeight: 24, fontFamily: fonts.body, maxWidth: 420 },
  messageButton: { alignSelf: 'stretch', marginTop: space.sm, maxWidth: 420, width: '100%' },
});
