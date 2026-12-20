/**
 * High-fidelity WebRTC audio utilities for Roomverse.
 *
 * Keeps tab/system audio and microphone audio as separate WebRTC peer
 * connection channels (`screen` and `call`), with ALL voice-oriented DSP
 * disabled (echo cancellation, noise suppression, AGC, voice isolation),
 * stereo 48 kHz Opus SDP negotiation, DTX disabled, and high bitrate.
 *
 * Never modifies video constraints, video codecs, or video senders.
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
 * Unprocessed stereo 48 kHz audio constraints for BOTH screen/tab audio
 * and microphone audio. Disables browser voice filtering and isolation.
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
 * Best-effort reinforcement on captured audio tracks: marks contentHint as
 * 'music' so encoders preserve full-band instruments, bass, and stereo field,
 * and reapplies raw constraints where the browser supports them.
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
 * Updates an SDP offer or answer to negotiate high-bitrate, full-band,
 * stereo Opus audio with DTX disabled so music, instruments, bass, and
 * dialogue are never downmixed to mono or aggressively compressed.
 *
 * Leaves all video SDP lines completely untouched.
 */
export function preferHighQualityStereoOpus(sdp: string): string {
  if (!sdp) return sdp;

  const eol = sdp.includes('\r\n') ? '\r\n' : '\n';
  const lines = sdp.split(eol);

  // Locate Opus payload type (e.g. a=rtpmap:111 opus/48000/2)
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

  // If no fmtp line existed for Opus yet, insert one right after its rtpmap line.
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
 * Raises the maximum audio sender bitrate on an RTCPeerConnection without
 * modifying any video sender parameters.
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
