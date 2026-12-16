import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Tap } from '@/components/Tap';
import type { ChatMessage } from '@/calls/useCallChat';
import { colors, radius, fonts } from '@/lib/theme';

/** In-call chat sheet: for spelling a medicine name, sharing a number, or when the sound breaks up. */
export function ChatPanel({
  messages,
  myId,
  otherName,
  error,
  onSend,
  onClose,
}: {
  messages: ChatMessage[];
  myId?: string;
  otherName: string;
  error: string | null;
  onSend: (text: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const list = useRef<FlatList<ChatMessage>>(null);

  async function send() {
    const t = text;
    if (!t.trim()) return;
    setText('');
    const ok = await onSend(t);
    if (!ok) setText(t);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.sheet}>
      <View style={styles.head}>
        <Text style={styles.title}>Chat with {otherName}</Text>
        <Tap accessibilityRole="button" accessibilityLabel="Close chat" onPress={onClose} hitSlop={12}>
          <Ionicons name="close" size={26} color={colors.ink} />
        </Tap>
      </View>
      <Text style={styles.note}>Saved with this visit. Only you and {otherName} can see it.</Text>
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 12, gap: 8 }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={<Text style={styles.empty}>No messages yet.</Text>}
        renderItem={({ item }) => {
          const mine = item.sender_id === myId;
          return (
            <View style={[styles.bubble, mine ? styles.mine : styles.theirs, item.pending && { opacity: 0.6 }]}>
              <Text selectable style={[styles.body, mine && { color: colors.onBrand }]}>{item.body}</Text>
              <Text style={[styles.time, mine && { color: colors.brandTint }]}>
                {item.pending ? 'Sending…' : new Date(item.created_at).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}
              </Text>
            </View>
          );
        }}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Type a message"
          placeholderTextColor={colors.muted}
          style={styles.input}
          multiline
          maxLength={1000}
          accessibilityLabel="Message"
        />
        <Tap accessibilityRole="button" accessibilityLabel="Send" onPress={send} style={styles.send} disabled={!text.trim()}>
          <Ionicons name="send" size={20} color={colors.onBrand} />
        </Tap>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%', backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14 },
  title: { fontSize: 18, fontFamily: fonts.bold, color: colors.ink },
  note: { fontSize: 12, color: colors.muted, paddingHorizontal: 16, paddingTop: 2, fontFamily: fonts.body },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 24 },
  bubble: { maxWidth: '82%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.brand },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.ground },
  body: { fontSize: 16, color: colors.ink, lineHeight: 22, fontFamily: fonts.body },
  time: { fontSize: 11, color: colors.muted, marginTop: 2, alignSelf: 'flex-end', fontFamily: fonts.body },
  error: { color: colors.danger, fontSize: 13, paddingHorizontal: 16, fontFamily: fonts.body },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: colors.line },
  input: { flex: 1, minHeight: 44, maxHeight: 110, borderWidth: 1.5, borderColor: colors.field, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.ink, fontFamily: fonts.body },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' },
});
