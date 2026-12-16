import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { Tap } from '@/components/Tap';
import { colors, fonts } from '@/lib/theme';

type Props = {
  video: boolean;
  micOn: boolean;
  cameraOn: boolean;
  speakerOn: boolean;
  sharing: boolean;
  canShare: boolean;
  unread: number;
  onMic: () => void;
  onCamera: () => void;
  onFlip: () => void;
  onSpeaker: () => void;
  onShare: () => void;
  onChat: () => void;
  onLeave: () => void;
};

/** The in-call buttons. Each one shows its state in its icon, label and colour, not colour alone. */
export function CallControls(p: Props) {
  return (
    <View style={styles.bar}>
      <View style={styles.row}>
        <Control icon={p.micOn ? 'mic' : 'mic-off'} label={p.micOn ? 'Mute' : 'Unmute'} active={!p.micOn} onPress={p.onMic} />
        {p.video ? (
          <Control
            icon={p.cameraOn ? 'videocam' : 'videocam-off'}
            label={p.cameraOn ? 'Camera' : 'Camera off'}
            active={!p.cameraOn}
            disabled={p.sharing}
            onPress={p.onCamera}
          />
        ) : null}
        {p.video ? <Control icon="camera-reverse" label="Flip" disabled={!p.cameraOn || p.sharing} onPress={p.onFlip} /> : null}
        <Control icon={p.speakerOn ? 'volume-high' : 'volume-low'} label="Speaker" active={p.speakerOn} onPress={p.onSpeaker} />
        {p.canShare ? (
          <Control icon={p.sharing ? 'stop-circle' : 'phone-portrait'} label={p.sharing ? 'Stop share' : 'Share'} active={p.sharing} onPress={p.onShare} />
        ) : null}
        <Control icon="chatbubble-ellipses" label="Chat" badge={p.unread} onPress={p.onChat} />
      </View>
      <Tap accessibilityRole="button" accessibilityLabel="Leave call" onPress={p.onLeave} style={styles.leave}>
        <Ionicons name="call" size={24} color={colors.onBrand} style={{ transform: [{ rotate: '135deg' }] }} />
        <Text style={styles.leaveText}>Leave</Text>
      </Tap>
    </View>
  );
}

function Control({
  icon,
  label,
  active,
  disabled,
  badge,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active?: boolean;
  disabled?: boolean;
  badge?: number;
  onPress: () => void;
}) {
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge} new` : label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.control, disabled && { opacity: 0.4 }]}
    >
      <View style={[styles.circle, active && styles.circleActive]}>
        <Ionicons name={icon} size={22} color={active ? colors.ink : colors.onBrand} />
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.label}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 14, alignItems: 'center', paddingBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 6 },
  control: { alignItems: 'center', gap: 5, width: 60 },
  circle: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  circleActive: { backgroundColor: colors.onBrand },
  label: { color: colors.onBrand, fontSize: 11, textAlign: 'center', fontFamily: fonts.body },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.amber, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: colors.ink, fontSize: 11, fontFamily: fonts.bold },
  leave: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.danger, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 30 },
  leaveText: { color: colors.onBrand, fontSize: 16, fontFamily: fonts.bold },
});
