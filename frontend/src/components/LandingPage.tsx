import { useEffect, useState } from 'react';
import { Lock, Users, ArrowRight, Film, Gamepad2, Heart, ShieldCheck, Radio } from 'lucide-react';
import { createRoom, joinRoom, lookupRoom } from '../api/client';
import type { RoomLookupResponse, RoomTheme, SessionResponse } from '../types/roomverse';
import { BrandLogo } from './BrandLogo';
import { AVATAR_ICON_KEYS, IconGlyph } from './IconGlyph';

const THEMES: { key: RoomTheme; label: string }[] = [
  { key: 'cinema', label: 'Cinema Night' },
  { key: 'cozy', label: 'Cozy Date' },
  { key: 'neon', label: 'Neon Arcade' },
  { key: 'rainy', label: 'Rainy Evening' },
  { key: 'space', label: 'Space Lounge' },
];

const AVATAR_COLORS = ['#f5b553', '#e11d48', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

export function LandingPage({
  onSessionReady,
  theme,
  onThemePreview,
}: {
  onSessionReady: (session: SessionResponse) => void;
  theme: RoomTheme;
  onThemePreview: (theme: RoomTheme) => void;
}) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [roomName, setRoomName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [waitingRoom, setWaitingRoom] = useState(false);
  const [maxParticipants, setMaxParticipants] = useState(12);
  const [avatarIcon, setAvatarIcon] = useState<string>(AVATAR_ICON_KEYS[0]);
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lookup, setLookup] = useState<RoomLookupResponse | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite') || params.get('room');
    if (inv) {
      setMode('join');
      setIdentifier(inv);
      void lookupRoom(inv).then(setLookup).catch(() => setLookup(null));
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'create') {
        const res = await createRoom({
          roomName: roomName.trim(),
          hostDisplayName: displayName.trim(),
          avatarColor,
          avatarEmoji: avatarIcon,
          password: password || undefined,
          theme,
          waitingRoomEnabled: waitingRoom,
          maxParticipants,
        });
        onSessionReady(res);
      } else {
        const res = await joinRoom({
          identifier: identifier.trim(),
          displayName: displayName.trim(),
          avatarColor,
          avatarEmoji: avatarIcon,
          password: password || undefined,
        });
        onSessionReady(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="landing-shell">
      <header className="landing-header">
        <BrandLogo showTagline size={38} />
        <div className="theme-strip" role="group" aria-label="Room atmosphere theme">
          {THEMES.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`btn btn-sm ${theme === t.key ? 'btn-primary' : ''}`}
              onClick={() => onThemePreview(t.key)}
            >
              <IconGlyph name={t.key} size={14} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </header>

      <main className="landing-grid">
        <section className="landing-hero">
          <span className="pill pill-accent" style={{ alignSelf: 'flex-start' }}>
            <Radio size={13} strokeWidth={1.75} /> Different places. One universe.
          </span>
          <h1 className="landing-title">
            Private watch nights,<br />
            <span style={{ color: 'var(--accent)' }}>reimagined for closeness.</span>
          </h1>
          <p className="landing-copy">
            No accounts or downloads required. Create a secure room code in seconds, stream your screen with crisp audio, join live video calls, sketch on a shared canvas, and play ten server-authoritative multiplayer games.
          </p>

          <div className="feature-list">
            <div className="feature-row">
              <Film size={18} strokeWidth={1.75} color="var(--accent)" />
              <div>
                <div className="font-ui" style={{ fontWeight: 600, fontSize: '0.88rem' }}>Synchronized Theatre</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Adaptive WebRTC screen share and audio</div>
              </div>
            </div>
            <div className="feature-row">
              <Gamepad2 size={18} strokeWidth={1.75} color="var(--accent)" />
              <div>
                <div className="font-ui" style={{ fontWeight: 600, fontSize: '0.88rem' }}>Ten Live Games</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>PRISMA cards, Trivia, Pictionary and more</div>
              </div>
            </div>
            <div className="feature-row">
              <Heart size={18} strokeWidth={1.75} color="var(--accent)" />
              <div>
                <div className="font-ui" style={{ fontWeight: 600, fontSize: '0.88rem' }}>Curated Atmosphere</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Five synced themes and ambient audio</div>
              </div>
            </div>
            <div className="feature-row">
              <ShieldCheck size={18} strokeWidth={1.75} color="var(--accent)" />
              <div>
                <div className="font-ui" style={{ fontWeight: 600, fontSize: '0.88rem' }}>Host Governance</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Waiting rooms, passwords and server checks</div>
              </div>
            </div>
          </div>
        </section>

        <section className="surface-card animate-in" style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className={`btn ${mode === 'create' ? 'btn-primary' : ''}`} onClick={() => { setMode('create'); setError(null); }}>
              Create Room
            </button>
            <button type="button" className={`btn ${mode === 'join' ? 'btn-primary' : ''}`} onClick={() => { setMode('join'); setError(null); }}>
              Join Room
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {mode === 'create' ? (
              <div>
                <label htmlFor="room-name" className="field-label">Unique Room Name</label>
                <input
                  id="room-name"
                  className="input"
                  placeholder="e.g., Starlight Cinema Club"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={60}
                />
              </div>
            ) : (
              <div>
                <label htmlFor="room-identifier" className="field-label">Room Code, Name, or Invite Token</label>
                <input
                  id="room-identifier"
                  className="input"
                  placeholder="e.g., RV-8K4M-9P2Q"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  onBlur={() => {
                    if (identifier.trim().length >= 2) {
                      void lookupRoom(identifier).then(setLookup).catch(() => setLookup(null));
                    }
                  }}
                  required
                />
                {lookup && (
                  <div className="pill pill-accent" style={{ marginTop: 6 }}>
                    {lookup.roomName} · {lookup.activeParticipantCount}/{lookup.maxParticipants} online
                    {lookup.hasPassword ? ' · Password required' : ''}
                  </div>
                )}
              </div>
            )}

            <div>
              <label htmlFor="display-name" className="field-label">Display Name</label>
              <input
                id="display-name"
                className="input"
                placeholder="How friends see you in this room"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                minLength={2}
                maxLength={32}
              />
            </div>

            <div>
              <span className="field-label">Avatar Mark</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                {AVATAR_ICON_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-label={`Select ${key} avatar icon`}
                    onClick={() => setAvatarIcon(key)}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: avatarIcon === key ? 'var(--accent-glow)' : 'rgba(255,255,255,0.04)',
                      border: avatarIcon === key ? '1px solid var(--accent)' : '1px solid var(--border-subtle)',
                      color: avatarIcon === key ? 'var(--accent)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    <IconGlyph name={key} size={17} />
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Avatar color ${c}`}
                    onClick={() => setAvatarColor(c)}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      background: c,
                      border: avatarColor === c ? '2px solid #fff' : '1px solid rgba(255,255,255,0.18)',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="room-password" className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Lock size={13} strokeWidth={1.75} />
                {mode === 'create' ? 'Optional Room Password' : 'Room Password (if required)'}
              </label>
              <input
                id="room-password"
                className="input"
                type="password"
                placeholder={mode === 'create' ? 'Leave blank for open invite' : 'Enter password if locked'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {mode === 'create' && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={waitingRoom} onChange={(e) => setWaitingRoom(e.target.checked)} />
                  Enable Waiting Room approval
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem' }}>
                  <Users size={14} strokeWidth={1.75} />
                  <select className="input" style={{ width: 74, padding: '6px 8px' }} value={maxParticipants} onChange={(e) => setMaxParticipants(Number(e.target.value))}>
                    {[2, 4, 6, 8, 12, 20, 30].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              </div>
            )}

            {error && (
              <div role="alert" style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(244, 63, 94, 0.14)', border: '1px solid rgba(244, 63, 94, 0.4)', color: '#fda4af', fontSize: '0.85rem' }}>
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={busy} style={{ padding: '12px 18px', fontSize: '0.95rem', minHeight: 44 }}>
              {busy ? 'Opening room...' : mode === 'create' ? 'Create Private Room' : 'Enter Room'}
              <ArrowRight size={16} strokeWidth={2} />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
