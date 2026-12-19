/**
 * Original geometric Roomverse brand mark representing
 * "Different places. One universe." — two distinct orbital nodes
 * converging around a shared cinema play prism.
 */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#0B0A10" stroke="var(--border-strong)" strokeWidth="1.5" />
      <ellipse
        cx="32"
        cy="32"
        rx="22"
        ry="11"
        transform="rotate(-24 32 32)"
        stroke="var(--accent)"
        strokeWidth="2.5"
      />
      <circle cx="16" cy="39" r="4.5" fill="var(--accent)" />
      <circle cx="48" cy="25" r="3.75" fill="var(--accent-2)" />
      <polygon points="28,24 28,40 41,32" fill="var(--text-primary)" />
    </svg>
  );
}

export function BrandLogo({ showTagline = true, size = 36 }: { showTagline?: boolean; size?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <BrandMark size={size} />
      <div>
        <div
          className="font-display"
          style={{
            fontSize: size > 32 ? '1.22rem' : '1.05rem',
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: '-0.02em',
          }}
        >
          Roomverse
        </div>
        {showTagline && (
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', letterSpacing: '0.01em', marginTop: 1 }}>
            Different places. One universe.
          </div>
        )}
      </div>
    </div>
  );
}
