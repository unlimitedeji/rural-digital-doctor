import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { RtcSurfaceView } from 'react-native-agora';
import { colors, fonts } from '@/lib/theme';

/**
 * One person's video, or their initials when there is no picture (audio visit, camera off, not here yet).
 * uid 0 = this phone.
 */
export function VideoTile({
  uid,
  showVideo,
  name,
  caption,
  small,
  style,
}: {
  uid: number;
  showVideo: boolean;
  name: string;
  caption?: string | null;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.tile, style]}>
      {showVideo ? (
        <RtcSurfaceView style={StyleSheet.absoluteFill} canvas={{ uid }} zOrderMediaOverlay={small} />
      ) : (
        <View style={styles.placeholder}>
          <View style={[styles.avatar, small && styles.avatarSmall]}>
            {name ? (
              <Text style={[styles.initials, small && { fontSize: 16, fontFamily: fonts.body }]}>{initialsOf(name)}</Text>
            ) : (
              <Ionicons name="person" size={small ? 20 : 44} color={colors.onBrand} />
            )}
          </View>
          {!small ? <Text style={styles.name}>{name}</Text> : null}
          {!small && caption ? <Text style={styles.caption}>{caption}</Text> : null}
        </View>
      )}
      {small ? (
        <View style={styles.label}>
          <Text style={styles.labelText}>You</Text>
        </View>
      ) : null}
    </View>
  );
}

function initialsOf(name: string) {
  return name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

const styles = StyleSheet.create({
  tile: { backgroundColor: colors.night, overflow: 'hidden' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 10 },
  avatar: { width: 112, height: 112, borderRadius: 56, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
  avatarSmall: { width: 48, height: 48, borderRadius: 24 },
  initials: { color: colors.onBrand, fontSize: 38, fontFamily: fonts.display },
  name: { color: colors.onBrand, fontSize: 22, fontFamily: fonts.display, textAlign: 'center' },
  caption: { color: colors.onNightSoft, fontSize: 16, textAlign: 'center', lineHeight: 22, fontFamily: fonts.body },
  label: { position: 'absolute', left: 6, bottom: 6, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  labelText: { color: colors.onBrand, fontSize: 11, fontFamily: fonts.semibold },
});
