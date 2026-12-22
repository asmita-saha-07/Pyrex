import { useTheme } from '../context/useTheme';

interface LandscapeProps {
  className?: string;
}

/**
 * Retro pixel-art mountain & hills horizon backdrop (transparent sky so
 * AnimatedPixelBackdrop's moving clouds, stars, and sun/moon shine through).
 */
export function PixelHeroLandscape({ className = '' }: LandscapeProps) {
  const { isLight } = useTheme();

  return (
    <svg
      viewBox="0 0 1440 420"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
    >
      {/* Far Mountains (Stepped Pixel Silhouettes) */}
      <path
        d="M0 320 H80 V280 H150 V240 H220 V200 H300 V240 H370 V280 H460 V250 H540 V210 H620 V170 H700 V210 H780 V260 H880 V220 H960 V180 H1060 V220 H1140 V270 H1260 V230 H1350 V260 H1440 V420 H0 Z"
        fill={isLight ? '#93C5FD' : '#111936'}
        fillOpacity={isLight ? 0.55 : 0.85}
      />

      {/* Snow Caps on Peaks */}
      <path d="M220 200 H300 V220 H240 V212 H220 Z" fill={isLight ? '#FFFFFF' : '#94A3B8'} opacity="0.55" />
      <path d="M620 170 H700 V192 H640 V184 H620 Z" fill={isLight ? '#FFFFFF' : '#CBD5E1'} opacity="0.6" />
      <path d="M960 180 H1060 V200 H980 V190 H960 Z" fill={isLight ? '#FFFFFF' : '#CBD5E1'} opacity="0.55" />

      {/* Lush Pixel Hills */}
      <path
        d="M0 350 H140 V330 H320 V310 H520 V330 H720 V345 H940 V320 H1160 V335 H1320 V315 H1440 V420 H0 Z"
        fill={isLight ? '#86EFAC' : '#14532D'}
      />
      <path
        d="M0 375 H220 V360 H480 V380 H820 V360 H1080 V375 H1440 V420 H0 Z"
        fill={isLight ? '#4ADE80' : '#166534'}
      />

      {/* Foreground Pine Trees (Pixel Style) */}
      <g fill="#22C55E">
        <rect x="92" y="330" width="12" height="12" />
        <rect x="84" y="342" width="28" height="12" />
        <rect x="76" y="354" width="44" height="12" />
        <rect x="132" y="338" width="10" height="10" />
        <rect x="126" y="348" width="22" height="12" />
        <rect x="1290" y="324" width="12" height="12" />
        <rect x="1282" y="336" width="28" height="12" />
        <rect x="1274" y="348" width="44" height="12" />
      </g>

      {/* Bottom Ground Transition */}
      <rect x="0" y="396" width="1440" height="24" fill={isLight ? '#4ADE80' : '#000018'} />
    </svg>
  );
}

/**
 * Pixel-art RPG chapter thumbnail badge for Curriculum Preview Grid.
 */
export function ChapterPixelArt({ chapter, color }: { chapter: number; color: string }) {
  return (
    <svg viewBox="0 0 160 96" className="h-24 w-full rounded-xl bg-[#0B101E]" aria-hidden="true">
      <rect width="160" height="96" fill="#0F172A" />
      {/* Grid horizon */}
      <rect x="0" y="68" width="160" height="28" fill="#131F24" />
      <rect x="0" y="66" width="160" height="4" fill={color} fillOpacity="0.45" />

      {chapter === 1 && (
        <g>
          {/* Terminal campfire / scroll */}
          <rect x="34" y="24" width="92" height="38" rx="4" fill="#1E293B" stroke={color} strokeWidth="3" />
          <rect x="44" y="34" width="38" height="6" fill={color} />
          <rect x="44" y="46" width="58" height="6" fill="#38BDF8" />
          <rect x="108" y="44" width="8" height="10" fill="#58CC02" />
        </g>
      )}
      {chapter === 2 && (
        <g>
          {/* Branching dungeon signposts */}
          <rect x="76" y="22" width="8" height="44" fill="#94A3B8" />
          <rect x="40" y="24" width="44" height="14" fill={color} />
          <rect x="76" y="40" width="48" height="14" fill="#FF9600" />
          <rect x="24" y="54" width="16" height="12" fill="#22C55E" />
          <rect x="120" y="54" width="16" height="12" fill="#22C55E" />
        </g>
      )}
      {chapter === 3 && (
        <g>
          {/* Loop crystal / gear */}
          <rect x="58" y="20" width="44" height="36" fill="none" stroke={color} strokeWidth="6" />
          <rect x="72" y="14" width="16" height="12" fill="#FF9600" />
          <rect x="72" y="50" width="16" height="12" fill="#1CB0F6" />
        </g>
      )}
      {chapter >= 4 && (
        <g>
          {/* Treasure chest & stacked data blocks */}
          <rect x="46" y="28" width="68" height="34" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="3" />
          <rect x="54" y="36" width="16" height="16" fill="#FF9600" />
          <rect x="74" y="36" width="16" height="16" fill="#1CB0F6" />
          <rect x="94" y="36" width="12" height="16" fill="#58CC02" />
        </g>
      )}
    </svg>
  );
}

/**
 * Pixel-town skyline banner displayed above the site footer (theme-aware).
 */
export function PixelTownBanner({ className = '' }: LandscapeProps) {
  const { isLight } = useTheme();

  return (
    <svg
      viewBox="0 0 1440 130"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
    >
      <rect width="1440" height="130" fill={isLight ? 'transparent' : '#000018'} />
      {/* Distant silhouette buildings */}
      <path
        d="M0 130 V84 H60 V62 H120 V84 H190 V48 H260 V84 H330 V70 H410 V92 H500 V40 H580 V92 H660 V64 H750 V84 H840 V50 H920 V84 H1000 V68 H1090 V88 H1180 V44 H1260 V88 H1340 V60 H1440 V130 Z"
        fill={isLight ? '#93C5FD' : '#0D1530'}
      />
      {/* Lit pixel town windows */}
      <g fill={isLight ? '#FFFFFF' : '#FF9600'} opacity="0.9">
        <rect x="78" y="76" width="10" height="12" />
        <rect x="208" y="64" width="10" height="12" />
        <rect x="230" y="64" width="10" height="12" />
        <rect x="520" y="56" width="10" height="12" />
        <rect x="544" y="56" width="10" height="12" />
        <rect x="860" y="66" width="10" height="12" />
        <rect x="1200" y="60" width="10" height="12" />
        <rect x="1224" y="60" width="10" height="12" />
      </g>
      <g fill={isLight ? '#FDE047' : '#1CB0F6'} opacity="0.8">
        <rect x="352" y="84" width="10" height="10" />
        <rect x="684" y="78" width="10" height="10" />
        <rect x="1024" y="82" width="10" height="10" />
        <rect x="1364" y="76" width="10" height="10" />
      </g>
      <rect x="0" y="116" width="1440" height="14" fill={isLight ? '#60A5FA' : '#000014'} />
    </svg>
  );
}
