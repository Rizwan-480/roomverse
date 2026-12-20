import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  Pin,
  PinOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Users,
  Expand,
  Shrink,
  LayoutGrid,
  Move,
  SwitchCamera,
} from 'lucide-react';
import type { Participant } from '../types/roomverse';
import { IconGlyph } from './IconGlyph';

export interface CallTileItem {
  participantId: string;
  displayName: string;
  avatarColor: string;
  avatarIcon: string;
  stream: MediaStream | null;
  audioStream?: MediaStream | null;
  isLocal: boolean;
  isHost: boolean;
  isMutedByHost: boolean;
}

/**
 * Monitors microphone audio levels via Web Audio AnalyserNode to highlight
 * the active speaker automatically without sending any data over the network.
 */
function useActiveSpeaker(tiles: CallTileItem[]): string | null {
  const [speakerId, setSpeakerId] = useState<string | null>(null);

  useEffect(() => {
    const withAudio = tiles.filter((t) => {
      const audioSrc = t.audioStream ?? t.stream;
      return Boolean(audioSrc && audioSrc.getAudioTracks().some((tr) => tr.enabled && tr.readyState === 'live'));
    });
    if (withAudio.length === 0) {
      setSpeakerId(null);
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioCtx();
    } catch {
      return;
    }

    const analysers: { id: string; analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }[] = [];
    for (const tile of withAudio) {
      try {
        const audioSrc = tile.audioStream ?? tile.stream!;
        const audioTracks = audioSrc.getAudioTracks().filter((tr) => tr.readyState === 'live');
        if (audioTracks.length === 0) continue;
        const source = ctx.createMediaStreamSource(new MediaStream(audioTracks));
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analysers.push({ id: tile.participantId, analyser, data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)) });
      } catch {
        // Ignore streams that cannot be attached (e.g. autoplay restrictions)
      }
    }

    const interval = window.setInterval(() => {
      let bestId: string | null = null;
      let bestLevel = 14; // Noise floor threshold
      for (const item of analysers) {
        item.analyser.getByteFrequencyData(item.data);
        let sum = 0;
        for (let i = 0; i < item.data.length; i++) sum += item.data[i];
        const avg = sum / item.data.length;
        if (avg > bestLevel) {
          bestLevel = avg;
          bestId = item.id;
        }
      }
      setSpeakerId(bestId);
    }, 280);

    return () => {
      window.clearInterval(interval);
      if (ctx) void ctx.close().catch(() => { /* noop */ });
    };
  }, [tiles.map((t) => {
    const a = t.audioStream ?? t.stream;
    return `${t.participantId}:${Boolean(a)}:${a?.getAudioTracks().map((tr) => `${tr.id}:${tr.enabled}:${tr.readyState}`).join(',') ?? ''}`;
  }).join('|')]);

  return speakerId;
}

function VideoTile({
  tile,
  isSpeaking,
  isPinned,
  isSpotlight,
  callVolume,
  callMuted,
  onTogglePin,
  canFullscreen,
  canSwitchCamera,
  isSwitchingCamera,
  facingMode,
  onSwitchCamera,
}: {
  tile: CallTileItem;
  isSpeaking: boolean;
  isPinned: boolean;
  isSpotlight?: boolean;
  callVolume: number;
  callMuted: boolean;
  onTogglePin: () => void;
  canFullscreen: boolean;
  canSwitchCamera?: boolean;
  isSwitchingCamera?: boolean;
  facingMode?: 'user' | 'environment';
  onSwitchCamera?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tileRef = useRef<HTMLDivElement | null>(null);
  const hasLiveVideo = Boolean(
    tile.stream && tile.stream.getVideoTracks().some((tr) => tr.enabled && tr.readyState === 'live')
  );

  useEffect(() => {
    if (!videoRef.current) return;
    const videoTracks = tile.stream?.getVideoTracks().filter((tr) => tr.readyState === 'live') ?? [];
    videoRef.current.srcObject = videoTracks.length > 0 ? new MediaStream(videoTracks) : null;
  }, [tile.stream, hasLiveVideo]);

  // Dedicated audio-only <audio> element for remote microphone tracks so call
  // audio never duplicates with video playback and never plays back locally.
  useEffect(() => {
    if (tile.isLocal || !audioRef.current) return;
    const audioSource = tile.audioStream ?? tile.stream;
    const audioTracks = audioSource?.getAudioTracks().filter((tr) => tr.readyState === 'live') ?? [];
    audioRef.current.srcObject = audioTracks.length > 0 ? new MediaStream(audioTracks) : null;
    audioRef.current.muted = callMuted || callVolume === 0;
    audioRef.current.volume = callMuted ? 0 : callVolume;
  }, [tile.isLocal, tile.stream, tile.audioStream, callVolume, callMuted]);

  function handleTileFullscreen() {
    if (!tileRef.current || !canFullscreen) return;
    if (document.fullscreenElement === tileRef.current) {
      void document.exitFullscreen();
    } else {
      void tileRef.current.requestFullscreen();
    }
  }

  return (
    <div
      ref={tileRef}
      className={`video-tile ${isSpeaking ? 'video-tile-speaking' : ''} ${isSpotlight ? 'video-tile-spotlight' : ''}`}
    >
      {!tile.isLocal && (
        <audio ref={audioRef} autoPlay playsInline />
      )}
      {hasLiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="video-tile-media"
        />
      ) : (
        <div className="video-tile-placeholder">
          <div
            className="video-tile-avatar"
            style={{ background: tile.avatarColor }}
          >
            <IconGlyph name={tile.avatarIcon} size={isSpotlight ? 34 : 20} strokeWidth={1.8} color="#120d09" />
          </div>
        </div>
      )}

      {/* Top overlay controls */}
      <div className="video-tile-actions">
        {tile.isLocal && hasLiveVideo && canSwitchCamera && onSwitchCamera && (
          <button
            type="button"
            className="video-tile-icon-btn"
            disabled={isSwitchingCamera}
            onClick={onSwitchCamera}
            title={facingMode === 'environment' ? 'Switch to front camera' : 'Switch to rear camera'}
            aria-label={facingMode === 'environment' ? 'Switch to front camera' : 'Switch to rear camera'}
          >
            <SwitchCamera size={13} />
          </button>
        )}
        <button
          type="button"
          className="video-tile-icon-btn"
          onClick={onTogglePin}
          title={isPinned ? 'Unpin active speaker' : 'Pin spotlight'}
          aria-label={isPinned ? `Unpin ${tile.displayName}` : `Pin ${tile.displayName}`}
        >
          {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
        </button>
        {canFullscreen && (
          <button
            type="button"
            className="video-tile-icon-btn"
            onClick={handleTileFullscreen}
            title="Fullscreen tile"
            aria-label={`Fullscreen ${tile.displayName}`}
          >
            <Maximize2 size={13} />
          </button>
        )}
      </div>

      {/* Bottom identity & status pill */}
      <div className="video-tile-footer">
        <span className="video-tile-name">
          {tile.displayName}{tile.isLocal ? ' (You)' : ''}
          {tile.isHost ? ' · Host' : ''}
        </span>
        {tile.isMutedByHost && (
          <span className="video-tile-muted-badge" title="Muted by host">
            <MicOff size={11} />
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Dedicated, responsive Video Call area that stays accessible across Lounge,
 * Theatre, Chat, and Games without clipping, overlapping, or squishing.
 * Supports:
 *  - Docked strip (normal / expanded grid)
 *  - Collapsed minimal pill bar
 *  - Draggable floating window mode
 *  - Active-speaker spotlight (auto-detected or manually pinned)
 *  - Per-tile & container Fullscreen
 */
export function VideoCallDock({
  participants,
  myParticipant,
  localCamStream,
  localMicStream,
  remoteCamStreams,
  camEnabled,
  micEnabled,
  canUserMedia,
  canFullscreen,
  onToggleCam,
  onToggleMic,
  onSwitchCamera,
  canSwitchCamera,
  isSwitchingCamera,
  facingMode,
}: {
  participants: Participant[];
  myParticipant: Participant;
  localCamStream: MediaStream | null;
  localMicStream?: MediaStream | null;
  remoteCamStreams: Record<string, MediaStream>;
  camEnabled: boolean;
  micEnabled: boolean;
  canUserMedia: boolean;
  canFullscreen: boolean;
  onToggleCam: () => void;
  onToggleMic: () => void;
  onSwitchCamera?: () => void;
  canSwitchCamera?: boolean;
  isSwitchingCamera?: boolean;
  facingMode?: 'user' | 'environment';
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [floating, setFloating] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'speaker'>('grid');
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [callVolume, setCallVolume] = useState(1);
  const [callMuted, setCallMuted] = useState(false);
  const [pos, setPos] = useState({ x: 24, y: 84 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const tiles: CallTileItem[] = [
    {
      participantId: myParticipant.participantId,
      displayName: myParticipant.displayName,
      avatarColor: myParticipant.avatarColor,
      avatarIcon: myParticipant.avatarEmoji,
      stream: localCamStream,
      audioStream: localMicStream ?? null,
      isLocal: true,
      isHost: myParticipant.isHost,
      isMutedByHost: myParticipant.isMutedByHost,
    },
    ...participants
      .filter((p) => p.participantId !== myParticipant.participantId)
      .map((p) => ({
        participantId: p.participantId,
        displayName: p.displayName,
        avatarColor: p.avatarColor,
        avatarIcon: p.avatarEmoji,
        stream: remoteCamStreams[p.participantId] ?? null,
        audioStream: remoteCamStreams[p.participantId] ?? null,
        isLocal: false,
        isHost: p.isHost,
        isMutedByHost: p.isMutedByHost,
      })),
  ];

  const activeCallStreamsCount =
    (localCamStream ? 1 : 0) + (localMicStream ? 1 : 0) + Object.keys(remoteCamStreams).length;
  const activeSpeakerId = useActiveSpeaker(tiles);
  const spotlightId = pinnedId ?? activeSpeakerId ?? tiles[0]?.participantId ?? null;
  const spotlightTile = tiles.find((t) => t.participantId === spotlightId) ?? tiles[0];

  function onDragStart(e: React.PointerEvent<HTMLDivElement>) {
    if (!floating) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
  }

  function onDragMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!floating || !dragRef.current) return;
    const maxX = Math.max(8, window.innerWidth - 340);
    const maxY = Math.max(8, window.innerHeight - 160);
    const nextX = Math.max(8, Math.min(maxX, dragRef.current.origX + (e.clientX - dragRef.current.startX)));
    const nextY = Math.max(8, Math.min(maxY, dragRef.current.origY + (e.clientY - dragRef.current.startY)));
    setPos({ x: nextX, y: nextY });
  }

  function onDragEnd() {
    dragRef.current = null;
  }

  function toggleDockFullscreen() {
    if (!dockRef.current || !canFullscreen) return;
    if (document.fullscreenElement === dockRef.current) {
      void document.exitFullscreen();
    } else {
      void dockRef.current.requestFullscreen();
    }
  }

  return (
    <section
      ref={dockRef}
      aria-label="Video call"
      className={`video-dock ${expanded ? 'video-dock-expanded' : ''} ${floating ? 'video-dock-floating' : ''} ${collapsed ? 'video-dock-collapsed' : ''}`}
      style={floating ? { left: pos.x, top: pos.y } : undefined}
    >
      {/* Header / Drag Handle */}
      <div
        className="video-dock-header"
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerLeave={onDragEnd}
        style={{ cursor: floating ? 'grab' : 'default' }}
      >
        <div className="video-dock-title-group">
          {floating && <GripHorizontal size={14} color="var(--text-muted)" />}
          <Users size={14} color="var(--accent)" />
          <span className="font-ui video-dock-title">
            Call ({tiles.length})
          </span>
          {activeCallStreamsCount > 0 && (
            <span className="video-dock-live-dot" title="Active media stream" />
          )}
        </div>

        <div className="video-dock-controls" onPointerDown={(e) => e.stopPropagation()}>
          {canUserMedia && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${micEnabled ? 'btn-primary' : ''}`}
                onClick={onToggleMic}
                title="Toggle Microphone (M)"
                aria-label="Toggle Microphone"
                style={{ padding: '4px 8px', minHeight: 28 }}
              >
                {micEnabled ? <Mic size={13} /> : <MicOff size={13} />}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${camEnabled ? 'btn-primary' : ''}`}
                onClick={onToggleCam}
                title="Toggle Camera"
                aria-label="Toggle Camera"
                style={{ padding: '4px 8px', minHeight: 28 }}
              >
                {camEnabled ? <Video size={13} /> : <VideoOff size={13} />}
              </button>
              {camEnabled && canSwitchCamera && onSwitchCamera && (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={isSwitchingCamera}
                  onClick={onSwitchCamera}
                  title={facingMode === 'environment' ? 'Switch to front camera' : 'Switch to rear camera'}
                  aria-label="Switch front or rear camera"
                  style={{ padding: '4px 8px', minHeight: 28 }}
                >
                  <SwitchCamera size={13} />
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setCallMuted((m) => !m)}
                title={callMuted ? 'Unmute call audio' : 'Mute call audio'}
                aria-label={callMuted ? 'Unmute call audio' : 'Mute call audio'}
                style={{ padding: '4px 8px', minHeight: 28 }}
              >
                {callMuted || callVolume === 0 ? <VolumeX size={13} /> : <Volume2 size={13} />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={callMuted ? 0 : callVolume}
                onChange={(e) => {
                  setCallVolume(Number(e.target.value));
                  setCallMuted(false);
                }}
                aria-label="Microphone call volume"
                title="Microphone call volume"
                style={{ width: 64 }}
              />
            </>
          )}
          {!collapsed && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${viewMode === 'speaker' ? 'btn-primary' : ''}`}
                onClick={() => setViewMode((v) => (v === 'grid' ? 'speaker' : 'grid'))}
                title={viewMode === 'grid' ? 'Active speaker view' : 'Grid view'}
                aria-label="Switch video layout"
                style={{ padding: '4px 8px', minHeight: 28 }}
              >
                <LayoutGrid size={13} />
              </button>
              <button
                type="button"
                className={`btn btn-sm ${floating ? 'btn-primary' : ''}`}
                onClick={() => {
                  setFloating((f) => !f);
                  if (!floating) setExpanded(false);
                }}
                title={floating ? 'Dock video bar' : 'Float movable window'}
                aria-label={floating ? 'Dock video bar' : 'Float movable window'}
                style={{ padding: '4px 8px', minHeight: 28 }}
              >
                <Move size={13} />
              </button>
              {!floating && (
                <button
                  type="button"
                  className={`btn btn-sm ${expanded ? 'btn-primary' : ''}`}
                  onClick={() => setExpanded((ex) => !ex)}
                  title={expanded ? 'Compact view' : 'Expand call view'}
                  aria-label={expanded ? 'Compact view' : 'Expand call view'}
                  style={{ padding: '4px 8px', minHeight: 28 }}
                >
                  {expanded ? <Shrink size={13} /> : <Expand size={13} />}
                </button>
              )}
              {canFullscreen && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={toggleDockFullscreen}
                  title="Fullscreen call"
                  aria-label="Fullscreen call"
                  style={{ padding: '4px 8px', minHeight: 28 }}
                >
                  <Minimize2 size={13} style={{ transform: 'rotate(45deg)' }} />
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Show video tiles' : 'Collapse video tiles'}
            aria-label={collapsed ? 'Show video tiles' : 'Collapse video tiles'}
            style={{ padding: '4px 8px', minHeight: 28 }}
          >
            {collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        </div>
      </div>

      {/* Video Tiles Body */}
      {!collapsed && (
        <div className="video-dock-body">
          {viewMode === 'speaker' && spotlightTile ? (
            <div className="video-speaker-layout">
              <div className="video-speaker-main">
                <VideoTile
                  tile={spotlightTile}
                  isSpeaking={activeSpeakerId === spotlightTile.participantId}
                  isPinned={pinnedId === spotlightTile.participantId}
                  isSpotlight
                  callVolume={callVolume}
                  callMuted={callMuted}
                  canFullscreen={canFullscreen}
                  canSwitchCamera={canSwitchCamera}
                  isSwitchingCamera={isSwitchingCamera}
                  facingMode={facingMode}
                  onSwitchCamera={onSwitchCamera}
                  onTogglePin={() =>
                    setPinnedId((cur) => (cur === spotlightTile.participantId ? null : spotlightTile.participantId))
                  }
                />
              </div>
              {tiles.length > 1 && (
                <div className="video-speaker-strip">
                  {tiles
                    .filter((t) => t.participantId !== spotlightTile.participantId)
                    .map((tile) => (
                      <VideoTile
                        key={tile.participantId}
                        tile={tile}
                        isSpeaking={activeSpeakerId === tile.participantId}
                        isPinned={pinnedId === tile.participantId}
                        callVolume={callVolume}
                        callMuted={callMuted}
                        canFullscreen={canFullscreen}
                        canSwitchCamera={canSwitchCamera}
                        isSwitchingCamera={isSwitchingCamera}
                        facingMode={facingMode}
                        onSwitchCamera={onSwitchCamera}
                        onTogglePin={() => setPinnedId(tile.participantId)}
                      />
                    ))}
                </div>
              )}
            </div>
          ) : (
            <div className={`video-tile-grid ${expanded ? 'video-tile-grid-expanded' : ''}`}>
              {tiles.map((tile) => (
                <VideoTile
                  key={tile.participantId}
                  tile={tile}
                  isSpeaking={activeSpeakerId === tile.participantId}
                  isPinned={pinnedId === tile.participantId}
                  callVolume={callVolume}
                  callMuted={callMuted}
                  canFullscreen={canFullscreen}
                  canSwitchCamera={canSwitchCamera}
                  isSwitchingCamera={isSwitchingCamera}
                  facingMode={facingMode}
                  onSwitchCamera={onSwitchCamera}
                  onTogglePin={() =>
                    setPinnedId((cur) => (cur === tile.participantId ? null : tile.participantId))
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
