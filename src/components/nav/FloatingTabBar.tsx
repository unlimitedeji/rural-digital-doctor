import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts, motion, radius } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Icon per tab route. Outline when idle, solid when selected. */
const ICONS: Record<string, string> = {
  index: 'home',
  visits: 'calendar',
  care: 'heart',
  review: 'shield-checkmark',
  queue: 'people',
  schedule: 'time',
  orders: 'receipt',
  profile: 'person',
};

/**
 * LanDu's tab bar: a pill floating above the bottom edge, with a soft highlight that springs
 * to the selected tab and icons that fill in with a small bounce. Only the tabs for the person's
 * role are shown. Motion is skipped when the phone asks for reduced motion.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const reduce = useReducedMotion();
  const visible = state.routes
    .map((route, index) => ({ route, index, options: descriptors[route.key]?.options as { title?: string; hidden?: boolean } }))
    .filter(({ options }) => !options?.hidden && !!options?.title);
  const activePos = Math.max(0, visible.findIndex((v) => v.index === state.index));

  const [width, setWidth] = useState(0);
  const slot = visible.length ? width / visible.length : 0;
  const x = useSharedValue(0);

  useEffect(() => {
    const target = activePos * slot;
    x.value = reduce ? target : withSpring(target, motion.spring);
  }, [activePos, slot, reduce, x]);

  const highlight = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: slot }));

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.pill} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width - PAD * 2)} accessibilityRole="tablist">
        {slot > 0 ? <Animated.View style={[styles.highlight, highlight]} /> : null}
        {visible.map(({ route, index, options }) => {
          const focused = index === state.index;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              Haptics.selectionAsync().catch(() => undefined);
              navigateToTab(route.key);
            }
          };
          const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });
          return (
            <TabButton
              key={route.key}
              label={options.title ?? route.name}
              icon={ICONS[route.name] ?? 'ellipse'}
              focused={focused}
              reduce={reduce}
              onPress={onPress}
              onLongPress={onLongPress}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabButton({
  label,
  icon,
  focused,
  reduce,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: string;
  focused: boolean;
  reduce: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const scale = useSharedValue(1);
  const lift = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    if (reduce) {
      lift.value = focused ? 1 : 0;
      return;
    }
    // Selected: a quick pop, then settle. Under 300 ms in total.
    if (focused) scale.value = withSequence(withTiming(1.18, { duration: 110 }), withSpring(1, motion.spring));
    lift.value = withTiming(focused ? 1 : 0, { duration: focused ? motion.tap : 140 });
  }, [focused, reduce, scale, lift]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { translateY: -2 * lift.value }] }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: 0.72 + 0.28 * lift.value }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tab}
      hitSlop={4}
    >
      <Animated.View style={iconStyle}>
        <Ionicons name={(focused ? icon : `${icon}-outline`) as IconName} size={23} color={focused ? colors.brandDark : colors.ink} />
      </Animated.View>
      <Animated.Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.label, focused && styles.labelOn, labelStyle]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

const PAD = 6;

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.ground, paddingHorizontal: 16, paddingTop: 6 },
  pill: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    padding: PAD,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    shadowColor: '#0F2A2E',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  highlight: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, gap: 2, minHeight: 56 },
  label: { fontSize: 12, fontFamily: fonts.semibold, color: colors.ink },
  labelOn: { fontFamily: fonts.extrabold, color: colors.brandDark },
});

