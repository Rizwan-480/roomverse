import type { UnoCard } from '../types/roomverse';

const COLOR_MAP: Record<string, { bg: string; dark: string; accent: string }> = {
  red: { bg: '#e11d48', dark: '#881337', accent: '#fda4af' },
  yellow: { bg: '#f59e0b', dark: '#92400e', accent: '#fde68a' },
  green: { bg: '#10b981', dark: '#065f46', accent: '#a7f3d0' },
  blue: { bg: '#2563eb', dark: '#1e3a8a', accent: '#bfdbfe' },
  wild: { bg: '#18181b', dark: '#09090b', accent: '#f5b553' },
};

function labelFor(value: string): string {
  if (value === 'skip') return '⊘';
  if (value === 'reverse') return '⇄';
  if (value === 'draw2') return '+2';
  if (value === 'wild') return 'W';
  if (value === 'wild4') return '+4';
  return value;
}

/**
 * Original handcrafted SVG playing card artwork for UNO.
 */
export function UnoCardSvg({
  card,
  size = 'md',
  playable = false,
  highlight = false,
  onClick,
}: {
  card: UnoCard;
  size?: 'md' | 'lg';
  playable?: boolean;
  highlight?: boolean;
  onClick?: () => void;
}) {
  const palette = COLOR_MAP[card.color] ?? COLOR_MAP.wild;
  const label = labelFor(card.value);
  const w = size === 'lg' ? 116 : 84;
  const h = size === 'lg' ? 166 : 122;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-label={`${card.color} ${card.value} card`}
      style={{
        background: 'transparent',
        border: 'none',
        padding: 0,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), filter 0.18s ease',
        transform: highlight ? 'translateY(-10px)' : playable ? 'translateY(-4px)' : undefined,
        filter: highlight
          ? 'drop-shadow(0 10px 22px rgba(52, 211, 153, 0.65))'
          : playable
          ? 'drop-shadow(0 8px 18px rgba(245, 181, 83, 0.48))'
          : 'drop-shadow(0 6px 12px rgba(0,0,0,0.4))',
      }}
      onMouseEnter={(e) => {
        if (onClick) e.currentTarget.style.transform = 'translateY(-12px) scale(1.04)';
      }}
      onMouseLeave={(e) => {
        if (onClick) e.currentTarget.style.transform = highlight ? 'translateY(-10px)' : playable ? 'translateY(-4px)' : 'none';
      }}
    >
      <svg width={w} height={h} viewBox="0 0 100 144" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id={`uno-${card.color}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.bg} />
            <stop offset="100%" stopColor={palette.dark} />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="96" height="140" rx="13" fill="#fffaf3" />
        <rect x="7" y="7" width="86" height="130" rx="9" fill={`url(#uno-${card.color})`} />
        {card.color === 'wild' ? (
          <g>
            <path d="M50 32 A34 40 0 0 1 82 72 L50 72 Z" fill="#e11d48" />
            <path d="M50 32 A34 40 0 0 0 18 72 L50 72 Z" fill="#2563eb" />
            <path d="M18 72 A34 40 0 0 0 50 112 L50 72 Z" fill="#10b981" />
            <path d="M82 72 A34 40 0 0 1 50 112 L50 72 Z" fill="#f59e0b" />
            <ellipse cx="50" cy="72" rx="22" ry="26" fill="#09090b" opacity="0.82" />
          </g>
        ) : (
          <ellipse cx="50" cy="72" rx="33" ry="44" transform="rotate(-18 50 72)" fill="#fffaf3" opacity="0.94" />
        )}
        <text x="14" y="26" fill="#fffaf3" fontSize="15" fontWeight="800" fontFamily="Space Grotesk, sans-serif">
          {label}
        </text>
        <text
          x="50"
          y="83"
          textAnchor="middle"
          fill={card.color === 'wild' ? '#fffaf3' : palette.dark}
          fontSize={label.length > 1 ? '32' : '38'}
          fontWeight="800"
          fontFamily="Space Grotesk, sans-serif"
        >
          {label}
        </text>
        <text x="86" y="128" textAnchor="end" fill="#fffaf3" fontSize="15" fontWeight="800" fontFamily="Space Grotesk, sans-serif">
          {label}
        </text>
      </svg>
    </button>
  );
}
