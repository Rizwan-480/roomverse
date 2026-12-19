import { BrandMark } from './BrandLogo';

/**
 * Handcrafted animated launch splash screen shown briefly on initial load
 * while Roomverse restores any active session and checks ICE configuration.
 */
export function SplashScreen({ message = 'Preparing your universe' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'var(--bg-base)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        padding: 24,
      }}
    >
      <div className="splash-orbit">
        <BrandMark size={72} />
      </div>
      <div style={{ textAlign: 'center' }}>
        <div className="font-display" style={{ fontSize: '1.7rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
          Roomverse
        </div>
        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 4 }}>
          Different places. One universe.
        </div>
      </div>
      <div className="splash-bar" aria-hidden="true">
        <div className="splash-bar-fill" />
      </div>
      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{message}</div>
    </div>
  );
}
