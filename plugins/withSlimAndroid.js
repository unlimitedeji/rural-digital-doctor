// Keeps the Android app small for patients on rural data plans.
// - Ships only the two chip types real phones use (arm64-v8a, armeabi-v7a); x86 ones are for emulators.
// - Leaves out Agora video extras LanDu never turns on (beauty, virtual background, face detection,
//   spatial audio, lip sync, quality analyser). Screen sharing stays: doctors use it. Noise suppression and echo
//   cancellation stay, because they help on noisy calls.
const { withAppBuildGradle } = require('expo/config-plugins');

const UNUSED_AGORA_LIBS = [
  'audio_beauty',
  'clear_vision',
  'content_inspect',
  'face_capture',
  'face_detection',
  'lip_sync',
  'segmentation',
  'spatial_audio',
  'video_quality_analyzer',
  'super_resolution',
].map((name) => `"**/libagora_${name}_extension.so"`);

module.exports = function withSlimAndroid(config) {
  return withAppBuildGradle(config, (mod) => {
    const marker = '// slim-android';
    if (!mod.modResults.contents.includes(marker)) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /\nandroid\s*\{/,
        (open) => `${open}
    ${marker}
    defaultConfig { ndk { abiFilters "arm64-v8a", "armeabi-v7a" } }
    packagingOptions { jniLibs { excludes += [${UNUSED_AGORA_LIBS.join(', ')}] } }`,
      );
    }
    return mod;
  });
};
