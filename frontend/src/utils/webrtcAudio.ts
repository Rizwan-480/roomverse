/**
 * WebRTC audio utilities for Roomverse.
 *
 * Strictly separates TWO independent audio profiles:
 * 1. Shared screen/tab/system audio (`channel === 'screen'`):
 *    - Raw unprocessed stereo 48 kHz (`echoCancellation: false`,
 *      `noiseSuppression: false`, `autoGainControl: false`,
 *      `voiceIsolation: false`), `contentHint = 'music'`, high-bitrate
 *      stereo Opus SDP (510 kbps, CBR, DTX disabled).
 * 2. Microphone voice audio (`channel === 'call'`):
 *    - Echo cancellation, noise suppression, auto gain control, and
 *      voice isolation ENABLED to prevent shared tab/speaker audio and
 *      device sounds from feeding back into the room as echoes.
 *    - `contentHint = 'speech'`. Never touched by the screen music SDP tuner.
 *
 * Video constraints, video codecs, and video senders are never modified.
 */

export const HIGH_QUALITY_AUDIO_BITRATE = 510_000; // Opus stereo ceiling (510 kbps)

type ExtendedAudioConstraints = MediaTrackConstraints & {
  voiceIsolation?: boolean;
  googEchoCancellation?: boolean;
  googAutoGainControl?: boolean;
  googNoiseSuppression?: boolean;
  googHighpassFilter?: boolean;
  googTypingNoiseDetection?: boolean;
  googAudioMirroring?: boolean;
};

/**
 * Unprocessed stereo 48 kHz audio constraints strictly for screen/tab/system audio.
 * Disables all browser voice filtering, isolation, and echo cancellation so
 * music, instruments, bass, and dialogue are preserved faithfully.
 */
export const RAW_STEREO_AUDIO_CONSTRAINTS: ExtendedAudioConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  voiceIsolation: false,
  channelCount: { ideal: 2 },
  sampleRate: { ideal: 48000 },
  sampleSize: { ideal: 16 },
  googEchoCancellation: false,
  googAutoGainControl: false,
  googNoiseSuppression: false,
  googHighpassFilter: false,
  googTypingNoiseDetection: false,
  googAudioMirroring: false,
};

/**
 * Voice-safe audio constraints strictly for microphone tracks.
 * Enables echo cancellation, noise suppression, AGC, and voice isolation so
 * shared tab audio / speakers / room noise do not leak back into calls.
 */
export const MIC_VOICE_AUDIO_CONSTRAINTS: ExtendedAudioConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  voiceIsolation: true,
  channelCount: { ideal: 1 },
  sampleRate: { ideal: 48000 },
  googEchoCancellation: true,
  googAutoGainControl: true,
  googNoiseSuppression: true,
  googHighpassFilter: true,
};

/**
 * Marks captured screen/tab audio tracks as 'music' and reapplies raw stereo
 * constraints (best-effort) so encoders preserve original stereo quality.
 */
export function applyRawMusicTrackHints(stream: MediaStream): void {
  for (const track of stream.getAudioTracks()) {
    try {
      if ('contentHint' in track) {
        track.contentHint = 'music';
      }
    } catch {
      // Some browsers restrict contentHint mutations; ignore safely.
    }
    void track.applyConstraints(RAW_STEREO_AUDIO_CONSTRAINTS).catch(() => {
      // Unsupported advanced constraint on this browser/device; initial constraints remain active.
    });
  }
}

/**
 * Marks captured microphone tracks as 'speech' and reinforces echo cancellation
 * & noise suppression constraints (best-effort).
 */
export function applyVoiceMicTrackHints(stream: MediaStream): void {
  for (const track of stream.getAudioTracks()) {
    try {
      if ('contentHint' in track) {
        track.contentHint = 'speech';
      }
    } catch {
      // Ignore if unsupported.
    }
    void track.applyConstraints(MIC_VOICE_AUDIO_CONSTRAINTS).catch(() => {
      // Ignore unsupported advanced constraints.
    });
  }
}

/**
 * Updates an SDP offer or answer for the `screen` channel ONLY to negotiate
 * high-bitrate, full-band, stereo Opus audio with DTX disabled.
 *
 * Leaves all video SDP lines completely untouched.
 */
export function preferHighQualityStereoOpus(sdp: string): string {
  if (!sdp) return sdp;

  const eol = sdp.includes('\r\n') ? '\r\n' : '\n';
  const lines = sdp.split(eol);

  let opusPayloadType: string | null = null;
  for (const line of lines) {
    const match = line.match(/^a=rtpmap:(\d+)\s+opus\/48000\/2/i);
    if (match) {
      opusPayloadType = match[1];
      break;
    }
  }
  if (!opusPayloadType) return sdp;

  const desiredParams: Record<string, string> = {
    stereo: '1',
    'sprop-stereo': '1',
    maxplaybackrate: '48000',
    'sprop-maxcapturerate': '48000',
    maxaveragebitrate: String(HIGH_QUALITY_AUDIO_BITRATE),
    usedtx: '0',
    useinbandfec: '1',
    cbr: '1',
  };

  const fmtpPrefix = `a=fmtp:${opusPayloadType} `;
  let updatedFmtp = false;

  const out = lines.map((line) => {
    if (!line.startsWith(fmtpPrefix)) return line;
    updatedFmtp = true;

    const existingRaw = line.slice(fmtpPrefix.length).trim();
    const map = new Map<string, string>();
    if (existingRaw) {
      for (const pair of existingRaw.split(';')) {
        const trimmed = pair.trim();
        if (!trimmed) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1) map.set(trimmed, '');
        else map.set(trimmed.slice(0, eqIdx).trim(), trimmed.slice(eqIdx + 1).trim());
      }
    }

    for (const [key, value] of Object.entries(desiredParams)) {
      map.set(key, value);
    }

    const serialized = Array.from(map.entries())
      .map(([k, v]) => (v === '' ? k : `${k}=${v}`))
      .join(';');
    return `${fmtpPrefix}${serialized}`;
  });

  if (!updatedFmtp) {
    const rtpmapPrefix = `a=rtpmap:${opusPayloadType} `;
    const idx = out.findIndex((l) => l.startsWith(rtpmapPrefix));
    if (idx !== -1) {
      const serialized = Object.entries(desiredParams)
        .map(([k, v]) => `${k}=${v}`)
        .join(';');
      out.splice(idx + 1, 0, `${fmtpPrefix}${serialized}`);
    }
  }

  return out.join(eol);
}

/**
 * Raises the maximum audio sender bitrate on a `screen` RTCPeerConnection
 * without modifying any video sender parameters.
 */
export async function applyHighBitrateAudioSender(pc: RTCPeerConnection): Promise<void> {
  for (const sender of pc.getSenders()) {
    if (sender.track?.kind !== 'audio') continue;
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.encodings[0].maxBitrate = HIGH_QUALITY_AUDIO_BITRATE;
      await sender.setParameters(params);
    } catch {
      // Browser may reject audio maxBitrate tweaks; SDP fmtp still applies.
    }
  }
}
