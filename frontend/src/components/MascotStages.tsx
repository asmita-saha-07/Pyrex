import type { ReactNode } from 'react';

interface SpiritualMascotProps {
  stage?: number; // 1 = Dimmed Spirit, 2 = Flickering Spark, 3 = Runic Guardian, 4 = Astral Sovereign
  size?: number;
  className?: string;
}

/**
 * Pip — Pyrex's chubby spiritual animal mascot (ancient spirit owl).
 * Lost its powers saving the user from the Syntax Blight and evolves across 4 stages
 * as the learner accumulates XP.
 */
export function SpiritualMascot({
  stage = 1,
  size = 96,
  className = '',
}: SpiritualMascotProps) {
  const s = Math.max(1, Math.min(4, stage));
  const bodyFill = s === 1 ? '#C2783B' : s === 2 ? '#F59E0B' : s === 3 ? '#FF9600' : '#FBBF24';
  const strokeColor = s === 1 ? '#7C2D12' : s === 4 ? '#FEF08A' : '#9A3412';
  const auraColor = s === 1 ? '#64748B' : s === 2 ? '#F59E0B' : s === 3 ? '#38BDF8' : '#E879F9';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`Pip spiritual owl mascot stage ${s}`}
    >
      {/* Restored Spiritual Aura */}
      <circle
        cx="70"
        cy="74"
        r={s >= 3 ? 58 : 48}
        fill={auraColor}
        fillOpacity={s === 1 ? 0.08 : s === 2 ? 0.14 : s === 3 ? 0.18 : 0.24}
      />

      {/* Stage 3 & 4 Floating Runic Ring */}
      {s >= 3 && (
        <circle
          cx="70"
          cy="74"
          r="54"
          stroke={auraColor}
          strokeWidth="2"
          strokeDasharray="5 7"
          strokeOpacity="0.8"
        />
      )}

      {/* Stage 4 Astral Wings + Celestial Halo */}
      {s >= 4 && (
        <>
          <path
            d="M28 66 C4 48, 4 22, 30 34 C22 48, 28 58, 38 64 Z"
            fill="#C084FC"
            fillOpacity="0.7"
            stroke="#F5D0FE"
            strokeWidth="2"
          />
          <path
            d="M112 66 C136 48, 136 22, 110 34 C118 48, 112 58, 102 64 Z"
            fill="#C084FC"
            fillOpacity="0.7"
            stroke="#F5D0FE"
            strokeWidth="2"
          />
          <ellipse cx="70" cy="18" rx="20" ry="5" stroke="#FEF08A" strokeWidth="2.6" />
        </>
      )}

      {/* Ground shadow */}
      <ellipse cx="70" cy="126" rx="38" ry="6" fill="#050814" fillOpacity="0.5" />

      {/* Stubby talons */}
      <path d="M52 115 L47 122 M55 115 L55 123 M58 115 L62 122" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M82 115 L78 122 M85 115 L85 123 M88 115 L93 122" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />

      {/* Chubby Wings */}
      <path
        d={
          s >= 3
            ? 'M30 66 C14 54, 16 40, 32 48 L38 78 Z'
            : 'M30 66 C16 74, 17 98, 34 102 L40 76 Z'
        }
        fill="#EA580C"
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d={
          s >= 3
            ? 'M110 66 C126 54, 124 40, 108 48 L102 78 Z'
            : 'M110 66 C124 74, 123 98, 106 102 L100 76 Z'
        }
        fill="#EA580C"
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Ear Tufts */}
      <path d="M36 42 L28 22 L52 33 Z" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M104 42 L112 22 L88 33 Z" fill={bodyFill} stroke={strokeColor} strokeWidth="2.5" strokeLinejoin="round" />

      {/* Extra-Chubby Spiritual Owl Body */}
      <rect x="28" y="30" width="84" height="88" rx="42" fill={bodyFill} stroke={strokeColor} strokeWidth="3" />
      <ellipse cx="70" cy="92" rx="28" ry="20" fill="#FED7AA" />
      <path d="M58 88 Q63 93 68 88 M72 88 Q77 93 82 88" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />

      {/* Forehead Spirit Gem (brightens with stage!) */}
      <polygon
        points="70,38 75,45 70,52 65,45"
        fill={s === 1 ? '#64748B' : s === 2 ? '#38BDF8' : s === 3 ? '#FDE047' : '#F472B6'}
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />

      {/* Eye Discs */}
      <circle cx="52" cy="62" r="15" fill="#FFF7ED" />
      <circle cx="88" cy="62" r="15" fill="#FFF7ED" />

      {/* Eyes: Stage 1 is slightly drowsy/dimmed; Stage 2+ bright & radiant */}
      {s === 1 ? (
        <>
          <circle cx="52" cy="64" r="6.5" fill="#0F172A" />
          <path d="M40 58 Q52 61 64 58" stroke="#9A3412" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="88" cy="64" r="6.5" fill="#0F172A" />
          <path d="M76 58 Q88 61 100 58" stroke="#9A3412" strokeWidth="2.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="52" cy="62" r="7" fill="#0F172A" />
          <circle cx="54.5" cy="59.5" r="2.5" fill={s >= 3 ? '#38BDF8' : '#FFFFFF'} />
          <circle cx="88" cy="62" r="7" fill="#0F172A" />
          <circle cx="90.5" cy="59.5" r="2.5" fill={s >= 3 ? '#38BDF8' : '#FFFFFF'} />
        </>
      )}

      {/* Round Glasses */}
      <circle cx="52" cy="62" r="16.5" stroke="#1E293B" strokeWidth="3.2" fill="#38BDF8" fillOpacity="0.1" />
      <circle cx="88" cy="62" r="16.5" stroke="#1E293B" strokeWidth="3.2" fill="#38BDF8" fillOpacity="0.1" />
      <path d="M68.5 61 H71.5" stroke="#1E293B" strokeWidth="3.2" strokeLinecap="round" />

      {/* Beak */}
      <path d="M65 69 L75 69 L70 78 Z" fill="#FACC15" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />

      {/* Signature Bowtie */}
      <path d="M70 84 L55 77 V91 Z" fill="#1CB0F6" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <path d="M70 84 L85 77 V91 Z" fill="#1CB0F6" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <rect x="66" y="80" width="8" height="8" rx="2.5" fill="#0284C7" stroke="#075985" strokeWidth="1.8" />

      {/* Floating Spark Motes for Stage 2+ */}
      {s >= 2 && (
        <>
          <circle cx="24" cy="34" r="3" fill={auraColor} />
          <circle cx="118" cy="40" r="2.5" fill="#FEF08A" />
        </>
      )}
    </svg>
  );
}

interface MascotGuideCardProps {
  stage?: number;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function MascotGuideCard({
  stage = 1,
  title = 'Pip — Spiritual Guide',
  children,
  className = '',
}: MascotGuideCardProps) {
  return (
    <div
      className={`flex flex-col items-center gap-4 rounded-2xl border-2 border-[#263640] bg-[#131F24] p-4 sm:flex-row sm:items-start ${className}`}
    >
      <SpiritualMascot stage={stage} size={74} className="shrink-0" />
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className="font-silkscreen text-xs font-bold uppercase tracking-wider text-[#FF9600]">
          {title}
        </p>
        <div className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-200">
          {children}
        </div>
      </div>
    </div>
  );
}
