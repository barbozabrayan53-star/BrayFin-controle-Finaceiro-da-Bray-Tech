interface BrayLogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmark?: string;
  className?: string;
}

export function BrayLogo({
  size = 32,
  showWordmark = true,
  wordmark = 'BrayFin',
  className = '',
}: BrayLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="bt-bolt-grad" x1="18" y1="6" x2="46" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="35%" stopColor="#00C8FF" />
            <stop offset="100%" stopColor="#1D72FF" />
          </linearGradient>
          <linearGradient id="bt-ring-grad" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00C8FF" />
            <stop offset="100%" stopColor="#1D72FF" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="14" fill="#070E1F" stroke="url(#bt-ring-grad)" strokeWidth="2" strokeOpacity="0.6" />
        {/* Circuit speed lines echoing the Bray Tech video logo */}
        <path d="M10 22H20M8 30H17M11 38H19" stroke="#00C8FF" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.65" />
        <path d="M46 26H56M47 34H55M44 42H53" stroke="#1D72FF" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.7" />
        {/* Sharp electric lightning bolt */}
        <path
          d="M36.5 9L17 35H30.5L26.5 55L47 28H33.5L36.5 9Z"
          fill="url(#bt-bolt-grad)"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Inner crisp highlight */}
        <path d="M34.5 15L22 33H32L29.5 47L42 30H32L34.5 15Z" fill="#E0F7FF" fillOpacity="0.28" />
      </svg>
      {showWordmark && (
        <span
          className="font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)', fontSize: size >= 34 ? '1.35rem' : '1.125rem' }}
        >
          {wordmark.slice(0, 4)}
          <span className="text-[#00C8FF]">{wordmark.slice(4)}</span>
        </span>
      )}
    </span>
  );
}
