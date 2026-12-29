import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, space } from '@/lib/theme';

/**
 * The one text box used across LanDu: visible label above, 52pt tall, a border with 3:1 contrast,
 * an optional hint, and an error that screen readers announce.
 */
export function TextField({
  label,
  hint,
  error,
  multiline,
  style,
  ...rest
}: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        style={[styles.input, multiline && styles.multi, error ? styles.inputError : null, style]}
        {...rest}
      />
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  label: { fontSize: 14, fontFamily: fonts.semibold, color: colors.ink },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.field,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.card,
    fontFamily: fonts.body,
  },
  multi: { minHeight: 104, textAlignVertical: 'top' },
  inputError: { borderColor: colors.danger },
  hint: { fontSize: 13, color: colors.muted, fontFamily: fonts.body, lineHeight: 18 },
  error: { fontSize: 13, color: colors.danger, fontFamily: fonts.semibold },
});
