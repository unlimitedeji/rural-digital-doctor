import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { colors, fonts } from '@/lib/theme';

const COLLAPSE_AT = 44;

/** Track how far a screen has scrolled; pass `onScroll` to an Animated.ScrollView or Animated.FlatList. */
export function useCollapsingTitle() {
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  return { scrollY, onScroll };
}

/**
 * The slim bar at the top of a tab screen. Empty at rest; as the big title scrolls away, the small
 * title fades in here and a hairline appears, like iOS large titles but in LanDu's serif.
 */
export function CompactBar({ title, scrollY, right }: { title: string; scrollY: SharedValue<number>; right?: ReactNode }) {
  const titleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [COLLAPSE_AT - 16, COLLAPSE_AT + 6], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [COLLAPSE_AT - 16, COLLAPSE_AT + 6], [6, 0], Extrapolation.CLAMP) }],
  }));
  const lineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [COLLAPSE_AT, COLLAPSE_AT + 20], [0, 1], Extrapolation.CLAMP),
  }));
  return (
    <View style={styles.bar}>
      <Animated.Text style={[styles.small, titleStyle]} numberOfLines={1} accessibilityElementsHidden importantForAccessibility="no">
        {title}
      </Animated.Text>
      {right ? <View style={styles.right}>{right}</View> : null}
      <Animated.View style={[styles.line, lineStyle]} />
    </View>
  );
}

/** The big serif title at the top of the scrolling content. It fades and lifts as it collapses into the bar. */
export function LargeTitle({ title, subtitle, scrollY }: { title: string; subtitle?: string; scrollY: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, COLLAPSE_AT], [1, 0], Extrapolation.CLAMP),
    transform: [
      // Pulling down past the top makes the title grow slightly, anchored left.
      { translateX: interpolate(scrollY.value, [-120, 0], [10, 0], Extrapolation.CLAMP) },
      { scale: interpolate(scrollY.value, [-120, 0], [1.08, 1], Extrapolation.CLAMP) },
    ],
  }));
  return (
    <Animated.View style={[styles.large, style]}>
      <Text style={styles.largeText} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 56 },
  small: { fontSize: 17, fontFamily: fonts.display, color: colors.ink },
  right: { position: 'absolute', right: 16, top: 0, bottom: 0, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  large: { paddingBottom: 4 },
  largeText: { fontSize: 34, lineHeight: 40, fontFamily: fonts.display, color: colors.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, lineHeight: 21, fontFamily: fonts.body, color: colors.muted, marginTop: 4 },
});
