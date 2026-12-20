/**
 * Cross-platform camera enumeration & bidirectional front/rear switching utilities.
 *
 * Works reliably on iOS Safari, iPadOS, Android Chrome, Samsung Internet,
 * tablets, laptops, and multi-webcam desktops without interrupting audio
 * or requesting unnecessary microphone permissions (`audio: false` always).
 */

export type CameraFacing = 'user' | 'environment';

export interface CameraInventory {
  devices: MediaDeviceInfo[];
  hasMultiple: boolean;
}

/**
 * Enumerates available video input devices without requesting permissions.
 */
export async function getCameraInventory(): Promise<CameraInventory> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return { devices: [], hasMultiple: false };
  }
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    const devices = all.filter((d) => d.kind === 'videoinput');
    return { devices, hasMultiple: devices.length > 1 };
  } catch {
    return { devices: [], hasMultiple: false };
  }
}

/**
 * Picks the next camera deviceId from an enumerated list.
 * Prefers a device whose label hints at the opposite facing mode (front/rear/back),
 * falling back to simple round-robin cycling so laptops with 2+ webcams work too.
 */
export function pickNextCameraDeviceId(
  devices: MediaDeviceInfo[],
  currentDeviceId: string | undefined,
  desiredFacing: CameraFacing
): string | null {
  if (devices.length < 2) return null;

  const candidates = devices.filter((d) => d.deviceId && d.deviceId !== currentDeviceId);
  if (candidates.length === 0) return null;

  const labelHints = desiredFacing === 'environment'
    ? ['back', 'rear', 'environment', 'world', 'wide']
    : ['front', 'user', 'selfie', 'facetime'];

  const hinted = candidates.find((d) =>
    labelHints.some((hint) => d.label.toLowerCase().includes(hint))
  );
  if (hinted) return hinted.deviceId;

  // Fallback: round-robin to the next camera in the list
  const curIdx = devices.findIndex((d) => d.deviceId === currentDeviceId);
  const nextIdx = curIdx >= 0 ? (curIdx + 1) % devices.length : 0;
  return devices[nextIdx]?.deviceId || candidates[0].deviceId;
}

/**
 * Acquires a replacement video-only MediaStream for the target camera.
 * Strategy:
 *   1. Try `deviceId: { exact }` if a target deviceId was chosen (works best on Android & multi-cam desktops).
 *   2. Try `facingMode: { exact: desiredFacing }` (works best on iOS Safari / iPadOS).
 *   3. Try `facingMode: { ideal: desiredFacing }`.
 *
 * If the mobile OS locks camera hardware while the current stream is open,
 * callers can stop the previous track and retry once with `releaseFirst = true`.
 * Always passes `audio: false` so microphone permissions are never requested.
 */
export async function acquireCameraStream(options: {
  desiredFacing: CameraFacing;
  targetDeviceId: string | null;
  width: number;
  height: number;
}): Promise<MediaStream> {
  const { desiredFacing, targetDeviceId, width, height } = options;

  const attempts: MediaTrackConstraints[] = [];
  if (targetDeviceId) {
    attempts.push({
      deviceId: { exact: targetDeviceId },
      width: { ideal: width },
      height: { ideal: height },
    });
  }
  attempts.push({
    facingMode: { exact: desiredFacing },
    width: { ideal: width },
    height: { ideal: height },
  });
  attempts.push({
    facingMode: { ideal: desiredFacing },
    width: { ideal: width },
    height: { ideal: height },
  });

  let lastErr: unknown;
  for (const video of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia({ video, audio: false });
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('Unable to acquire camera stream.');
}

/**
 * Infers the active facing mode from a live video track's settings or label.
 */
export function detectTrackFacing(track: MediaStreamTrack, fallback: CameraFacing): CameraFacing {
  const settings = track.getSettings?.();
  if (settings?.facingMode === 'environment' || settings?.facingMode === 'user') {
    return settings.facingMode;
  }
  const label = (track.label || '').toLowerCase();
  if (label.includes('back') || label.includes('rear') || label.includes('environment')) {
    return 'environment';
  }
  if (label.includes('front') || label.includes('user') || label.includes('facetime')) {
    return 'user';
  }
  return fallback;
}
