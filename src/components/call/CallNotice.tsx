import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui';
import { fonts } from '@/lib/theme';

/** A full-screen message for states that stop the call: blocked permissions, a refused pass, a dropped line. */
export function CallNotice({
  icon,
  title,
  body,
  primary,
  secondary,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  primary?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <View style={styles.icon}>
        <Ionicons name={icon} size={40} color="#FFFFFF" />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {primary ? <Button label={primary.label} onPress={primary.onPress} style={styles.button} /> : null}
      {secondary ? <Button label={secondary.label} variant="outline" onPress={secondary.onPress} style={styles.outlineButton} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  icon: { width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  title: { color: '#FFFFFF', fontSize: 22, fontFamily: fonts.display, textAlign: 'center' },
  body: { color: '#C9D6D4', fontSize: 16, lineHeight: 23, textAlign: 'center', marginBottom: 8, fontFamily: fonts.body },
  button: { alignSelf: 'stretch' },
  outlineButton: { alignSelf: 'stretch', backgroundColor: 'transparent', borderColor: '#FFFFFF' },
});
