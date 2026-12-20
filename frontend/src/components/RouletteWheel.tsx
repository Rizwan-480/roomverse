import { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, Play } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import type { GameKey, RouletteSpinEvent } from '../types/roomverse';

const SLICE_COLORS = [
  '#b45309', '#9d174d', '#1d4ed8', '#047857',
  '#6d28d9', '#be123c', '#0f766e', '#a16207',
  '#4338ca', '#9a3412', '#15803d', '#86198f',
  '#0369a1', '#b91c1c',
];

const SHORT_LABELS: Record<GameKey, string> = {
  uno: 'UNO',
  tictactoe: 'Tic-Tac-Toe',
  memory: 'Memory',
  reaction: 'Reaction',
  story: 'Story',
  truthordare: 'Truth/Dare',
  wouldyourather: 'WYR',
  neverhaveiever: 'NHIE',
  couplequiz: 'Couple',
  friendship: 'Friends',
  trivia: 'Trivia',
  song: 'Song',
  pictionary: 'Draw',
  charades: 'Charades',
};

const DEFAULT_POOL: GameKey[] = [
  'uno', 'tictactoe', 'memory', 'reaction', 'story',
  'truthordare', 'wouldyourather', 'neverhaveiever',
  'couplequiz', 'friendship', 'trivia', 'song', 'pictionary', 'charades',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function slicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

/**
 * Interactive synchronized SVG Roulette Wheel.
 * Spins smoothly to the server-determined target angle, plays subtle tick SFX
 * that slow down with the deceleration curve, and displays the winner before
 * the server auto-launches the selected game for all participants.
 */
export function RouletteWheel({
  isHost,
  rouletteResult,
  onSpin,
  onLaunchNow,
}: {
  isHost: boolean;
  rouletteResult: RouletteSpinEvent | null;
  onSpin: () => void;
  onLaunchNow?: (key: GameKey) => void;
}) {
  const pool = useMemo<GameKey[]>(
    () => (rouletteResult?.pool && rouletteResult.pool.length > 0 ? rouletteResult.pool : DEFAULT_POOL),
    [rouletteResult?.pool]
  );

  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landedGame, setLandedGame] = useState<GameKey | null>(null);
  const spinKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!rouletteResult) return;
    const spinKey = `${rouletteResult.pickedGame}:${rouletteResult.spinDegrees}:${rouletteResult.spunBy}`;
    if (spinKeyRef.current === spinKey) return;
    spinKeyRef.current = spinKey;

    setSpinning(true);
    setLandedGame(null);

    const duration = rouletteResult.autoLaunchMs ?? 4200;
    // Kick off CSS transition on next animation frame so browser animates smoothly.
    const raf = requestAnimationFrame(() => {
      setRotation((prev) => {
        const normalizedPrev = prev % 360;
        return prev + (360 - normalizedPrev) + rouletteResult.spinDegrees;
      });
    });

    // Decelerating tick sound effects synchronized with the spin.
    const tickTimers: number[] = [];
    const tickOffsets = [100, 220, 340, 470, 610, 770, 950, 1150, 1380, 1650, 1960, 2320, 2740, 3220, 3720];
    for (const offset of tickOffsets) {
      if (offset < duration - 200) {
        tickTimers.push(window.setTimeout(() => soundEngine.playTick(), offset));
      }
    }

    const doneTimer = window.setTimeout(() => {
      setSpinning(false);
      setLandedGame(rouletteResult.pickedGame);
      soundEngine.playWinFanfare();
    }, duration);

    return () => {
      cancelAnimationFrame(raf);
      tickTimers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(doneTimer);
    };
  }, [rouletteResult]);

  const sliceAngle = 360 / pool.length;
  const cx = 140;
  const cy = 140;
  const radius = 124;

  return (
    <div className="surface-card" style={{ padding: 18, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 22 }}>
      <div style={{ position: 'relative', width: 280, height: 280, flexShrink: 0 }}>
        {/* Fixed top pointer */}
        <svg
          width="28"
          height="24"
          viewBox="0 0 28 24"
          aria-hidden="true"
          style={{ position: 'absolute', top: -4, left: '50%', transform: 'translateX(-50%)', zIndex: 4, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.5))' }}
        >
          <polygon points="14,22 2,2 26,2" fill="var(--accent)" stroke="#120d09" strokeWidth="2" />
        </svg>

        <svg
          width="280"
          height="280"
          viewBox="0 0 280 280"
          role="img"
          aria-label="Synchronized game roulette wheel"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? 'transform 4.1s cubic-bezier(0.14, 0.85, 0.16, 1)' : 'none',
            filter: 'drop-shadow(0 12px 26px rgba(0,0,0,0.45))',
          }}
        >
          <circle cx={cx} cy={cy} r={radius + 5} fill="#0b0a10" stroke="var(--accent)" strokeWidth="2.5" />
          {pool.map((gameKey, idx) => {
            const start = idx * sliceAngle;
            const end = start + sliceAngle;
            const mid = start + sliceAngle / 2;
            const labelPos = polarToCartesian(cx, cy, radius * 0.68, mid);
            return (
              <g key={gameKey}>
                <path
                  d={slicePath(cx, cy, radius, start, end)}
                  fill={SLICE_COLORS[idx % SLICE_COLORS.length]}
                  stroke="#0b0a10"
                  strokeWidth="1.5"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  fill="#fdf6ec"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="Space Grotesk, sans-serif"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${mid - 90}, ${labelPos.x}, ${labelPos.y})`}
                >
                  {SHORT_LABELS[gameKey]}
                </text>
              </g>
            );
          })}
          <circle cx={cx} cy={cy} r="24" fill="#0b0a10" stroke="var(--accent)" strokeWidth="2.5" />
          <circle cx={cx} cy={cy} r="7" fill="var(--accent)" />
        </svg>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 300, flex: '1 1 220px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Dices size={20} color="var(--accent)" />
          <h3 style={{ fontSize: '1.35rem' }}>Game Roulette</h3>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.5 }}>
          {spinning
            ? 'Spinning for everyone in sync...'
            : landedGame
            ? `Landed on ${SHORT_LABELS[landedGame]} — launching for all participants!`
            : 'Spin the wheel to randomly choose and auto-launch the next live game for the whole room.'}
        </p>

        {isHost && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            <button type="button" className="btn btn-primary" disabled={spinning} onClick={onSpin}>
              <Dices size={15} /> {spinning ? 'Spinning...' : 'Spin Wheel'}
            </button>
            {landedGame && !spinning && onLaunchNow && (
              <button type="button" className="btn" onClick={() => onLaunchNow(landedGame)}>
                <Play size={14} /> Play Now
              </button>
            )}
          </div>
        )}
        {!isHost && (
          <span className="pill" style={{ alignSelf: 'flex-start' }}>
            {spinning ? 'Synced with Host spin' : 'Host spins the wheel'}
          </span>
        )}
      </div>
    </div>
  );
}
