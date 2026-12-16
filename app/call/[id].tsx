import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tap } from '@/components/Tap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openAppSettings } from '@/calls/permissions';
import { useCall } from '@/calls/useCall';
import { useCallChat } from '@/calls/useCallChat';
import { CallControls } from '@/components/call/CallControls';
import { CallNotice } from '@/components/call/CallNotice';
import { ChatPanel } from '@/components/call/ChatPanel';
import { VideoTile } from '@/components/call/VideoTile';
import { Button, Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors, fonts } from '@/lib/theme';

/**
 * A private call for one paid visit: a lobby to check camera and microphone, then the call itself.
 * Logic lives in useCall (state) and CallEngine (Agora); this screen only lays things out.
 */
export default function CallScreen() {
  useKeepAwake();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const call = useCall(String(id));
  const [chatOpen, setChatOpen] = useState(false);
  const chat = useCallChat(String(id), session?.user.id, chatOpen);
  const { visit, phase, actions } = call;
  const video = visit?.mode === 'video';

  function exit() {
    actions.leave();
    if (visit?.role === 'doctor') router.replace({ pathname: '/doctor/visit/[id]', params: { id: String(id) } });
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (phase === 'error') {
    return (
      <Dark>
        <CallNotice icon="call-outline" title="Can't join the call" body={call.message ?? 'Please try again.'} primary={{ label: 'Back', onPress: exit }} />
      </Dark>
    );
  }

  if (phase === 'loading' || !visit) return <Loading />;

  if (phase === 'blocked' && call.blocked) {
    const what = call.blocked.mic && call.blocked.camera ? 'microphone and camera' : call.blocked.mic ? 'microphone' : 'camera';
    return (
      <Dark>
        <CallNotice
          icon={call.blocked.mic ? 'mic-off' : 'videocam-off'}
          title={`LanDu needs your ${what}`}
          body={
            call.blocked.forever
              ? `Your phone is set to block LanDu's ${what}. Open Settings → Permissions, allow it, then come back and tap Try again.`
              : `Without the ${what}, ${visit.otherName} can't ${call.blocked.mic ? 'hear' : 'see'} you. Tap Try again and choose Allow.`
          }
          primary={call.blocked.forever ? { label: 'Open Settings', onPress: openAppSettings } : { label: 'Try again', onPress: actions.prepare }}
          secondary={call.blocked.forever ? { label: 'Try again', onPress: actions.prepare } : { label: 'Back', onPress: exit }}
        />
      </Dark>
    );
  }

  if (phase === 'lost') {
    return (
      <Dark>
        <CallNotice
          icon="cloud-offline"
          title="The call dropped"
          body={call.message ?? 'Check your network, then rejoin.'}
          primary={{ label: 'Rejoin', onPress: actions.rejoin }}
          secondary={{ label: 'Leave', onPress: exit }}
        />
      </Dark>
    );
  }

  // Lobby: check yourself before joining.
  if (phase === 'lobby' || phase === 'joining') {
    return (
      <Dark>
        <View style={styles.lobby}>
          <Text style={styles.lobbyTitle}>
            {video ? 'Video visit' : 'Audio visit'} with {visit.otherName}
          </Text>
          <Text style={styles.lobbyMeta}>Joining as {visit.myName} · private · not recorded</Text>
          <VideoTile
            uid={0}
            showVideo={video && call.cameraOn}
            name={visit.myName}
            caption={video ? 'Camera is off' : 'Audio only'}
            style={styles.preview}
          />
          <View style={styles.lobbyToggles}>
            <Toggle on={call.micOn} icon={call.micOn ? 'mic' : 'mic-off'} label={call.micOn ? 'Mic on' : 'Mic off'} onPress={actions.toggleMic} />
            {video ? (
              <Toggle
                on={call.cameraOn}
                icon={call.cameraOn ? 'videocam' : 'videocam-off'}
                label={call.cameraOn ? 'Camera on' : 'Camera off'}
                onPress={actions.toggleCamera}
              />
            ) : null}
          </View>
          <Button
            label={phase === 'joining' ? 'Joining…' : 'Join now'}
            busy={phase === 'joining'}
            onPress={actions.join}
            style={{ alignSelf: 'stretch' }}
          />
          <Tap accessibilityRole="button" onPress={exit} style={{ padding: 10 }}>
            <Text style={styles.cancel}>Not now</Text>
          </Tap>
        </View>
      </Dark>
    );
  }

  const mins = String(Math.floor(call.seconds / 60)).padStart(2, '0');
  const secs = String(call.seconds % 60).padStart(2, '0');
  const status =
    phase === 'reconnecting'
      ? 'Reconnecting…'
      : phase === 'waiting'
        ? (call.otherLeftNote ?? `Waiting for ${visit.otherName} to join`)
        : `${mins}:${secs}`;

  return (
    <View style={styles.dark}>
      <VideoTile
        uid={call.otherUid}
        showVideo={video && call.otherHere && !call.otherCameraOff}
        name={visit.otherName}
        caption={call.otherHere && call.otherCameraOff ? 'Camera is off' : status}
        style={StyleSheet.absoluteFill}
      />
      {video && (call.cameraOn || call.sharing) ? (
        <VideoTile uid={0} showVideo={call.cameraOn && !call.sharing} name={visit.myName} small style={styles.self} />
      ) : null}

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <View style={styles.pill}>
            <Ionicons name="lock-closed" size={12} color={colors.onBrand} />
            <Text style={styles.pillText}>Private · not recorded</Text>
          </View>
          {phase === 'connected' ? (
            <View style={styles.pill}>
              <Text style={styles.pillText}>{status}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ gap: 8, alignItems: 'center' }}>
          {phase === 'reconnecting' ? <Banner tone="warn" text="Reconnecting… stay on this screen." /> : null}
          {call.weak && phase !== 'reconnecting' ? <Banner tone="warn" text="Weak connection. Video may pause; sound keeps going." /> : null}
          {call.sharing ? <Banner tone="info" text={`You are sharing your screen with ${visit.otherName}.`} /> : null}
          {!call.micOn ? <Banner tone="info" text="You are muted." /> : null}
          {call.message && phase !== 'waiting' ? <Banner tone="warn" text={call.message} /> : null}
        </View>
        <CallControls
          video={video}
          micOn={call.micOn}
          cameraOn={call.cameraOn}
          speakerOn={call.speakerOn}
          sharing={call.sharing}
          canShare={call.canShare}
          unread={chat.unread}
          onMic={actions.toggleMic}
          onCamera={actions.toggleCamera}
          onFlip={actions.switchCamera}
          onSpeaker={actions.toggleSpeaker}
          onShare={actions.toggleShare}
          onChat={() => setChatOpen(true)}
          onLeave={exit}
        />
      </SafeAreaView>

      {chatOpen ? (
        <ChatPanel
          messages={chat.messages}
          myId={session?.user.id}
          otherName={visit.otherName}
          error={chat.error}
          onSend={chat.send}
          onClose={() => setChatOpen(false)}
        />
      ) : null}
    </View>
  );
}

function Dark({ children }: { children: ReactNode }) {
  return <SafeAreaView style={styles.dark}>{children}</SafeAreaView>;
}

function Toggle({ on, icon, label, onPress }: { on: boolean; icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Tap
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.toggle, !on && styles.toggleOff]}
    >
      <Ionicons name={icon} size={20} color={on ? colors.onBrand : colors.ink} />
      <Text style={[styles.toggleText, !on && { color: colors.ink }]}>{label}</Text>
    </Tap>
  );
}

function Banner({ tone, text }: { tone: 'warn' | 'info'; text: string }) {
  return (
    <View style={[styles.banner, tone === 'warn' ? { backgroundColor: colors.amberTint } : { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
      <Text style={[styles.bannerText, { color: tone === 'warn' ? colors.amberText : colors.onBrand }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dark: { flex: 1, backgroundColor: colors.night },
  lobby: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  lobbyTitle: { color: colors.onBrand, fontSize: 22, fontFamily: fonts.display, textAlign: 'center' },
  lobbyMeta: { color: colors.onNightSoft, fontSize: 14, textAlign: 'center', fontFamily: fonts.body },
  preview: { width: '100%', aspectRatio: 3 / 4, maxHeight: 380, borderRadius: 20 },
  lobbyToggles: { flexDirection: 'row', gap: 10 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
  },
  toggleOff: { backgroundColor: colors.onBrand },
  toggleText: { color: colors.onBrand, fontSize: 14, fontFamily: fonts.semibold },
  cancel: { color: colors.onNightSoft, fontSize: 15, fontFamily: fonts.body },
  self: { position: 'absolute', top: 100, right: 16, width: 104, height: 150, borderRadius: 14 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  pillText: { color: colors.onBrand, fontSize: 13, fontFamily: fonts.semibold },
  banner: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, marginHorizontal: 20 },
  bannerText: { fontSize: 14, fontFamily: fonts.semibold, textAlign: 'center' },
});
