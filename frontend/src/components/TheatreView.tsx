import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  MonitorUp,
  MonitorOff,
  PictureInPicture2,
  Volume2,
  VolumeX,
  Signal,
  Users,
  Radio,
} from 'lucide-react';
import type { DeviceCapabilities } from '../utils/capabilities';

export function TheatreView({
  isHost,
  isScreenSharing,
  localScreenStream,
  remoteScreenStream,
  viewerCount,
  qualityPreset,
  capabilities,
  onQualityChange,
  onStartShare,
  onStopShare,
}: {
  isHost: boolean;
  isScreenSharing: boolean;
  localScreenStream: MediaStream | null;
  remoteScreenStream: MediaStream | null;
  viewerCount: number;
  qualityPreset: '1080p' | '720p' | '480p';
  capabilities: DeviceCapabilities;
  onQualityChange: (q: '1080p' | '720p' | '480p') => void;
  onStartShare: () => void;
  onStopShare: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = isHost ? localScreenStream : remoteScreenStream;
    el.muted = isHost || muted || volume === 0;
    el.volume = isHost ? 0 : muted ? 0 : volume;
  }, [isHost, localScreenStream, remoteScreenStream, volume, muted]);

  function toggleFullscreen() {
    if (!stageRef.current || !capabilities.canFullscreen) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stageRef.current.requestFullscreen();
  }

  async function togglePip() {
    const el = videoRef.current;
    if (!el || !capabilities.canPictureInPicture) return;
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await el.requestPictureInPicture();
  }

  if (isHost) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="surface-card" style={{ padding: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Radio size={18} color={isScreenSharing ? '#f43f5e' : 'var(--accent)'} />
              <h2 style={{ fontSize: '1.3rem' }}>Host Broadcast Control Panel</h2>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginTop: 4 }}>
              Only you can broadcast screens, tabs, or windows. Starting a share automatically redirects viewers into the Theatre.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="pill"><Users size={13} /> {viewerCount} in room</span>
            {capabilities.canScreenShare ? (
              !isScreenSharing ? (
                <button type="button" className="btn btn-primary" onClick={onStartShare}>
                  <MonitorUp size={16} /> Start Screen Share
                </button>
              ) : (
                <button type="button" className="btn btn-danger" onClick={onStopShare}>
                  <MonitorOff size={16} /> Stop Broadcast
                </button>
              )
            ) : (
              <span className="pill" style={{ borderColor: 'rgba(244,63,94,0.4)', color: '#fda4af' }}>
                Screen sharing unsupported on this browser
              </span>
            )}
          </div>
        </div>

        <div className="surface-soft" style={{ padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="font-ui" style={{ fontSize: '0.85rem', fontWeight: 600 }}>Broadcast Quality:</span>
            {(['1080p', '720p', '480p'] as const).map((q) => (
              <button key={q} type="button" className={`btn btn-sm ${qualityPreset === q ? 'btn-primary' : ''}`} onClick={() => onQualityChange(q)}>
                {q}
              </button>
            ))}
            {(capabilities.isLowEndDevice || capabilities.isSlowNetwork) && (
              <span className="pill">Auto-tuned for connection</span>
            )}
          </div>
          <span className="pill pill-accent">
            <Signal size={13} /> {isScreenSharing ? 'LIVE · Adaptive WebRTC' : 'Standby'}
          </span>
        </div>

        <div className="surface-card" style={{ padding: 12, position: 'relative', aspectRatio: '16/9', maxHeight: '62dvh', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: '#050408' }}>
          {localScreenStream ? (
            <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 10 }} />
          ) : (
            <div style={{ textAlign: 'center', padding: 24 }}>
              <MonitorUp size={42} strokeWidth={1.6} color="var(--accent)" style={{ opacity: 0.85 }} />
              <h3 style={{ marginTop: 12, fontSize: '1.22rem' }}>Ready to broadcast</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: 420, marginTop: 6 }}>
                In Chromium browsers, select a tab and enable <strong>Share tab audio</strong> for synchronized sound. Browser capture rules and DRM restrictions are always respected.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={stageRef} className="surface-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, height: '100%', minHeight: 340 }}>
      <div style={{ position: 'relative', flex: 1, background: '#040307', borderRadius: 12, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 260 }}>
        {remoteScreenStream ? (
          <video ref={videoRef} autoPlay playsInline muted={muted || volume === 0} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        ) : (
          <div style={{ textAlign: 'center', padding: 28 }}>
            <Radio size={38} strokeWidth={1.6} color="var(--accent)" />
            <h3 style={{ marginTop: 10, fontSize: '1.25rem' }}>
              {isScreenSharing ? 'Connecting to host stream...' : 'Theatre is on standby'}
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 6 }}>
              The moment the host shares their screen, it plays here in real time.
            </p>
          </div>
        )}

        <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 8 }}>
          <span className="pill" style={{ background: 'rgba(9,8,12,0.78)' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: remoteScreenStream ? '#34d399' : '#f5b553' }} />
            {remoteScreenStream ? 'LIVE' : 'STANDBY'}
          </span>
          <span className="pill" style={{ background: 'rgba(9,8,12,0.78)' }}>
            <Signal size={12} /> {qualityPreset}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: '0 4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => setMuted(!muted)} aria-label="Toggle Mute">
            {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => { setVolume(Number(e.target.value)); setMuted(false); }} aria-label="Volume" style={{ width: 100 }} />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {capabilities.canPictureInPicture && (
            <button type="button" className="btn btn-sm" onClick={() => void togglePip()} title="Picture-in-Picture">
              <PictureInPicture2 size={15} /> PiP
            </button>
          )}
          {capabilities.canFullscreen && (
            <button type="button" className="btn btn-sm" onClick={toggleFullscreen} title="Fullscreen">
              <Maximize2 size={15} /> Fullscreen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
