import { useEffect, useRef, useState } from 'react';
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';
import {
  Copy,
  Check,
  Film,
  Gamepad2,
  Sparkles,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
  Video,
  VideoOff,
  Mic,
  MicOff,
  LogOut,
  Power,
  Music,
  Heart,
  MessageSquare,
  ListMusic,
  BarChart3,
  Users,
  Layers,
  Award,
  CheckCircle2,
  Target,
  SwitchCamera,
} from 'lucide-react';
import { fetchIceConfig, getHubUrl, reconnectSession } from './api/client';
import { soundEngine } from './audio/soundEngine';
import { BrandMark } from './components/BrandLogo';
import { ChatSidebar } from './components/ChatSidebar';
import { GameArcade, type AnyGameState } from './components/GameArcade';
import { IconGlyph } from './components/IconGlyph';
import { LandingPage } from './components/LandingPage';
import { SplashScreen } from './components/SplashScreen';
import { TheatreView } from './components/TheatreView';
import { VideoCallDock } from './components/VideoCallDock';
import { WhiteboardPanel } from './components/WhiteboardPanel';
import { detectDeviceCapabilities } from './utils/capabilities';
import {
  acquireCameraStream,
  detectTrackFacing,
  getCameraInventory,
  pickNextCameraDeviceId,
  type CameraFacing,
} from './utils/cameraSwitch';
import {
  MIC_VOICE_AUDIO_CONSTRAINTS,
  RAW_STEREO_AUDIO_CONSTRAINTS,
  applyHighBitrateAudioSender,
  applyRawMusicTrackHints,
  applyVoiceMicTrackHints,
  preferHighQualityStereoOpus,
} from './utils/webrtcAudio';
import type {
  CelebrationEvent,
  ChatMessage,
  DateNightActivity,
  DrawStroke,
  GameKey,
  Participant,
  PlaylistItem,
  Poll,
  ReactionOverlayItem,
  RoomChallenge,
  RoomMode,
  RoomSummary,
  RoomTheme,
  RouletteSpinEvent,
  ScheduledSecretInfo,
  SessionResponse,
} from './types/roomverse';

const SESSION_KEY = 'roomverse_session_token';
const THEME_OPTIONS: { key: RoomTheme; label: string }[] = [
  { key: 'cinema', label: 'Cinema' },
  { key: 'cozy', label: 'Cozy' },
  { key: 'neon', label: 'Neon' },
  { key: 'rainy', label: 'Rainy' },
  { key: 'space', label: 'Space' },
];

const DATE_NIGHT_ACTIVITIES: { id: string; title: string; description: string; suggestedTheme: RoomTheme }[] = [
  { id: 'cinema-cozy', title: 'Candlelit Cinema Night', description: 'Pick a feel-good movie, dim the room theme, and send a sealed note for the credits.', suggestedTheme: 'cozy' },
  { id: 'stargaze', title: 'Rooftop Stargazing Chat', description: 'Space Lounge ambience with Couple Quiz and Collaborative Storytelling.', suggestedTheme: 'space' },
  { id: 'rainy-sketch', title: 'Rainy Evening Doodle Date', description: 'Soft rain soundscape while sketching each other on the synced whiteboard.', suggestedTheme: 'rainy' },
  { id: 'arcade-clash', title: 'Neon Arcade Showdown', description: 'UNO, Reaction Race, and Guess the Song back-to-back for the crown.', suggestedTheme: 'neon' },
];

export default function App() {
  const capabilitiesRef = useRef(detectDeviceCapabilities());
  const capabilities = capabilitiesRef.current;

  const [booting, setBooting] = useState(true);
  const [theme, setTheme] = useState<RoomTheme>('cinema');
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomSummary | null>(null);
  const [me, setMe] = useState<Participant | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [pendingParticipants, setPendingParticipants] = useState<Participant[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [playlist, setPlaylist] = useState<PlaylistItem[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [gameState, setGameState] = useState<AnyGameState | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [overlays, setOverlays] = useState<ReactionOverlayItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [ambientOn, setAmbientOn] = useState(false);
  const [sfxOn, setSfxOn] = useState(true);
  const [hostReconnectNotice, setHostReconnectNotice] = useState<string | null>(null);
  const [rouletteResult, setRouletteResult] = useState<RouletteSpinEvent | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<RoomChallenge | null>(null);
  const [activeDateNight, setActiveDateNight] = useState<DateNightActivity | null>(null);
  const [achievements, setAchievements] = useState<Record<string, string[]>>({});
  const [scheduledSecrets, setScheduledSecrets] = useState<ScheduledSecretInfo[]>([]);
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const [customChallengeTitle, setCustomChallengeTitle] = useState('');
  const [customChallengeDesc, setCustomChallengeDesc] = useState('');
  const [customChallengeCat, setCustomChallengeCat] = useState<'couple' | 'group' | 'surprise'>('group');
  const [facingMode, setFacingMode] = useState<CameraFacing>('user');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);
  const cameraDevicesRef = useRef<MediaDeviceInfo[]>([]);
  const cameraSwitchBusyRef = useRef(false);

  // Mobile-optimized navigation state
  const [sidebarTab, setSidebarTab] = useState<'chat' | 'playlist' | 'polls' | 'people'>('chat');
  const [mobileView, setMobileView] = useState<'stage' | 'sidebar'>('stage');

  // Media / WebRTC state (auto-tuned from device/network capabilities!)
  const [qualityPreset, setQualityPreset] = useState<'1080p' | '720p' | '480p'>(capabilities.recommendedQuality);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [remoteScreenStream, setRemoteScreenStream] = useState<MediaStream | null>(null);
  const [localCamStream, setLocalCamStream] = useState<MediaStream | null>(null);
  const [localMicStream, setLocalMicStream] = useState<MediaStream | null>(null);
  const [camEnabled, setCamEnabled] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [remoteCamStreams, setRemoteCamStreams] = useState<Record<string, MediaStream>>({});

  const hubRef = useRef<HubConnection | null>(null);
  const iceRef = useRef<RTCIceServer[]>([{ urls: 'stun:stun.l.google.com:19302' }]);
  const screenPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const callPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localScreenRef = useRef<MediaStream | null>(null);
  const localCamRef = useRef<MediaStream | null>(null);
  const localMicRef = useRef<MediaStream | null>(null);
  const participantsRef = useRef<Participant[]>([]);
  const meRef = useRef<Participant | null>(null);

  participantsRef.current = participants;
  meRef.current = me;
  localScreenRef.current = localScreenStream;
  localCamRef.current = localCamStream;
  localMicRef.current = localMicStream;

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 4200);
  }

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (ambientOn) soundEngine.setAmbient(true, theme);
  }, [theme, ambientOn]);

  useEffect(() => {
    if (!capabilities.canUserMedia) return;
    let active = true;
    const refreshCameras = async () => {
      const inv = await getCameraInventory();
      if (!active) return;
      cameraDevicesRef.current = inv.devices;
      setHasMultipleCameras(inv.hasMultiple);
    };
    void refreshCameras();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshCameras);
    return () => {
      active = false;
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshCameras);
    };
  }, [capabilities.canUserMedia]);

  // Keyboard shortcut: press "m" outside inputs to mute/unmute microphone
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (!target || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key.toLowerCase() === 'm' && room && capabilities.canUserMedia) {
        void toggleCameraOrMic('mic');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Boot sequence: fetch ICE config + attempt session restore with splash screen
  useEffect(() => {
    let active = true;
    const minSplash = new Promise((res) => setTimeout(res, 550));
    const icePromise = fetchIceConfig()
      .then((cfg) => {
        iceRef.current = cfg.iceServers.map((s) => ({
          urls: s.urls,
          username: s.username,
          credential: s.credential,
        }));
      })
      .catch(() => { /* keep default Google STUN */ });

    const saved = sessionStorage.getItem(SESSION_KEY);
    const restorePromise = saved
      ? reconnectSession(saved).then((res) => { if (active) applySession(res); }).catch(() => sessionStorage.removeItem(SESSION_KEY))
      : Promise.resolve();

    void Promise.all([minSplash, icePromise, restorePromise]).finally(() => {
      if (active) setBooting(false);
    });
    return () => { active = false; };
  }, []);

  function applySession(res: SessionResponse) {
    sessionStorage.setItem(SESSION_KEY, res.sessionToken);
    setSessionToken(res.sessionToken);
    setRoom(res.room);
    setTheme(res.room.theme);
    setMe(res.participant);
    setParticipants(res.participants);
    setPendingParticipants(res.pendingParticipants);
    setMessages(res.recentMessages);
    setPlaylist(res.playlist);
    setPolls(res.polls);
  }

  function cleanupAllMedia() {
    localScreenRef.current?.getTracks().forEach((t) => t.stop());
    localCamRef.current?.getTracks().forEach((t) => t.stop());
    localMicRef.current?.getTracks().forEach((t) => t.stop());
    screenPeersRef.current.forEach((pc) => pc.close());
    callPeersRef.current.forEach((pc) => pc.close());
    screenPeersRef.current.clear();
    callPeersRef.current.clear();
    setLocalScreenStream(null);
    setRemoteScreenStream(null);
    setLocalCamStream(null);
    setLocalMicStream(null);
    setRemoteCamStreams({});
    setCamEnabled(false);
    setMicEnabled(false);
  }

  function resetToLanding(reason?: string) {
    cleanupAllMedia();
    void hubRef.current?.stop();
    hubRef.current = null;
    sessionStorage.removeItem(SESSION_KEY);
    setSessionToken(null);
    setRoom(null);
    setMe(null);
    setGameState(null);
    setStrokes([]);
    setHostReconnectNotice(null);
    if (reason) showToast(reason);
  }

  useEffect(() => {
    if (!sessionToken || !room) return;

    const conn = new HubConnectionBuilder()
      .withUrl(getHubUrl(), { withCredentials: true })
      .withAutomaticReconnect([0, 1500, 3000, 5000, 10000])
      .configureLogging(LogLevel.Warning)
      .build();

    conn.on('AuthFailed', (err: string) => resetToLanding(err));
    conn.on('ActionError', (err: string) => showToast(err));

    conn.on('ParticipantsUpdated', (data: { approved: Participant[]; pending: Participant[] }) => {
      setParticipants(data.approved);
      setPendingParticipants(data.pending);
      const updatedSelf = data.approved.find((p) => p.participantId === meRef.current?.participantId);
      if (updatedSelf) setMe(updatedSelf);
    });

    conn.on('ApprovedFromWaitingRoom', async () => {
      showToast('The host approved your request. Welcome to the room.');
      const res = await reconnectSession(sessionToken);
      applySession(res);
    });

    conn.on('RemovedFromRoom', (data: { action: string }) => resetToLanding(`You were ${data.action.toLowerCase()} from the room.`));
    conn.on('RoomEnded', (data: { reason?: string }) => resetToLanding(data.reason || 'Room ended.'));

    conn.on('HostDisconnected', (data: { graceSeconds: number }) => {
      setHostReconnectNotice(`Host disconnected — waiting up to ${data.graceSeconds}s for reconnection.`);
    });

    conn.on('HostReconnected', () => {
      setHostReconnectNotice(null);
      showToast('Host reconnected.');
    });

    conn.on('ThemeChanged', (nextTheme: RoomTheme) => {
      setTheme(nextTheme);
      setRoom((r) => (r ? { ...r, theme: nextTheme } : r));
    });

    conn.on('RoomModeChanged', (data: { mode: RoomMode; gameType?: GameKey }) => {
      setRoom((r) => (r ? { ...r, currentMode: data.mode, activeGameType: data.gameType ?? r.activeGameType } : r));
      setMobileView('stage');
      if (data.mode === 'Theatre') showToast('Switching everyone to the Theatre.');
      if (data.mode === 'Game') showToast('Moving everyone into the game session.');
    });

    conn.on('RoomLockChanged', (isLocked: boolean) => setRoom((r) => (r ? { ...r, isLocked } : r)));
    conn.on('ScreenShareStarted', () => setRoom((r) => (r ? { ...r, isScreenSharing: true, currentMode: 'Theatre' } : r)));
    conn.on('ScreenShareStopped', () => {
      setRoom((r) => (r ? { ...r, isScreenSharing: false } : r));
      screenPeersRef.current.forEach((pc) => pc.close());
      screenPeersRef.current.clear();
      setRemoteScreenStream(null);
    });

    conn.on('HostMuteStateChanged', (data: { isMutedByHost: boolean; canUnmute: boolean }) => {
      setMe((prev) => (prev ? { ...prev, isMutedByHost: data.isMutedByHost, canUnmute: data.canUnmute } : prev));
      if (data.isMutedByHost) {
        releaseLocalCallKind('mic');
        showToast('The host muted your microphone.');
      } else {
        showToast('The host permitted you to unmute.');
      }
    });

    conn.on('ChatMessageReceived', (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
      if (msg.participantId !== meRef.current?.participantId) soundEngine.playPop();
    });

    conn.on('MessageReactionsUpdated', (data: { messageId: string; reactions: Record<string, string[]> }) => {
      setMessages((prev) => prev.map((m) => (m.messageId === data.messageId ? { ...m, reactions: data.reactions } : m)));
    });

    conn.on('SurpriseRevealed', (data: { messageId: string }) => {
      setMessages((prev) => prev.map((m) => (m.messageId === data.messageId ? { ...m, isRevealed: true } : m)));
      soundEngine.playWinFanfare();
    });

    conn.on('ReactionOverlay', (item: ReactionOverlayItem) => {
      setOverlays((prev) => [...prev, item]);
      soundEngine.playPop();
      setTimeout(() => setOverlays((prev) => prev.filter((o) => o.id !== item.id)), 2700);
    });

    conn.on('UserTyping', (data: { displayName: string; isTyping: boolean }) => {
      setTypingUsers((prev) =>
        data.isTyping
          ? prev.includes(data.displayName) ? prev : [...prev, data.displayName]
          : prev.filter((u) => u !== data.displayName)
      );
    });

    conn.on('WhiteboardSynced', (list: DrawStroke[]) => setStrokes(list));
    conn.on('WhiteboardStrokeAdded', (stroke: DrawStroke) => setStrokes((prev) => [...prev, stroke]));
    conn.on('WhiteboardCleared', () => setStrokes([]));
    conn.on('PlaylistUpdated', (list: PlaylistItem[]) => setPlaylist(list));
    conn.on('PollsUpdated', (list: Poll[]) => setPolls(list));

    conn.on('GameStateUpdated', (state: AnyGameState) => {
      setGameState(state);
      soundEngine.playCard();
      if ('phase' in state && state.phase === 'RoundOver') soundEngine.playWinFanfare();
      if ('winnerName' in state && state.winnerName && state.gameType === 'tictactoe') soundEngine.playWinFanfare();
    });

    conn.on('RouletteSpun', (ev: RouletteSpinEvent) => {
      setRouletteResult(ev);
      soundEngine.playPop();
      showToast(`Roulette landed on ${ev.pickedGame.toUpperCase()}!`);
    });

    conn.on('ChallengeUpdated', (ch: RoomChallenge) => setActiveChallenge(ch));
    conn.on('DateNightUpdated', (dn: DateNightActivity) => {
      setActiveDateNight(dn);
      showToast(`Virtual Date Night: ${dn.title}`);
    });
    conn.on('AchievementsUpdated', (map: Record<string, string[]>) => setAchievements(map));
    conn.on('ScheduledSecretsUpdated', (list: ScheduledSecretInfo[]) => setScheduledSecrets(list));
    conn.on('CelebrationTriggered', (ev: CelebrationEvent) => {
      setCelebration(ev);
      soundEngine.playWinFanfare();
      setTimeout(() => setCelebration((cur) => (cur?.title === ev.title && cur?.subtitle === ev.subtitle ? null : cur)), 3400);
    });

    conn.on('PeerJoined', async (data: { participantId: string }) => {
      if (meRef.current?.isHost && localScreenRef.current) {
        await createAndSendOffer(conn, data.participantId, localScreenRef.current, 'screen');
      }
      if (localMicRef.current || localCamRef.current) {
        await syncCallPeerOffer(conn, data.participantId);
      }
    });

    conn.on('PeerLeft', (data: { participantId: string }) => {
      screenPeersRef.current.get(data.participantId)?.close();
      screenPeersRef.current.delete(data.participantId);
      callPeersRef.current.get(data.participantId)?.close();
      callPeersRef.current.delete(data.participantId);
      setRemoteCamStreams((prev) => {
        const copy = { ...prev };
        delete copy[data.participantId];
        return copy;
      });
    });

    conn.on('ReceiveRtcSignal', async (sig: { fromParticipantId: string; signalType: string; payloadJson: string; channel: 'screen' | 'call' }) => {
      const map = sig.channel === 'screen' ? screenPeersRef.current : callPeersRef.current;
      let pc = map.get(sig.fromParticipantId);
      if (!pc) {
        pc = buildPeerConnection(conn, sig.fromParticipantId, sig.channel);
        map.set(sig.fromParticipantId, pc);
      }

      const payload = JSON.parse(sig.payloadJson);
      if (sig.signalType === 'offer') {
        const tunedOffer: RTCSessionDescriptionInit = sig.channel === 'screen'
          ? { ...payload, sdp: payload?.sdp ? preferHighQualityStereoOpus(payload.sdp) : payload?.sdp }
          : payload;
        await pc.setRemoteDescription(new RTCSessionDescription(tunedOffer));
        if (sig.channel === 'call') {
          attachActiveLocalCallTracks(pc);
        }
        const answer = await pc.createAnswer();
        const tunedAnswer: RTCSessionDescriptionInit = sig.channel === 'screen'
          ? { type: answer.type, sdp: answer.sdp ? preferHighQualityStereoOpus(answer.sdp) : answer.sdp }
          : { type: answer.type, sdp: answer.sdp };
        await pc.setLocalDescription(tunedAnswer);
        if (sig.channel === 'screen') {
          await applyHighBitrateAudioSender(pc);
        }
        await conn.invoke('SendRtcSignal', sig.fromParticipantId, 'answer', JSON.stringify(tunedAnswer), sig.channel);
      } else if (sig.signalType === 'answer') {
        const tunedAnswer: RTCSessionDescriptionInit = sig.channel === 'screen'
          ? { ...payload, sdp: payload?.sdp ? preferHighQualityStereoOpus(payload.sdp) : payload?.sdp }
          : payload;
        await pc.setRemoteDescription(new RTCSessionDescription(tunedAnswer));
        if (sig.channel === 'screen') {
          await applyHighBitrateAudioSender(pc);
        }
      } else if (sig.signalType === 'ice' && payload) {
        try { await pc.addIceCandidate(new RTCIceCandidate(payload)); } catch { /* ignore late ICE */ }
      }
    });

    conn.onreconnected(() => void conn.invoke('AuthenticateAndJoin', sessionToken));

    hubRef.current = conn;
    void conn.start()
      .then(() => conn.invoke('AuthenticateAndJoin', sessionToken))
      .catch(() => showToast('Unable to connect to live server. Retrying.'));

    return () => { void conn.stop(); };
  }, [sessionToken, room?.roomId]);

  function buildPeerConnection(conn: HubConnection, peerId: string, channel: 'screen' | 'call'): RTCPeerConnection {
    const pc = new RTCPeerConnection({ iceServers: iceRef.current });
    pc.onicecandidate = (e) => {
      if (e.candidate) void conn.invoke('SendRtcSignal', peerId, 'ice', JSON.stringify(e.candidate), channel);
    };
    pc.ontrack = (e) => {
      const incomingTrack = e.track;
      if (channel === 'screen') {
        const [stream] = e.streams;
        if (stream) setRemoteScreenStream(stream);
        else {
          setRemoteScreenStream((prev) => {
            const tracks = prev ? prev.getTracks().filter((t) => t.id !== incomingTrack.id && t.readyState === 'live') : [];
            return new MediaStream([...tracks, incomingTrack]);
          });
        }
        return;
      }

      // Keep remote call tracks cleanly merged per peer without duplicate track IDs
      const syncRemoteTrack = () => {
        setRemoteCamStreams((prev) => {
          const existing = prev[peerId];
          const liveTracks = existing
            ? existing.getTracks().filter((t) => t.id !== incomingTrack.id && t.readyState === 'live')
            : [];
          if (incomingTrack.readyState === 'live') {
            liveTracks.push(incomingTrack);
          }
          if (liveTracks.length === 0) {
            const copy = { ...prev };
            delete copy[peerId];
            return copy;
          }
          return { ...prev, [peerId]: new MediaStream(liveTracks) };
        });
      };

      incomingTrack.onended = syncRemoteTrack;
      incomingTrack.onmute = syncRemoteTrack;
      incomingTrack.onunmute = syncRemoteTrack;
      syncRemoteTrack();
    };
    return pc;
  }

  function attachActiveLocalCallTracks(pc: RTCPeerConnection) {
    const localTracks = [
      ...(localMicRef.current?.getAudioTracks() ?? []),
      ...(localCamRef.current?.getVideoTracks() ?? []),
    ].filter((t) => t.readyState === 'live');

    for (const track of localTracks) {
      if (!pc.getSenders().some((s) => s.track === track)) {
        const sourceStream = track.kind === 'audio' ? localMicRef.current! : localCamRef.current!;
        pc.addTrack(track, sourceStream);
      }
    }
  }

  async function syncCallPeerOffer(conn: HubConnection, peerId: string) {
    let pc = callPeersRef.current.get(peerId);
    if (!pc) {
      pc = buildPeerConnection(conn, peerId, 'call');
      callPeersRef.current.set(peerId, pc);
    }
    attachActiveLocalCallTracks(pc);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await conn.invoke('SendRtcSignal', peerId, 'offer', JSON.stringify(offer), 'call');
  }

  function releaseLocalCallKind(kind: 'mic' | 'cam') {
    const targetRef = kind === 'mic' ? localMicRef : localCamRef;
    const trackKind = kind === 'mic' ? 'audio' : 'video';
    const current = targetRef.current;

    if (current) {
      current.getTracks().forEach((t) => t.stop());
    }
    targetRef.current = null;
    if (kind === 'mic') {
      setLocalMicStream(null);
      setMicEnabled(false);
    } else {
      setLocalCamStream(null);
      setCamEnabled(false);
    }

    const activeHub = hubRef.current;
    callPeersRef.current.forEach((pc, peerId) => {
      let removed = false;
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind === trackKind) {
          try {
            pc.removeTrack(sender);
            removed = true;
          } catch {
            // Ignore closed peer connection
          }
        }
      }
      if (removed && activeHub) {
        // Renegotiate so the remote peer drops the stopped track cleanly
        void pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => activeHub.invoke('SendRtcSignal', peerId, 'offer', JSON.stringify(offer), 'call'))
          .catch(() => { /* peer may already be closing */ });
      }
    });
  }

  async function createAndSendOffer(conn: HubConnection, peerId: string, stream: MediaStream, channel: 'screen' | 'call') {
    const map = channel === 'screen' ? screenPeersRef.current : callPeersRef.current;
    map.get(peerId)?.close();
    const pc = buildPeerConnection(conn, peerId, channel);
    map.set(peerId, pc);
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    const offer = await pc.createOffer();
    const tunedOffer: RTCSessionDescriptionInit = channel === 'screen'
      ? { type: offer.type, sdp: offer.sdp ? preferHighQualityStereoOpus(offer.sdp) : offer.sdp }
      : { type: offer.type, sdp: offer.sdp };
    await pc.setLocalDescription(tunedOffer);
    if (channel === 'screen') {
      await applyHighBitrateAudioSender(pc);
    }
    await conn.invoke('SendRtcSignal', peerId, 'offer', JSON.stringify(tunedOffer), channel);
  }

  async function startScreenShare() {
    if (!hubRef.current || !me?.isHost || !capabilities.canScreenShare) return;
    try {
      const heightMap = { '1080p': 1080, '720p': 720, '480p': 480 };
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { height: { ideal: heightMap[qualityPreset] }, frameRate: { ideal: capabilities.isLowEndDevice ? 24 : 30 } },
        audio: RAW_STEREO_AUDIO_CONSTRAINTS,
      });
      applyRawMusicTrackHints(stream);
      setLocalScreenStream(stream);
      stream.getVideoTracks()[0]?.addEventListener('ended', () => void stopScreenShare());
      await hubRef.current.invoke('StartScreenShare');
      for (const p of participantsRef.current) {
        if (p.participantId !== me.participantId) {
          await createAndSendOffer(hubRef.current, p.participantId, stream, 'screen');
        }
      }
    } catch {
      showToast('Screen share cancelled or permission denied.');
    }
  }

  async function stopScreenShare() {
    localScreenRef.current?.getTracks().forEach((t) => t.stop());
    setLocalScreenStream(null);
    screenPeersRef.current.forEach((pc) => pc.close());
    screenPeersRef.current.clear();
    await hubRef.current?.invoke('StopScreenShare');
  }

  async function toggleCameraOrMic(kind: 'cam' | 'mic') {
    if (!hubRef.current || !me || !capabilities.canUserMedia) return;

    if (kind === 'mic') {
      if (me.isMutedByHost && !me.canUnmute) {
        showToast('The host has muted your microphone.');
        return;
      }
      if (localMicRef.current) {
        releaseLocalCallKind('mic');
        return;
      }
      try {
        // Request ONLY microphone access with echo cancellation enabled
        const micStream = await navigator.mediaDevices.getUserMedia({
          audio: MIC_VOICE_AUDIO_CONSTRAINTS,
          video: false,
        });
        applyVoiceMicTrackHints(micStream);
        localMicRef.current = micStream;
        setLocalMicStream(micStream);
        setMicEnabled(true);

        micStream.getAudioTracks()[0]?.addEventListener('ended', () => {
          releaseLocalCallKind('mic');
        });

        for (const p of participantsRef.current) {
          if (p.participantId !== me.participantId) {
            await syncCallPeerOffer(hubRef.current, p.participantId);
          }
        }
      } catch {
        showToast('Microphone permission denied or unavailable.');
      }
      return;
    }

    // Camera toggle — completely independent from microphone
    if (localCamRef.current) {
      releaseLocalCallKind('cam');
      return;
    }
    try {
      // Request ONLY camera access — never prompts for microphone
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: capabilities.isLowEndDevice ? 320 : 480 },
          height: { ideal: capabilities.isLowEndDevice ? 240 : 360 },
        },
        audio: false,
      });
      localCamRef.current = camStream;
      setLocalCamStream(camStream);
      setCamEnabled(true);

      const initialTrack = camStream.getVideoTracks()[0];
      if (initialTrack) {
        setFacingMode(detectTrackFacing(initialTrack, facingMode));
        initialTrack.addEventListener('ended', () => {
          // Ignore ended events fired manually during a front/rear camera switch
          if (!cameraSwitchBusyRef.current) {
            releaseLocalCallKind('cam');
          }
        });
      }

      // Re-enumerate cameras now that camera permission is granted (labels & full count become visible)
      void getCameraInventory().then((inv) => {
        cameraDevicesRef.current = inv.devices;
        setHasMultipleCameras(inv.hasMultiple);
      });

      for (const p of participantsRef.current) {
        if (p.participantId !== me.participantId) {
          await syncCallPeerOffer(hubRef.current, p.participantId);
        }
      }
    } catch {
      showToast('Camera permission denied or unavailable.');
    }
  }

  // Bidirectional front/rear camera switch on mobile, tablet & multi-cam devices.
  // Uses RTCRtpSender.replaceTrack so active calls & audio are never interrupted.
  async function switchCameraFacing() {
    if (!capabilities.canUserMedia || !localCamRef.current || cameraSwitchBusyRef.current) return;

    cameraSwitchBusyRef.current = true;
    setIsSwitchingCamera(true);

    const prevStream = localCamRef.current;
    const prevTrack = prevStream.getVideoTracks()[0];
    const prevSettings = prevTrack?.getSettings?.();
    const prevDeviceId = prevSettings?.deviceId;
    const prevFacing = prevTrack ? detectTrackFacing(prevTrack, facingMode) : facingMode;
    const nextFacing: CameraFacing = prevFacing === 'user' ? 'environment' : 'user';
    const width = capabilities.isLowEndDevice ? 320 : 480;
    const height = capabilities.isLowEndDevice ? 240 : 360;

    try {
      // Refresh device list so USB/virtual/mobile lenses are up to date
      const inv = await getCameraInventory();
      cameraDevicesRef.current = inv.devices;
      setHasMultipleCameras(inv.hasMultiple);

      const targetDeviceId = pickNextCameraDeviceId(inv.devices, prevDeviceId, nextFacing);
      let nextStream: MediaStream | null = null;

      // Attempt 1: Seamless swap (open new lens while keeping old lens live)
      try {
        nextStream = await acquireCameraStream({
          desiredFacing: nextFacing,
          targetDeviceId,
          width,
          height,
        });
      } catch {
        // Attempt 2: Many Android/iOS devices lock camera hardware to 1 active stream.
        // Stop ONLY the video track (microphone & audio senders stay untouched!) and retry.
        prevStream.getVideoTracks().forEach((t) => t.stop());
        nextStream = await acquireCameraStream({
          desiredFacing: nextFacing,
          targetDeviceId,
          width,
          height,
        });
      }

      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) throw new Error('No video track returned.');

      // Replace the outgoing video track on every active peer connection with zero renegotiation.
      for (const pc of callPeersRef.current.values()) {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video' || (s.track === null && pc.getTransceivers().some((tr) => tr.sender === s && tr.receiver.track?.kind === 'video')));
        if (videoSender) {
          await videoSender.replaceTrack(newTrack);
        }
      }

      // Stop previous video track(s) if they weren't already stopped in Attempt 2
      prevStream.getVideoTracks().forEach((t) => {
        if (t !== newTrack && t.readyState === 'live') t.stop();
      });

      const resolvedFacing = detectTrackFacing(newTrack, nextFacing);
      localCamRef.current = nextStream;
      setLocalCamStream(nextStream);
      setFacingMode(resolvedFacing);
      newTrack.addEventListener('ended', () => {
        if (!cameraSwitchBusyRef.current) {
          releaseLocalCallKind('cam');
        }
      });
      showToast(resolvedFacing === 'environment' ? 'Switched to rear camera.' : 'Switched to front camera.');
    } catch {
      // If Attempt 2 stopped the previous track, attempt to restore the previous camera gracefully
      if (prevTrack && prevTrack.readyState !== 'live') {
        try {
          const restored = await acquireCameraStream({
            desiredFacing: prevFacing,
            targetDeviceId: prevDeviceId ?? null,
            width,
            height,
          });
          const restoredTrack = restored.getVideoTracks()[0];
          if (restoredTrack) {
            for (const pc of callPeersRef.current.values()) {
              const videoSender = pc.getSenders().find((s) => s.track?.kind === 'video');
              if (videoSender) await videoSender.replaceTrack(restoredTrack);
            }
            localCamRef.current = restored;
            setLocalCamStream(restored);
            restoredTrack.addEventListener('ended', () => {
              if (!cameraSwitchBusyRef.current) releaseLocalCallKind('cam');
            });
          }
        } catch {
          releaseLocalCallKind('cam');
        }
      }
      showToast('Unable to switch camera on this device.');
    } finally {
      cameraSwitchBusyRef.current = false;
      setIsSwitchingCamera(false);
    }
  }

  function copyInviteLink() {
    if (!room) return;
    const url = `${window.location.origin}/?invite=${encodeURIComponent(room.inviteToken)}`;
    void navigator.clipboard.writeText(url);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
    showToast('Invite link copied.');
  }

  if (booting) {
    return <SplashScreen />;
  }

  if (!room || !me) {
    return (
      <>
        <div className="ambient-overlay" />
        <LandingPage onSessionReady={applySession} theme={theme} onThemePreview={setTheme} />
      </>
    );
  }

  if (me.status === 'Pending') {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="surface-card animate-in" style={{ padding: 36, maxWidth: 440, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <BrandMark size={52} />
          <h2 style={{ fontSize: '1.65rem' }}>Waiting for Host</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            You are in the waiting room for <strong>{room.roomName}</strong>. The host will admit you shortly.
          </p>
          <button type="button" className="btn btn-danger" onClick={() => resetToLanding()}>Leave Waiting Room</button>
        </div>
      </div>
    );
  }

  const hub = hubRef.current;

  return (
    <div className="room-shell">
      <div className="ambient-overlay" />

      <header className="room-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <BrandMark size={32} />
          <div style={{ minWidth: 0 }}>
            <div className="font-display" style={{ fontWeight: 700, fontSize: '1.02rem', lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {room.roomName}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{room.roomCode}</span>
              <button type="button" onClick={copyInviteLink} className="pill" style={{ cursor: 'pointer', padding: '1px 8px', fontSize: '0.68rem' }}>
                {copiedInvite ? <Check size={11} /> : <Copy size={11} />} {copiedInvite ? 'Copied' : 'Invite'}
              </button>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className={`btn btn-sm ${room.currentMode === 'Lounge' ? 'btn-primary' : ''}`} disabled={!me.isHost && room.currentMode !== 'Lounge'} onClick={() => { if (me.isHost) void hub?.invoke('SetRoomMode', 'Lounge'); setMobileView('stage'); }}>
            <Sparkles size={14} /> Lounge
          </button>
          <button type="button" className={`btn btn-sm ${room.currentMode === 'Theatre' ? 'btn-primary' : ''}`} disabled={!me.isHost && room.currentMode !== 'Theatre'} onClick={() => { if (me.isHost) void hub?.invoke('SetRoomMode', 'Theatre'); setMobileView('stage'); }}>
            <Film size={14} /> Theatre
          </button>
          <button type="button" className={`btn btn-sm ${room.currentMode === 'Game' ? 'btn-primary' : ''}`} disabled={!me.isHost && room.currentMode !== 'Game'} onClick={() => { if (me.isHost) void hub?.invoke('SetRoomMode', 'Game'); setMobileView('stage'); }}>
            <Gamepad2 size={14} /> Games
          </button>
        </div>

        <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
          {capabilities.canUserMedia && (
            <>
              <button type="button" className={`btn btn-sm ${micEnabled ? 'btn-primary' : ''}`} onClick={() => void toggleCameraOrMic('mic')} title="Toggle Microphone (M)" aria-label="Toggle Microphone">
                {micEnabled ? <Mic size={14} /> : <MicOff size={14} />}
              </button>
              <button type="button" className={`btn btn-sm ${camEnabled ? 'btn-primary' : ''}`} onClick={() => void toggleCameraOrMic('cam')} title="Toggle Camera" aria-label="Toggle Camera">
                {camEnabled ? <Video size={14} /> : <VideoOff size={14} />}
              </button>
              {camEnabled && hasMultipleCameras && (
                <button type="button" className="btn btn-sm" disabled={isSwitchingCamera} onClick={() => void switchCameraFacing()} title={facingMode === 'environment' ? 'Switch to front camera' : 'Switch to rear camera'} aria-label="Switch Camera">
                  <SwitchCamera size={14} />
                </button>
              )}
            </>
          )}
          <button type="button" className={`btn btn-sm ${ambientOn ? 'btn-primary' : ''}`} onClick={() => { const n = !ambientOn; setAmbientOn(n); soundEngine.setAmbient(n, theme); }} title="Ambient Soundscape" aria-label="Toggle Ambient Sound">
            <Music size={14} />
          </button>
          <button type="button" className="btn btn-sm" onClick={() => { const n = !sfxOn; setSfxOn(n); soundEngine.setSfxEnabled(n); }} title="Sound Effects" aria-label="Toggle Sound Effects">
            {sfxOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
          {me.isHost && (
            <button type="button" className={`btn btn-sm ${room.isLocked ? 'btn-danger' : ''}`} onClick={() => void hub?.invoke('SetRoomLock', !room.isLocked)} title={room.isLocked ? 'Unlock room' : 'Lock room'} aria-label="Toggle Room Lock">
              {room.isLocked ? <Lock size={14} /> : <Unlock size={14} />}
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => {
              const method = me.isHost ? 'EndRoom' : 'LeaveRoom';
              const activeHub = hubRef.current;
              if (activeHub) {
                void activeHub.invoke(method).catch(() => { /* connection closing */ }).finally(() => resetToLanding());
              } else {
                resetToLanding();
              }
            }}
          >
            {me.isHost ? <Power size={14} /> : <LogOut size={14} />} {me.isHost ? 'End' : 'Leave'}
          </button>
        </div>
      </header>

      {/* Dedicated Video Call Dock — always accessible across Lounge, Theatre, Chat, and Games */}
      <VideoCallDock
        participants={participants}
        myParticipant={me}
        localCamStream={localCamStream}
        localMicStream={localMicStream}
        remoteCamStreams={remoteCamStreams}
        camEnabled={camEnabled}
        micEnabled={micEnabled}
        canUserMedia={capabilities.canUserMedia}
        canFullscreen={capabilities.canFullscreen}
        onToggleCam={() => void toggleCameraOrMic('cam')}
        onToggleMic={() => void toggleCameraOrMic('mic')}
        onSwitchCamera={() => void switchCameraFacing()}
        canSwitchCamera={hasMultipleCameras}
        isSwitchingCamera={isSwitchingCamera}
        facingMode={facingMode}
      />

      <main className="room-main-grid" data-mobile-view={mobileView}>
        <section className="stage-scroll">
          {hostReconnectNotice && (
            <div className="surface-soft" style={{ padding: '10px 14px', borderColor: 'var(--accent)', color: 'var(--accent)', fontSize: '0.88rem' }}>
              {hostReconnectNotice}
            </div>
          )}

          {room.currentMode === 'Theatre' && (
            <TheatreView
              isHost={me.isHost}
              isScreenSharing={room.isScreenSharing}
              localScreenStream={localScreenStream}
              remoteScreenStream={remoteScreenStream}
              viewerCount={participants.length}
              qualityPreset={qualityPreset}
              capabilities={capabilities}
              onQualityChange={setQualityPreset}
              onStartShare={() => void startScreenShare()}
              onStopShare={() => void stopScreenShare()}
            />
          )}

          {room.currentMode === 'Game' && (
            <GameArcade
              isHost={me.isHost}
              myId={me.participantId}
              gameState={gameState}
              strokes={strokes}
              rouletteResult={rouletteResult}
              onSpinRoulette={() => void hub?.invoke('SpinGameRoulette')}
              onLaunchGame={(k) => void hub?.invoke('LaunchGame', k)}
              onGameAction={(a, pA, pB) => void hub?.invoke('GameAction', a, pA ?? null, pB ?? null)}
              onAddStroke={(s) => {
                setStrokes((prev) => [...prev, s]);
                void hub?.invoke('AddWhiteboardStroke', s);
              }}
              onClearBoard={() => void hub?.invoke('ClearWhiteboard')}
              onUndoBoard={() => void hub?.invoke('UndoWhiteboard')}
            />
          )}

          {room.currentMode === 'Lounge' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="surface-card animate-in" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h2 style={{ fontSize: '1.5rem' }}>Social Lounge</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginTop: 3 }}>
                      Different places. One universe. Sketch together, swap songs, or launch Theatre or Games.
                    </p>
                  </div>
                  <span className="pill pill-accent">{participants.length} online</span>
                </div>

                {me.isHost && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {THEME_OPTIONS.map((t) => (
                      <button key={t.key} type="button" className={`btn btn-sm ${theme === t.key ? 'btn-primary' : ''}`} onClick={() => void hub?.invoke('SetTheme', t.key)}>
                        <IconGlyph name={t.key} size={13} /> {t.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Synchronized Virtual Date Nights */}
                <div className="surface-soft" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Heart size={16} color="var(--accent)" />
                    <span style={{ fontSize: '0.74rem', color: 'var(--accent)', fontWeight: 700, letterSpacing: '0.04em' }}>SYNCHRONIZED VIRTUAL DATE NIGHT</span>
                  </div>
                  {activeDateNight && (
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                      <strong>{activeDateNight.title}</strong> — {activeDateNight.description}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {DATE_NIGHT_ACTIVITIES.map((dn) => (
                      <button
                        key={dn.id}
                        type="button"
                        disabled={!me.isHost}
                        className={`btn btn-sm ${activeDateNight?.id === dn.id ? 'btn-primary' : ''}`}
                        onClick={() => void hub?.invoke('SetDateNightActivity', dn.id, dn.title, dn.description, dn.suggestedTheme)}
                      >
                        {dn.title}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Customizable Couple / Group Challenge */}
                <div className="surface-soft" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Target size={16} color="var(--accent)" />
                      <span style={{ fontSize: '0.74rem', color: 'var(--accent)', fontWeight: 700, letterSpacing: '0.04em' }}>COUPLE / GROUP CHALLENGE</span>
                    </div>
                    {activeChallenge && (
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => void hub?.invoke('CompleteChallenge')}>
                        <CheckCircle2 size={13} /> Mark Complete (+{activeChallenge.points} pts)
                      </button>
                    )}
                  </div>
                  {activeChallenge && (
                    <div style={{ fontSize: '0.88rem' }}>
                      <strong>{activeChallenge.title}</strong> ({activeChallenge.category}) — {activeChallenge.description}
                      {activeChallenge.completedBy.length > 0 && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--success)', marginTop: 4 }}>
                          Completed by: {activeChallenge.completedBy.join(', ')}
                        </div>
                      )}
                    </div>
                  )}
                  <form
                    style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!customChallengeTitle.trim()) return;
                      void hub?.invoke('SetRoomChallenge', customChallengeTitle.trim(), customChallengeDesc.trim(), customChallengeCat, 50);
                      setCustomChallengeTitle('');
                      setCustomChallengeDesc('');
                    }}
                  >
                    <input className="input" style={{ flex: '1 1 160px', minHeight: 36, padding: '6px 10px' }} placeholder="Custom challenge title..." value={customChallengeTitle} onChange={(e) => setCustomChallengeTitle(e.target.value)} />
                    <input className="input" style={{ flex: '1 1 180px', minHeight: 36, padding: '6px 10px' }} placeholder="Short description (optional)" value={customChallengeDesc} onChange={(e) => setCustomChallengeDesc(e.target.value)} />
                    <select className="input" style={{ width: 100, minHeight: 36, padding: '6px 8px' }} value={customChallengeCat} onChange={(e) => setCustomChallengeCat(e.target.value as 'couple' | 'group' | 'surprise')}>
                      <option value="group">Group</option>
                      <option value="couple">Couple</option>
                      <option value="surprise">Surprise</option>
                    </select>
                    <button type="submit" className="btn btn-sm">Set</button>
                  </form>
                </div>
              </div>

              <WhiteboardPanel
                strokes={strokes}
                onAddStroke={(s) => {
                  setStrokes((prev) => [...prev, s]);
                  void hub?.invoke('AddWhiteboardStroke', s);
                }}
                onClear={() => void hub?.invoke('ClearWhiteboard')}
                onUndo={() => void hub?.invoke('UndoWhiteboard')}
              />
            </div>
          )}
        </section>

        <ChatSidebar
          myId={me.participantId}
          isHost={me.isHost}
          messages={messages}
          participants={participants}
          pendingParticipants={pendingParticipants}
          playlist={playlist}
          polls={polls}
          typingUsers={typingUsers}
          achievements={achievements}
          scheduledSecrets={scheduledSecrets}
          activeTab={sidebarTab}
          onTabChange={setSidebarTab}
          onSendChat={(content, type, mediaRef, replyId, replySnippet) =>
            void hub?.invoke('SendChatMessage', content, type ?? 'Text', mediaRef ?? null, replyId ?? null, replySnippet ?? null)
          }
          onSendScheduledSecret={(content, delaySeconds) =>
            void hub?.invoke('SendScheduledSecret', content, delaySeconds)
          }
          onTyping={(t) => void hub?.invoke('SendTyping', t)}
          onToggleReaction={(id, em) => void hub?.invoke('ToggleMessageReaction', id, em)}
          onSendOverlay={(em) => void hub?.invoke('SendReactionOverlay', em)}
          onRevealSurprise={(id) => void hub?.invoke('RevealSurpriseMessage', id)}
          onAddPlaylist={(title, url, kind) => void hub?.invoke('AddPlaylistItem', title, url, kind)}
          onUpvotePlaylist={(id) => void hub?.invoke('UpvotePlaylistItem', id)}
          onSetCurrentPlaylist={(id) => void hub?.invoke('SetCurrentPlaylistItem', id)}
          onRemovePlaylist={(id) => void hub?.invoke('RemovePlaylistItem', id)}
          onCreatePoll={(q, opts) => void hub?.invoke('CreatePoll', q, opts)}
          onVotePoll={(id, idx) => void hub?.invoke('VotePoll', id, idx)}
          onClosePoll={(id) => void hub?.invoke('ClosePoll', id)}
          onModerate={(targetId, action) => void hub?.invoke('ModerateParticipant', targetId, action, null)}
        />
      </main>

      {/* Dedicated Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Room navigation">
        <button type="button" className="mobile-nav-btn" data-active={mobileView === 'stage'} onClick={() => setMobileView('stage')}>
          <Layers size={18} strokeWidth={1.75} />
          <span>Stage</span>
        </button>
        <button type="button" className="mobile-nav-btn" data-active={mobileView === 'sidebar' && sidebarTab === 'chat'} onClick={() => { setSidebarTab('chat'); setMobileView('sidebar'); }}>
          <MessageSquare size={18} strokeWidth={1.75} />
          <span>Chat</span>
        </button>
        <button type="button" className="mobile-nav-btn" data-active={mobileView === 'sidebar' && sidebarTab === 'playlist'} onClick={() => { setSidebarTab('playlist'); setMobileView('sidebar'); }}>
          <ListMusic size={18} strokeWidth={1.75} />
          <span>Queue</span>
        </button>
        <button type="button" className="mobile-nav-btn" data-active={mobileView === 'sidebar' && sidebarTab === 'polls'} onClick={() => { setSidebarTab('polls'); setMobileView('sidebar'); }}>
          <BarChart3 size={18} strokeWidth={1.75} />
          <span>Polls</span>
        </button>
        <button type="button" className="mobile-nav-btn" data-active={mobileView === 'sidebar' && sidebarTab === 'people'} onClick={() => { setSidebarTab('people'); setMobileView('sidebar'); }}>
          <Users size={18} strokeWidth={1.75} />
          <span>People</span>
        </button>
      </nav>

      {/* User-generated floating chat reactions */}
      {overlays.map((o, i) => (
        <div key={o.id} className="reaction-float" style={{ left: `${18 + ((i * 17) % 62)}%` }}>
          {o.emoji}
        </div>
      ))}

      {/* Animated Celebration Overlay */}
      {celebration && (
        <div className="celebration-banner animate-in" role="status">
          <Award size={20} color="var(--accent)" />
          <div>
            <div className="font-ui" style={{ fontWeight: 700, fontSize: '0.95rem' }}>{celebration.title}</div>
            {celebration.subtitle && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{celebration.subtitle}</div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="surface-card animate-in"
          style={{
            position: 'fixed',
            bottom: 72,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 18px',
            zIndex: 100,
            borderColor: 'var(--border-strong)',
            fontSize: '0.86rem',
            fontWeight: 500,
            maxWidth: 'calc(100vw - 32px)',
            textAlign: 'center',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
