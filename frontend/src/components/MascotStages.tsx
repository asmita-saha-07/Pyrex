import type { ReactNode } from 'react';

interface SpiritualMascotProps {
  stage?: number; // 1 = Scholar Chick, 2 = Frost Spark, 3 = Runic Sage, 4 = Astral Professor
  size?: number;
  className?: string;
}

/**
 * Pip — Pyrex's smart, chubby, cute penguin mascot wearing a PhD mortarboard cap,
 * round spectacles, and a blue bowtie. Evolves across 4 visual stages as XP grows.
 */
export function SpiritualMascot({
  stage = 1,
  size = 96,
  className = '',
}: SpiritualMascotProps) {
  const s = Math.max(1, Math.min(4, stage));
  const bodyFill = s === 1 ? '#1E293B' : s === 2 ? '#1E3A5F' : s === 3 ? '#1D4ED8' : '#312E81';
  const strokeColor = s === 4 ? '#C4B5FD' : '#0F172A';
  const auraColor = s === 1 ? '#64748B' : s === 2 ? '#38BDF8' : s === 3 ? '#60A5FA' : '#E879F9';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`Pip smart penguin mascot stage ${s}`}
    >
      {/* Restored Spiritual Aura */}
      <circle
        cx="70"
        cy="76"
        r={s >= 3 ? 58 : 48}
        fill={auraColor}
        fillOpacity={s === 1 ? 0.08 : s === 2 ? 0.14 : s === 3 ? 0.18 : 0.24}
      />

      {/* Stage 3 & 4 Floating Runic Ring */}
      {s >= 3 && (
        <circle
          cx="70"
          cy="76"
          r="54"
          stroke={auraColor}
          strokeWidth="2"
          strokeDasharray="5 7"
          strokeOpacity="0.8"
        />
      )}

      {/* Stage 4 Astral Celestial Halo */}
      {s >= 4 && (
        <ellipse cx="70" cy="14" rx="22" ry="5" stroke="#FEF08A" strokeWidth="2.6" />
      )}

      {/* Ground shadow */}
      <ellipse cx="70" cy="126" rx="38" ry="6" fill="#050814" fillOpacity="0.45" />

      {/* Cute Webbed Feet */}
      <ellipse cx="52" cy="119" rx="12" ry="6" fill="#F59E0B" stroke="#B45309" strokeWidth="2.2" />
      <ellipse cx="88" cy="119" rx="12" ry="6" fill="#F59E0B" stroke="#B45309" strokeWidth="2.2" />

      {/* Chubby Flippers */}
      <path
        d={
          s >= 3
            ? 'M32 68 C14 54, 14 38, 30 46 L38 78 Z'
            : 'M33 68 C16 78, 16 100, 32 104 L40 78 Z'
        }
        fill={bodyFill}
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d={
          s >= 3
            ? 'M108 68 C126 54, 126 38, 110 46 L102 78 Z'
            : 'M107 68 C124 78, 124 100, 108 104 L100 78 Z'
        }
        fill={bodyFill}
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Plump Penguin Body */}
      <ellipse cx="70" cy="80" rx="40" ry="42" fill={bodyFill} stroke={strokeColor} strokeWidth="3" />

      {/* Snow-White Fluffy Belly + Heart-Shaped Face Patch */}
      <path
        d="M42 66 C42 49, 61 47, 70 57 C79 47, 98 49, 98 66 C98 78, 95 85, 95 91 C95 110, 84 119, 70 119 C56 119, 45 110, 45 91 C45 85, 42 78, 42 66 Z"
        fill="#F8FAFC"
      />
      <ellipse cx="70" cy="99" rx="20" ry="15" fill="#FFFFFF" opacity="0.88" />

      {/* Rosy Cheeks */}
      <ellipse cx="45" cy="73" rx="6" ry="3.4" fill="#FDA4AF" opacity="0.72" />
      <ellipse cx="95" cy="73" rx="6" ry="3.4" fill="#FDA4AF" opacity="0.72" />

      {/* Eyes */}
      <circle cx="55" cy="64" r="6.8" fill="#0F172A" />
      <circle cx="57.2" cy="61.6" r="2.4" fill={s >= 3 ? '#38BDF8' : '#FFFFFF'} />
      <circle cx="85" cy="64" r="6.8" fill="#0F172A" />
      <circle cx="87.2" cy="61.6" r="2.4" fill={s >= 3 ? '#38BDF8' : '#FFFFFF'} />

      {/* Smart Round Spectacles */}
      <circle cx="55" cy="64" r="12" stroke="#334155" strokeWidth="3" fill="#38BDF8" fillOpacity="0.12" />
      <circle cx="85" cy="64" r="12" stroke="#334155" strokeWidth="3" fill="#38BDF8" fillOpacity="0.12" />
      <path d="M67 63 H73" stroke="#334155" strokeWidth="3" strokeLinecap="round" />

      {/* Cute Beak */}
      <path d="M62 71 Q70 68 78 71 Q70 82 62 71 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />

      {/* Signature Blue Bowtie */}
      <path d="M70 88 L55 81 V95 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <path d="M70 88 L85 81 V95 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <rect x="66" y="84" width="8" height="8" rx="2.5" fill="#0284C7" stroke="#075985" strokeWidth="1.8" />

      {/* PhD Graduation Cap (Mortarboard) with Golden Tassel */}
      <rect x="52" y="34" width="36" height="11" rx="3" fill="#0F172A" stroke="#020617" strokeWidth="2" />
      <polygon points="70,18 104,30 70,41 36,30" fill="#1E293B" stroke="#020617" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="70" cy="29.5" r="3" fill="#FACC15" />
      <path d="M70 29.5 Q90 31 93 45" stroke="#FACC15" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="93" cy="47" r="3.4" fill="#FBBF24" stroke="#B45309" strokeWidth="1.2" />

      {/* Floating Spark Motes for Stage 2+ */}
      {s >= 2 && (
        <>
          <circle cx="24" cy="38" r="3.2" fill={auraColor} />
          <circle cx="118" cy="42" r="2.8" fill="#FEF08A" />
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
  title = 'Pip — Smart Penguin Guide',
  children,
  className = '',
}: MascotGuideCardProps) {
  return (
    <div
      className={`flex flex-col items-center gap-4 rounded-2xl border-2 border-[#263640] bg-[#131F24] p-4 sm:flex-row sm:items-start ${className}`}
    >
      <SpiritualMascot stage={stage} size={74} className="shrink-0" />
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className="font-silkscreen text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
          {title}
        </p>
        <div className="mt-1.5 text-sm font-semibold leading-relaxed text-slate-200">
          {children}
        </div>
      </div>
    </div>
  );
}
