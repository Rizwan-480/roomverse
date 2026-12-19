/**
 * Runtime feature detection and adaptive quality profiling.
 * Ensures Roomverse never renders broken/unsupported controls across
 * Android, iOS, iPadOS, Windows, macOS, Linux, ChromeOS, and Smart TVs.
 */
export interface DeviceCapabilities {
  canScreenShare: boolean;
  canUserMedia: boolean;
  canFullscreen: boolean;
  canPictureInPicture: boolean;
  canWebRtc: boolean;
  isLowEndDevice: boolean;
  isSlowNetwork: boolean;
  recommendedQuality: '1080p' | '720p' | '480p';
  isMobileViewport: boolean;
}

interface NetworkInformationLike {
  effectiveType?: string;
  saveData?: boolean;
}

export function detectDeviceCapabilities(): DeviceCapabilities {
  const hasWindow = typeof window !== 'undefined';
  const nav = hasWindow ? (navigator as Navigator & { deviceMemory?: number; connection?: NetworkInformationLike }) : null;

  const canWebRtc = hasWindow && typeof RTCPeerConnection !== 'undefined';
  const canUserMedia = Boolean(nav?.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function');
  const canScreenShare = Boolean(nav?.mediaDevices && typeof nav.mediaDevices.getDisplayMedia === 'function');
  const canFullscreen = hasWindow && Boolean(
    document.fullscreenEnabled ||
    (document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen
  );
  const canPictureInPicture = hasWindow && Boolean(document.pictureInPictureEnabled);

  const memoryGb = nav?.deviceMemory ?? 8;
  const cores = nav?.hardwareConcurrency ?? 4;
  const isLowEndDevice = memoryGb <= 2 || cores <= 2;

  const effectiveType = nav?.connection?.effectiveType ?? '4g';
  const saveData = Boolean(nav?.connection?.saveData);
  const isSlowNetwork = saveData || effectiveType === 'slow-2g' || effectiveType === '2g' || effectiveType === '3g';

  const recommendedQuality: '1080p' | '720p' | '480p' =
    isLowEndDevice || isSlowNetwork ? '480p'
    : memoryGb >= 8 && cores >= 6 && effectiveType === '4g' ? '1080p'
    : '720p';

  const isMobileViewport = hasWindow ? window.innerWidth <= 768 : false;

  return {
    canScreenShare,
    canUserMedia,
    canFullscreen,
    canPictureInPicture,
    canWebRtc,
    isLowEndDevice,
    isSlowNetwork,
    recommendedQuality,
    isMobileViewport,
  };
}
