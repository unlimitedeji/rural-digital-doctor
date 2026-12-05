import { Linking, PermissionsAndroid, Platform } from 'react-native';

/** granted: ready · denied: asked and refused (can ask again) · blocked: refused for good, only Settings can fix it. */
export type PermissionResult = { mic: 'granted' | 'denied' | 'blocked'; camera: 'granted' | 'denied' | 'blocked' };

/** Asks for the microphone, and the camera for video visits. iOS asks by itself when the call starts. */
export async function ensureCallPermissions(video: boolean): Promise<PermissionResult> {
  if (Platform.OS !== 'android') return { mic: 'granted', camera: 'granted' };
  const P = PermissionsAndroid.PERMISSIONS;
  const wanted = video ? [P.RECORD_AUDIO, P.CAMERA] : [P.RECORD_AUDIO];
  const got = await PermissionsAndroid.requestMultiple(wanted);
  const read = (key: (typeof wanted)[number]) =>
    got[key] === PermissionsAndroid.RESULTS.GRANTED
      ? 'granted'
      : got[key] === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
        ? 'blocked'
        : 'denied';
  return { mic: read(P.RECORD_AUDIO), camera: video ? read(P.CAMERA) : 'granted' };
}

export function openAppSettings() {
  Linking.openSettings().catch(() => undefined);
}
