export type MascotMood = 'idle' | 'cheer' | 'encourage';

interface MascotProps {
  mood?: MascotMood;
  size?: number;
  label?: string;
}

/**
 * "Pothik" (পথিক) — an original geometric traveler character built from simple SVG shapes.
 * Never shames; cheers on progress and gently encourages after missed days.
 */
export function Mascot({ mood = 'idle', size = 64, label = 'Pothik mascot' }: MascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      role="img"
      aria-label={label}
    >
      {/* Soft ground shadow */}
      <ellipse cx="40" cy="72" rx="22" ry="4" fill="var(--border-subtle)" />
      {/* Rounded body */}
      <rect x="20" y="24" width="40" height="42" rx="20" fill="var(--brand-primary)" />
      {/* Warm belly patch */}
      <rect x="27" y="42" width="26" height="18" rx="12" fill="var(--brand-primary-soft)" />
      {/* Leaf-shaped traveler cap */}
      <path d="M40 10c7 0 12 4 12 9H28c0-5 5-9 12-9z" fill="var(--accent-sun)" />
      <circle cx="40" cy="9" r="3" fill="var(--accent-sun-dark)" />
      {/* Eyes */}
      <circle cx="33" cy="34" r="3" fill="#FFFFFF" />
      <circle cx="47" cy="34" r="3" fill="#FFFFFF" />
      <circle cx="33.8" cy="33.8" r="1.3" fill="#13231E" />
      <circle cx="47.8" cy="33.8" r="1.3" fill="#13231E" />
      {/* Expression */}
      {mood === 'cheer' ? (
        <path
          d="M33 40c2 4 12 4 14 0"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      ) : mood === 'encourage' ? (
        <path
          d="M35 41c2.5 2 7.5 2 10 0"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M34 40c2.5 2.5 9.5 2.5 12 0"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}
      {/* Waving / supportive arms */}
      {mood === 'cheer' ? (
        <>
          <path d="M20 42l-9-8" stroke="var(--brand-primary-dark)" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 42l9-8" stroke="var(--brand-primary-dark)" strokeWidth="5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M20 44l-7 6" stroke="var(--brand-primary-dark)" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 44l7 6" stroke="var(--brand-primary-dark)" strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
