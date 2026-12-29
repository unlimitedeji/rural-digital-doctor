import { supabase } from './supabase';

export function safeFileName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]/g, '_').slice(-60);
}

/** Uploads a file picked on the phone to private storage. Returns an error message, or null on success. */
export async function uploadFile(bucket: string, path: string, uri: string, mimeType: string): Promise<string | null> {
  try {
    const body = await (await fetch(uri)).arrayBuffer();
    const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: mimeType, upsert: true });
    return error ? 'Could not upload. Check your network and try again.' : null;
  } catch {
    return 'Could not upload. Check your network and try again.';
  }
}

export type PickedFile = { uri: string; name: string; mimeType: string };

/**
 * Takes a photo or picks a PDF/picture. Returns the file, 'denied' if the camera wasn't allowed,
 * or null if the person cancelled. Used by every screen that uploads a result.
 */
export async function pickFile(source: 'camera' | 'file'): Promise<PickedFile | 'denied' | null> {
  if (source === 'camera') {
    const ImagePicker = await import('expo-image-picker');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return 'denied';
    const shot = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    const a = shot.canceled ? null : shot.assets[0];
    return a ? { uri: a.uri, name: a.fileName ?? 'photo.jpg', mimeType: a.mimeType ?? 'image/jpeg' } : null;
  }
  const DocumentPicker = await import('expo-document-picker');
  const doc = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
  const a = doc.canceled ? null : doc.assets[0];
  return a ? { uri: a.uri, name: a.name, mimeType: a.mimeType ?? 'application/pdf' } : null;
}

/**
 * Stores a file for a health record at records/<patient>/<record>/<file>, the only layout the
 * storage rules accept. Returns the stored path; throws if the upload fails.
 */
export async function putRecordFile(patientId: string, recordId: string, file: PickedFile): Promise<string> {
  const path = `${patientId}/${recordId}/${safeFileName(file.name)}`;
  const body = await (await fetch(file.uri)).arrayBuffer();
  const { error } = await supabase.storage.from('records').upload(path, body, { contentType: file.mimeType });
  if (error) throw error;
  return path;
}
