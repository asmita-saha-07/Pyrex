import type { ReactNode } from 'react';

export type OwlMood = 'happy' | 'thinking' | 'celebrating' | 'wink';

interface OwlMascotProps {
  size?: number;
  mood?: OwlMood;
  className?: string;
  label?: string;
}

/**
 * Custom SVG of the Pyrex mascot: a smart, chubby, cute penguin
 * wearing a PhD mortarboard cap, round spectacles, and a crisp blue bowtie.
 */
export function OwlMascot({
  size = 80,
  mood = 'happy',
  className = '',
  label = 'Pyrex Penguin Mascot',
}: OwlMascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={label}
    >
      {/* Subtle ground shadow */}
      <ellipse cx="60" cy="113" rx="34" ry="5" fill="#050814" fillOpacity="0.4" />

      {/* Cute Webbed Feet */}
      <ellipse cx="44" cy="107" rx="11" ry="5.5" fill="#F59E0B" stroke="#B45309" strokeWidth="2.2" />
      <ellipse cx="76" cy="107" rx="11" ry="5.5" fill="#F59E0B" stroke="#B45309" strokeWidth="2.2" />

      {/* Left & Right Flippers */}
      <path
        d={
          mood === 'celebrating'
            ? 'M26 60 C8 46, 8 28, 22 36 L32 68 Z'
            : 'M27 58 C12 68, 12 88, 25 92 L34 68 Z'
        }
        fill="#1E293B"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d={
          mood === 'celebrating'
            ? 'M94 60 C112 46, 112 28, 98 36 L88 68 Z'
            : 'M93 58 C108 68, 108 88, 95 92 L86 68 Z'
        }
        fill="#1E293B"
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Chubby Plump Penguin Body */}
      <ellipse cx="60" cy="69" rx="36" ry="39" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
      {/* Subtle glossy head highlight */}
      <path d="M36 46 Q46 34 62 35" stroke="#475569" strokeWidth="3" strokeLinecap="round" opacity="0.65" />

      {/* Snow-White Fluffy Belly + Heart-Shaped Face Patch */}
      <path
        d="M34 55 C34 40, 52 38, 60 47 C68 38, 86 40, 86 55 C86 66, 83 72, 83 78 C83 96, 73 105, 60 105 C47 105, 37 96, 37 78 C37 72, 34 66, 34 55 Z"
        fill="#F8FAFC"
      />
      {/* Soft inner belly highlight */}
      <ellipse cx="60" cy="86" rx="18" ry="14" fill="#FFFFFF" opacity="0.85" />

      {/* Rosy Cheeks */}
      <ellipse cx="37" cy="62" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.72" />
      <ellipse cx="83" cy="62" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.72" />

      {/* Eyes */}
      {mood === 'wink' ? (
        <>
          <circle cx="46" cy="54" r="6.5" fill="#0F172A" />
          <circle cx="48.2" cy="51.8" r="2.3" fill="#FFFFFF" />
          <path d="M67 54 Q74 47 81 54" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </>
      ) : mood === 'celebrating' ? (
        <>
          <path d="M39 55 Q46 46 53 55" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
          <path d="M67 55 Q74 46 81 55" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <circle cx={mood === 'thinking' ? 48 : 46} cy={mood === 'thinking' ? 52 : 54} r="6.5" fill="#0F172A" />
          <circle cx={mood === 'thinking' ? 50 : 48.2} cy={mood === 'thinking' ? 50 : 51.8} r="2.3" fill="#FFFFFF" />
          <circle cx={mood === 'thinking' ? 76 : 74} cy={mood === 'thinking' ? 52 : 54} r="6.5" fill="#0F172A" />
          <circle cx={mood === 'thinking' ? 78 : 76.2} cy={mood === 'thinking' ? 50 : 51.8} r="2.3" fill="#FFFFFF" />
        </>
      )}

      {/* Smart Round Spectacles */}
      <circle cx="46" cy="54" r="11.5" stroke="#334155" strokeWidth="2.8" fill="#38BDF8" fillOpacity="0.12" />
      <circle cx="74" cy="54" r="11.5" stroke="#334155" strokeWidth="2.8" fill="#38BDF8" fillOpacity="0.12" />
      <path d="M57.5 53 H62.5" stroke="#334155" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M30 51 L34.5 53" stroke="#334155" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M90 51 L85.5 53" stroke="#334155" strokeWidth="2.4" strokeLinecap="round" />
      {/* Lens Glints */}
      <path d="M39 48 L42 45" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
      <path d="M67 48 L70 45" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />

      {/* Cute Penguin Beak */}
      <path d="M53 60 Q60 57 67 60 Q60 70 53 60 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />

      {/* Signature Smart Blue Bowtie */}
      <path d="M60 76 L46 70 V82 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 76 L74 70 V82 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <rect x="56.5" y="72.5" width="7" height="7" rx="2.5" fill="#0284C7" stroke="#075985" strokeWidth="1.6" />

      {/* PhD Graduation Cap (Mortarboard) with Golden Tassel */}
      <rect x="44" y="27" width="32" height="10" rx="3" fill="#0F172A" stroke="#020617" strokeWidth="2" />
      <polygon points="60,12 90,23 60,33 30,23" fill="#1E293B" stroke="#020617" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="60" cy="22.5" r="2.6" fill="#FACC15" />
      <path d="M60 22.5 Q78 24 81 36" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <circle cx="81" cy="38" r="3" fill="#FBBF24" stroke="#B45309" strokeWidth="1.2" />
    </svg>
  );
}

interface MascotBubbleProps {
  children: ReactNode;
  mood?: OwlMood;
  owlSize?: number;
  className?: string;
  align?: 'left' | 'right';
}

/**
 * Penguin mascot paired with a rounded-2xl border-2 speech bubble.
 */
export function MascotSpeechBubble({
  children,
  mood = 'happy',
  owlSize = 68,
  className = '',
  align = 'left',
}: MascotBubbleProps) {
  return (
    <div
      className={`flex items-center gap-4 ${
        align === 'right' ? 'flex-row-reverse' : 'flex-row'
      } ${className}`}
    >
      <OwlMascot size={owlSize} mood={mood} className="shrink-0 drop-shadow-lg" />
      <div className="relative rounded-2xl border-2 border-[#334155] bg-[#131F24] px-4 py-3 text-sm leading-relaxed text-slate-100 shadow-lg">
        <span
          aria-hidden="true"
          className={`absolute top-1/2 -translate-y-1/2 h-3.5 w-3.5 rotate-45 border-[#334155] bg-[#131F24] ${
            align === 'right'
              ? '-right-2 border-t-2 border-r-2'
              : '-left-2 border-b-2 border-l-2'
          }`}
        />
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}
