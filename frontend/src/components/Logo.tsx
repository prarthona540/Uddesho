export type LogoVariant = 'color' | 'mono' | 'dark';

interface LogoProps {
  variant?: LogoVariant;
  size?: number;
  className?: string;
}

/**
 * Symbol-only SVG: An open welcoming hand / footprint base whose palm becomes
 * a winding path rising to a warm head-and-shoulders silhouette arriving at the top.
 * Designed to stay crisp at 24px and above.
 */
export function LogoSymbol({ variant = 'color', size = 36, className = '' }: LogoProps) {
  const bg =
    variant === 'mono' ? 'currentColor' : variant === 'dark' ? '#162621' : '#0D7A5F';
  const strokePrimary = variant === 'mono' ? '#FFFFFF' : '#FFFFFF';
  const accent =
    variant === 'mono' ? '#FFFFFF' : variant === 'dark' ? '#FBBF24' : '#F4B400';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="Career Poth logo mark"
    >
      <rect width="64" height="64" rx="16" fill={bg} />
      {/* Arriving person: head and shoulders */}
      <circle cx="38" cy="15" r="5" fill={accent} />
      <path
        d="M30 27c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"
        stroke={strokePrimary}
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Rising winding path */}
      <path
        d="M18 48c0-7 10-8 14-12s6-6 6-10"
        stroke={accent}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Open hand / footprint base */}
      <path
        d="M13 48c2 4 6 6 11 6h14c3 0 5-2 5-4.5S41 45 38 45H25"
        stroke={strokePrimary}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Full lockup: symbol + "ক্যারিয়ার পথ" + "Career Poth" */
export function LogoFull({ variant = 'color', size = 40, className = '' }: LogoProps) {
  const titleColor =
    variant === 'mono'
      ? 'currentColor'
      : variant === 'dark'
        ? '#F1F7F4'
        : 'var(--ink-primary)';
  const subColor =
    variant === 'mono'
      ? 'currentColor'
      : variant === 'dark'
        ? '#C2D6CE'
        : 'var(--ink-muted)';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <LogoSymbol variant={variant} size={size} />
      <div className="flex flex-col leading-tight">
        <span
          className="font-extrabold tracking-tight"
          style={{ color: titleColor, fontSize: '1.05rem' }}
        >
          ক্যারিয়ার পথ
        </span>
        <span
          className="font-bold uppercase tracking-wider"
          style={{ color: subColor, fontSize: '0.68rem' }}
        >
          Career Poth
        </span>
      </div>
    </div>
  );
}
