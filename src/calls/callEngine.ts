import { Platform } from 'react-native';
import {
  ChannelProfileType,
  ClientRoleType,
  ConnectionChangedReasonType,
  ConnectionStateType,
  createAgoraRtcEngine,
  LocalVideoStreamState,
  QualityType,
  StreamFallbackOptions,
  UserOfflineReasonType,
  VideoContentHint,
  VideoSourceType,
  type IRtcEngine,
  type IRtcEngineEventHandler,
} from 'react-native-agora';
import { AGORA_APP_ID } from '@/lib/agora';
import type { CallPass } from '@/lib/call';

/** What the engine reports to the hook. Agora types stop at this file. */
export type CallEvents = {
  onJoined: () => void;
  onOtherJoined: () => void;
  onOtherLeft: (dropped: boolean) => void;
  onOtherCamera: (off: boolean) => void;
  onConnection: (state: 'connected' | 'reconnecting' | 'failed', why: 'token' | 'network' | 'banned' | 'other') => void;
  onQuality: (weak: boolean) => void;
  onTokenExpiring: () => void;
  onScreenShareStopped: () => void;
};

/**
 * A thin wrapper around one Agora engine for one visit. The hook owns the state; this class only
 * talks to the SDK. Video is tuned for rural networks: 640x360 at 15 fps, a low-quality second
 * stream, and audio-only when the line is poor.
 */
export class CallEngine {
  private engine: IRtcEngine;
  private handler: IRtcEngineEventHandler;
  private otherUid = 0;
  private video: boolean;

  constructor(video: boolean, events: CallEvents) {
    this.video = video;
    this.engine = createAgoraRtcEngine();
    this.engine.initialize({ appId: AGORA_APP_ID, channelProfile: ChannelProfileType.ChannelProfileCommunication });
    this.handler = {
      onJoinChannelSuccess: () => events.onJoined(),
      onUserJoined: (_c, uid) => uid === this.otherUid && events.onOtherJoined(),
      onUserOffline: (_c, uid, reason) =>
        uid === this.otherUid && events.onOtherLeft(reason === UserOfflineReasonType.UserOfflineDropped),
      onUserMuteVideo: (_c, uid, off) => uid === this.otherUid && events.onOtherCamera(off),
      onConnectionStateChanged: (_c, state, reason) => {
        const why =
          reason === ConnectionChangedReasonType.ConnectionChangedInvalidToken ||
          reason === ConnectionChangedReasonType.ConnectionChangedTokenExpired
            ? 'token'
            : reason === ConnectionChangedReasonType.ConnectionChangedBannedByServer
              ? 'banned'
              : reason === ConnectionChangedReasonType.ConnectionChangedInterrupted ||
                  reason === ConnectionChangedReasonType.ConnectionChangedJoinFailed
                ? 'network'
                : 'other';
        if (state === ConnectionStateType.ConnectionStateConnected) events.onConnection('connected', why);
        if (state === ConnectionStateType.ConnectionStateReconnecting) events.onConnection('reconnecting', why);
        if (state === ConnectionStateType.ConnectionStateFailed) events.onConnection('failed', why);
      },
      onNetworkQuality: (_c, uid, tx, rx) => uid === 0 && events.onQuality(Math.max(tx, rx) >= QualityType.QualityBad),
      onTokenPrivilegeWillExpire: () => events.onTokenExpiring(),
      onLocalVideoStateChanged: (source, state) => {
        // Android can end screen sharing from its own notification.
        if (source === VideoSourceType.VideoSourceScreen && state === LocalVideoStreamState.LocalVideoStreamStateStopped) {
          events.onScreenShareStopped();
        }
      },
    };
    this.engine.registerEventHandler(this.handler);
    if (video) {
      this.engine.enableVideo();
      this.engine.setVideoEncoderConfiguration({ dimensions: { width: 640, height: 360 }, frameRate: 15, bitrate: 0 });
      this.engine.enableDualStreamMode(true);
      this.engine.setRemoteSubscribeFallbackOption(StreamFallbackOptions.StreamFallbackOptionAudioOnly);
    } else {
      this.engine.disableVideo();
    }
    this.engine.setDefaultAudioRouteToSpeakerphone(video);
  }

  /** Shows the camera before joining, so people can check how they look. */
  startPreview() {
    if (this.video) this.engine.startPreview();
  }

  join(pass: CallPass, opts: { micOn: boolean; cameraOn: boolean }) {
    this.otherUid = pass.otherUid;
    this.engine.joinChannel(pass.token, pass.channel, pass.uid, {
      clientRoleType: ClientRoleType.ClientRoleBroadcaster,
      publishMicrophoneTrack: opts.micOn,
      publishCameraTrack: this.video && opts.cameraOn,
      autoSubscribeAudio: true,
      autoSubscribeVideo: this.video,
    });
  }

  renewToken(token: string) {
    this.engine.renewToken(token);
  }

  setMic(on: boolean) {
    this.engine.muteLocalAudioStream(!on);
  }

  setCamera(on: boolean) {
    this.engine.enableLocalVideo(on);
    this.engine.muteLocalVideoStream(!on);
  }

  switchCamera() {
    this.engine.switchCamera();
  }

  setSpeaker(on: boolean) {
    this.engine.setEnableSpeakerphone(on);
  }

  /** Screen sharing replaces the camera in the call. Android only; the system asks the user first. */
  startScreenShare(): boolean {
    if (Platform.OS !== 'android' || !this.video) return false;
    const ok = this.engine.startScreenCapture({
      captureVideo: true,
      captureAudio: false,
      videoParams: { dimensions: { width: 720, height: 1280 }, frameRate: 10, bitrate: 0, contentHint: VideoContentHint.ContentHintDetails },
    });
    if (ok !== 0) return false;
    this.engine.updateChannelMediaOptions({ publishCameraTrack: false, publishScreenCaptureVideo: true });
    return true;
  }

  stopScreenShare(cameraOn: boolean) {
    this.engine.stopScreenCapture();
    this.engine.updateChannelMediaOptions({ publishScreenCaptureVideo: false, publishCameraTrack: this.video && cameraOn });
  }

  /** Leaves the call and frees the camera and microphone. Safe to call twice. */
  destroy() {
    try {
      this.engine.leaveChannel();
      this.engine.unregisterEventHandler(this.handler);
      this.engine.release();
    } catch {
      // Already gone.
    }
  }
}
