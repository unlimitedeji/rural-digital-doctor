import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { motion } from '@/lib/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type TapProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** 'scale' for cards and buttons, 'dim' for rows and small links, 'none' when the child animates itself. */
  feedback?: 'scale' | 'dim' | 'none';
  /** A light tap on the phone's motor, for confirming actions. Use sparingly. */
  haptic?: boolean;
};

/**
 * Every tappable thing in LanDu goes through this, so a press always answers within 100 ms:
 * the item dims and shrinks slightly (a transform, so nothing around it moves) and springs back
 * when let go. With Reduce Motion on, it only dims.
 */
export function Tap({ style, feedback = 'scale', haptic, onPressIn, onPressOut, onPress, accessibilityRole, disabled, ...rest }: TapProps) {
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);

  const animated = useAnimatedStyle(() => {
    if (feedback === 'none') return {};
    const p = pressed.value;
    const opacity = 1 - (1 - motion.pressedOpacity) * p;
    if (feedback === 'dim' || reduce) return { opacity };
    return { opacity, transform: [{ scale: 1 - (1 - motion.pressedScale) * p }] };
  });

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole ?? 'button'}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => {
        pressed.value = withTiming(1, { duration: motion.pressIn });
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        pressed.value = withTiming(0, { duration: motion.pressOut });
        onPressOut?.(e);
      }}
      onPress={(e: GestureResponderEvent) => {
        if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress?.(e);
      }}
      style={[style, animated]}
      {...rest}
    />
  );
}
