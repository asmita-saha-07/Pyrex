import { useTheme } from '../context/useTheme';

interface LandscapeProps {
  className?: string;
}

/**
 * Retro pixel-art mountain, framed clouds & hills horizon backdrop (transparent sky so
 * AnimatedPixelBackdrop's moving clouds, sparkles, and sun/moon shine through).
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
      {/* Distant Horizon Clouds tucked behind the peaks */}
      <g opacity={isLight ? 0.92 : 0.32}>
        {/* Left mountain cloud */}
        <rect x="70" y="138" width="52" height="14" fill={isLight ? '#FFFFFF' : '#1E2D59'} />
        <rect x="48" y="150" width="98" height="16" fill={isLight ? '#FFFFFF' : '#1E2D59'} />
        <rect x="34" y="164" width="126" height="12" fill={isLight ? '#E0F2FE' : '#131F40'} />

        {/* Center-left ridge cloud */}
        <rect x="430" y="112" width="44" height="12" fill={isLight ? '#FFFFFF' : '#1E2D59'} />
        <rect x="410" y="122" width="88" height="14" fill={isLight ? '#FFFFFF' : '#1E2D59'} />
        <rect x="396" y="134" width="114" height="10" fill={isLight ? '#E0F2FE' : '#131F40'} />

        {/* Right horizon cumulus cloud */}
        <rect x="1150" y="120" width="58" height="14" fill={isLight ? '#FFFFFF' : '#1E2D59'} />
        <rect x="1122" y="132" width="118" height="16" fill={isLight ? '#FFFFFF' : '#1E2D59'} />
        <rect x="1104" y="146" width="152" height="12" fill={isLight ? '#E0F2FE' : '#131F40'} />
      </g>

      {/* Far Mountains (Stepped Pixel Silhouettes) */}
      <path
        d="M0 320 H80 V280 H150 V240 H220 V200 H300 V240 H370 V280 H460 V250 H540 V210 H620 V170 H700 V210 H780 V260 H880 V220 H960 V180 H1060 V220 H1140 V270 H1260 V230 H1350 V260 H1440 V420 H0 Z"
        fill={isLight ? '#7DD3FC' : '#111936'}
        fillOpacity={isLight ? 0.55 : 0.85}
      />

      {/* Snow Caps on Peaks */}
      <path d="M220 200 H300 V220 H240 V212 H220 Z" fill={isLight ? '#FFFFFF' : '#94A3B8'} opacity={isLight ? 0.85 : 0.55} />
      <path d="M620 170 H700 V192 H640 V184 H620 Z" fill={isLight ? '#FFFFFF' : '#CBD5E1'} opacity={isLight ? 0.9 : 0.6} />
      <path d="M960 180 H1060 V200 H980 V190 H960 Z" fill={isLight ? '#FFFFFF' : '#CBD5E1'} opacity={isLight ? 0.85 : 0.55} />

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
      <g fill={isLight ? '#16A34A' : '#22C55E'}>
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
      <rect x="0" y="396" width="1440" height="24" fill={isLight ? '#22C55E' : '#000018'} opacity={isLight ? 0.7 : 1} />
    </svg>
  );
}

/**
 * Theme-aware Pixel-art RPG chapter thumbnail badge for Curriculum Preview Grid.
 */
export function ChapterPixelArt({ chapter, color }: { chapter: number; color: string }) {
  const { isLight } = useTheme();
  const skyBg = isLight ? '#E0F2FE' : '#0F172A';
  const groundBg = isLight ? '#DCFCE7' : '#131F24';
  const cardBg = isLight ? '#FFFFFF' : '#1E293B';

  return (
    <svg
      viewBox="0 0 160 96"
      className="h-24 w-full rounded-xl"
      style={{ backgroundColor: skyBg }}
      aria-hidden="true"
    >
      <rect width="160" height="96" fill={skyBg} />

      {/* Mini Pixel Clouds inside chapter sky */}
      {isLight && (
        <g fill="#FFFFFF" opacity="0.9">
          <rect x="12" y="10" width="20" height="5" />
          <rect x="8" y="14" width="28" height="6" />
          <rect x="122" y="8" width="22" height="5" />
          <rect x="116" y="12" width="32" height="6" />
        </g>
      )}

      {/* Grid horizon */}
      <rect x="0" y="68" width="160" height="28" fill={groundBg} />
      <rect x="0" y="66" width="160" height="4" fill={color} fillOpacity={isLight ? 0.7 : 0.45} />

      {chapter === 1 && (
        <g>
          {/* Terminal campfire / scroll */}
          <rect x="34" y="24" width="92" height="38" rx="4" fill={cardBg} stroke={color} strokeWidth="3" />
          <rect x="44" y="34" width="38" height="6" fill={color} />
          <rect x="44" y="46" width="58" height="6" fill={isLight ? '#0284C7' : '#38BDF8'} />
          <rect x="108" y="44" width="8" height="10" fill="#58CC02" />
        </g>
      )}
      {chapter === 2 && (
        <g>
          {/* Branching dungeon signposts */}
          <rect x="76" y="22" width="8" height="44" fill={isLight ? '#64748B' : '#94A3B8'} />
          <rect x="40" y="24" width="44" height="14" fill={color} />
          <rect x="76" y="40" width="48" height="14" fill="#FF9600" />
          <rect x="24" y="54" width="16" height="12" fill="#22C55E" />
          <rect x="120" y="54" width="16" height="12" fill="#22C55E" />
        </g>
      )}
      {chapter === 3 && (
        <g>
          {/* Loop crystal / gear */}
          <rect x="58" y="20" width="44" height="36" fill={isLight ? '#FFFFFF' : 'none'} fillOpacity={isLight ? 0.75 : 0} stroke={color} strokeWidth="6" />
          <rect x="72" y="14" width="16" height="12" fill="#FF9600" />
          <rect x="72" y="50" width="16" height="12" fill="#1CB0F6" />
        </g>
      )}
      {chapter >= 4 && (
        <g>
          {/* Treasure chest & stacked data blocks */}
          <rect x="46" y="28" width="68" height="34" fill={color} fillOpacity={isLight ? 0.18 : 0.25} stroke={color} strokeWidth="3" />
          <rect x="54" y="36" width="16" height="16" fill="#FF9600" />
          <rect x="74" y="36" width="16" height="16" fill="#1CB0F6" />
          <rect x="94" y="36" width="12" height="16" fill="#58CC02" />
        </g>
      )}
    </svg>
  );
}

/**
 * Pixel-town skyline banner with floating pixel clouds displayed above the site footer (theme-aware).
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

      {/* Fluffy clouds hovering above the pixel town */}
      <g opacity={isLight ? 0.92 : 0.25}>
        <rect x="120" y="14" width="44" height="10" fill={isLight ? '#FFFFFF' : '#243566'} />
        <rect x="102" y="22" width="80" height="12" fill={isLight ? '#FFFFFF' : '#243566'} />
        <rect x="610" y="10" width="54" height="10" fill={isLight ? '#FFFFFF' : '#243566'} />
        <rect x="588" y="18" width="98" height="12" fill={isLight ? '#FFFFFF' : '#243566'} />
        <rect x="1060" y="16" width="48" height="10" fill={isLight ? '#FFFFFF' : '#243566'} />
        <rect x="1040" y="24" width="88" height="12" fill={isLight ? '#FFFFFF' : '#243566'} />
      </g>

      {/* Distant silhouette buildings */}
      <path
        d="M0 130 V84 H60 V62 H120 V84 H190 V48 H260 V84 H330 V70 H410 V92 H500 V40 H580 V92 H660 V64 H750 V84 H840 V50 H920 V84 H1000 V68 H1090 V88 H1180 V44 H1260 V88 H1340 V60 H1440 V130 Z"
        fill={isLight ? '#7DD3FC' : '#0D1530'}
      />
      {/* Lit pixel town windows */}
      <g fill={isLight ? '#FFFFFF' : '#FF9600'} opacity="0.95">
        <rect x="78" y="76" width="10" height="12" />
        <rect x="208" y="64" width="10" height="12" />
        <rect x="230" y="64" width="10" height="12" />
        <rect x="520" y="56" width="10" height="12" />
        <rect x="544" y="56" width="10" height="12" />
        <rect x="860" y="66" width="10" height="12" />
        <rect x="1200" y="60" width="10" height="12" />
        <rect x="1224" y="60" width="10" height="12" />
      </g>
      <g fill={isLight ? '#FDE047' : '#1CB0F6'} opacity="0.9">
        <rect x="352" y="84" width="10" height="10" />
        <rect x="684" y="78" width="10" height="10" />
        <rect x="1024" y="82" width="10" height="10" />
        <rect x="1364" y="76" width="10" height="10" />
      </g>
      <rect x="0" y="116" width="1440" height="14" fill={isLight ? '#38BDF8' : '#000014'} />
    </svg>
  );
}
