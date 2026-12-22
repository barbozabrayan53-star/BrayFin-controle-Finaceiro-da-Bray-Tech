export type BrandId =
  | 'netflix'
  | 'disney'
  | 'spotify'
  | 'max'
  | 'duolingo'
  | 'strava'
  | 'smartfit'
  | 'bluefit'
  | 'globoplay';

interface BrandIconProps {
  id: BrandId | string;
  size?: number;
  className?: string;
}

export function BrandIcon({ id, size = 48, className = '' }: BrandIconProps) {
  const s = { width: size, height: size };

  switch (id) {
    case 'netflix':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="Netflix">
          <rect width="64" height="64" rx="14" fill="#0B0B0D" />
          <path d="M18 11H26.5V53L18 51.5V11Z" fill="#B20710" />
          <path d="M37.5 11H46V51.5L37.5 53V11Z" fill="#B20710" />
          <path d="M18 11H26.5L46 53H37.5L18 11Z" fill="#E50914" />
        </svg>
      );

    case 'disney':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="Disney+">
          <defs>
            <linearGradient id="disney-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E6EEFF" />
            </linearGradient>
            <linearGradient id="disney-arc" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#001D6E" />
              <stop offset="65%" stopColor="#0052CC" />
              <stop offset="100%" stopColor="#00A3FF" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="14" fill="url(#disney-bg)" />
          <path
            d="M11 31 C19 16, 44 15, 51 28"
            fill="none"
            stroke="url(#disney-arc)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <text
            x="29"
            y="43"
            textAnchor="middle"
            fill="#0A226B"
            fontSize="14.5"
            fontWeight="800"
            fontStyle="italic"
            fontFamily="Georgia, serif"
          >
            Disney
          </text>
          <path d="M51 31V41M46 36H56" stroke="#0066FF" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'spotify':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="Spotify">
          <rect width="64" height="64" rx="14" fill="#09090B" />
          <circle cx="32" cy="32" r="22" fill="#1DB954" />
          <path d="M20.5 25.2C27.8 23.1 36.8 23.7 43.8 27.6" fill="none" stroke="#09090B" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M22.2 32.8C28.4 31.1 35.8 31.6 41.6 34.8" fill="none" stroke="#09090B" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M23.8 39.8C28.9 38.4 34.9 38.8 39.4 41.3" fill="none" stroke="#09090B" strokeWidth="2.7" strokeLinecap="round" />
        </svg>
      );

    case 'max':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="HBO Max">
          <defs>
            <linearGradient id="hbomax-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#08122E" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="14" fill="url(#hbomax-bg)" />
          <text
            x="32"
            y="30"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="16"
            fontWeight="900"
            letterSpacing="0.5"
            fontFamily="system-ui, sans-serif"
          >
            HBO
          </text>
          <text
            x="32"
            y="47"
            textAnchor="middle"
            fill="#E2E8F0"
            fontSize="16"
            fontWeight="600"
            letterSpacing="-0.5"
            fontFamily="system-ui, sans-serif"
          >
            max
          </text>
        </svg>
      );

    case 'duolingo':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="Duolingo">
          <rect width="64" height="64" rx="14" fill="#58CC02" />
          {/* Owl ears/brow crest */}
          <path d="M12 22 C14 14, 22 14, 26 20 L38 20 C42 14, 50 14, 52 22 L52 44 C52 52, 44 56, 32 56 C20 56, 12 52, 12 44 Z" fill="#89E219" />
          {/* Eyes */}
          <ellipse cx="22.5" cy="31" rx="8.5" ry="9.5" fill="#FFFFFF" />
          <ellipse cx="41.5" cy="31" rx="8.5" ry="9.5" fill="#FFFFFF" />
          {/* Pupils */}
          <ellipse cx="24" cy="31.5" rx="4.2" ry="5.5" fill="#1F2937" />
          <ellipse cx="40" cy="31.5" rx="4.2" ry="5.5" fill="#1F2937" />
          <circle cx="25.5" cy="29" r="1.6" fill="#FFFFFF" />
          <circle cx="41.5" cy="29" r="1.6" fill="#FFFFFF" />
          {/* Beak */}
          <path d="M27.5 36.5 Q32 33 36.5 36.5 Q32 45 27.5 36.5 Z" fill="#FFB800" />
          <path d="M29.5 38 Q32 36 34.5 38" fill="none" stroke="#EA8A00" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case 'strava':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="Strava">
          <rect width="64" height="64" rx="14" fill="#FC4C02" />
          <path d="M27 12L15 36H22.5L27 26.5L31.5 36H39L27 12Z" fill="#FFFFFF" />
          <path d="M39 36L34.5 45L30 36H23.5L34.5 55L45.5 36H39Z" fill="#FFD1B8" />
        </svg>
      );

    case 'smartfit':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="Smart Fit">
          <rect width="64" height="64" rx="14" fill="#FFCA00" />
          <text
            x="32"
            y="36"
            textAnchor="middle"
            fill="#111111"
            fontSize="16.5"
            fontWeight="900"
            letterSpacing="-0.5"
            fontFamily="system-ui, sans-serif"
          >
            smart
          </text>
          <path
            d="M17 42 Q32 51 47 42"
            fill="none"
            stroke="#111111"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'bluefit':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="BlueFit">
          <rect width="64" height="64" rx="14" fill="#0052FF" />
          {/* Bold geometric BF */}
          <path d="M12 16H27C31 16 33 18.5 33 21.5C33 24 31.5 25.5 29.5 26C32 26.7 33.8 28.5 33.8 31.3C33.8 34.8 31.2 37 26.8 37H12V16ZM18 24H25.2C26.7 24 27.6 23.2 27.6 22C27.6 20.8 26.7 20 25.2 20H18V24ZM18 33H25.8C27.4 33 28.3 32.1 28.3 30.8C28.3 29.5 27.4 28.6 25.8 28.6H18V33Z" fill="#FFFFFF" />
          <path d="M36.5 16H52V21H42.5V24.8H50.5V29.5H42.5V37H36.5V16Z" fill="#FFFFFF" />
          <text
            x="32"
            y="51"
            textAnchor="middle"
            fill="#E0EAFF"
            fontSize="11.5"
            fontWeight="800"
            letterSpacing="0.3"
            fontFamily="system-ui, sans-serif"
          >
            BlueFit
          </text>
        </svg>
      );

    case 'globoplay':
      return (
        <svg viewBox="0 0 64 64" style={s} className={`rounded-xl shrink-0 shadow-md ${className}`} role="img" aria-label="Globoplay">
          <defs>
            <linearGradient id="gp-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF1744" />
              <stop offset="100%" stopColor="#D5004F" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="14" fill="url(#gp-bg)" />
          <text
            x="32"
            y="30"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="15"
            fontWeight="900"
            letterSpacing="-0.5"
            fontFamily="system-ui, sans-serif"
          >
            globo
          </text>
          <text
            x="32"
            y="47"
            textAnchor="middle"
            fill="#FFE4EC"
            fontSize="15.5"
            fontWeight="700"
            letterSpacing="-0.4"
            fontFamily="system-ui, sans-serif"
          >
            play
          </text>
        </svg>
      );

    default:
      return (
        <div
          style={s}
          className={`rounded-xl bg-[#1D72FF] text-white font-bold flex items-center justify-center shrink-0 ${className}`}
        >
          {id.slice(0, 2).toUpperCase()}
        </div>
      );
  }
}
