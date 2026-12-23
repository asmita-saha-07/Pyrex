import { useTheme } from '../context/useTheme';

interface LandscapeProps {
  className?: string;
}

/**
 * Retro pixel-art Overworld mountain, Minecraft voxel clouds & stepped grass hills horizon backdrop
 * (transparent sky so AnimatedPixelBackdrop's moving Minecraft clouds & square sun shine through).
 */
export function PixelHeroLandscape({ className = '' }: LandscapeProps) {
  const { isLight } = useTheme();
  const cTop = isLight ? '#F8FCFF' : '#26396B';
  const cFront = isLight ? '#CDE5FF' : '#192850';
  const cUnder = isLight ? '#92BFEA' : '#0E1733';

  return (
    <svg
      viewBox="0 0 1440 420"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
    >
      {/* Distant Minecraft 3D Voxel Clouds tucked behind the peaks */}
      <g opacity={isLight ? 0.94 : 0.34}>
        {/* Left Minecraft slab */}
        <rect x="40" y="138" width="128" height="14" fill={cTop} />
        <rect x="64" y="126" width="72" height="12" fill={cTop} />
        <rect x="40" y="152" width="128" height="10" fill={cFront} />
        <rect x="40" y="162" width="128" height="5" fill={cUnder} />

        {/* Center-left Minecraft bar */}
        <rect x="380" y="114" width="136" height="14" fill={cTop} />
        <rect x="380" y="128" width="136" height="9" fill={cFront} />
        <rect x="380" y="137" width="136" height="4" fill={cUnder} />

        {/* Right Minecraft formation */}
        <rect x="1116" y="112" width="96" height="14" fill={cTop} />
        <rect x="1084" y="126" width="176" height="16" fill={cTop} />
        <rect x="1084" y="142" width="176" height="10" fill={cFront} />
        <rect x="1084" y="152" width="176" height="5" fill={cUnder} />
      </g>

      {/* Far Mountains (Stepped Voxel Silhouettes) */}
      <path
        d="M0 320 H80 V280 H150 V240 H220 V200 H300 V240 H370 V280 H460 V250 H540 V210 H620 V170 H700 V210 H780 V260 H880 V220 H960 V180 H1060 V220 H1140 V270 H1260 V230 H1350 V260 H1440 V420 H0 Z"
        fill={isLight ? '#4E9AE6' : '#111936'}
        fillOpacity={isLight ? 0.52 : 0.85}
      />

      {/* Snow Caps on Peaks */}
      <path d="M220 200 H300 V220 H240 V212 H220 Z" fill={isLight ? '#EAF4FF' : '#94A3B8'} opacity={isLight ? 0.85 : 0.55} />
      <path d="M620 170 H700 V192 H640 V184 H620 Z" fill={isLight ? '#EAF4FF' : '#CBD5E1'} opacity={isLight ? 0.88 : 0.6} />
      <path d="M960 180 H1060 V200 H980 V190 H960 Z" fill={isLight ? '#EAF4FF' : '#CBD5E1'} opacity={isLight ? 0.85 : 0.55} />

      {/* Lush Minecraft Overworld Grass Hills */}
      <path
        d="M0 350 H140 V330 H320 V310 H520 V330 H720 V345 H940 V320 H1160 V335 H1320 V315 H1440 V420 H0 Z"
        fill={isLight ? '#5CC96C' : '#14532D'}
      />
      <path
        d="M0 375 H220 V360 H480 V380 H820 V360 H1080 V375 H1440 V420 H0 Z"
        fill={isLight ? '#3EAF53' : '#166534'}
      />

      {/* Foreground Pixel Pine Trees */}
      <g fill={isLight ? '#15803D' : '#22C55E'}>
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
      <rect x="0" y="396" width="1440" height="24" fill={isLight ? '#2E8B42' : '#000018'} opacity={isLight ? 0.78 : 1} />
    </svg>
  );
}

/**
 * Theme-aware Pixel-art RPG chapter thumbnail badge for Curriculum Preview Grid.
 */
export function ChapterPixelArt({ chapter, color }: { chapter: number; color: string }) {
  const { isLight } = useTheme();
  const skyBg = isLight ? '#7BC0FF' : '#0F172A';
  const groundBg = isLight ? '#7AD687' : '#131F24';
  const cardBg = isLight ? '#EDF6FF' : '#1E293B';

  return (
    <svg
      viewBox="0 0 160 96"
      className="h-24 w-full rounded-xl"
      style={{ backgroundColor: skyBg }}
      aria-hidden="true"
    >
      <rect width="160" height="96" fill={skyBg} />

      {/* Mini 3D Minecraft Voxel Clouds inside chapter sky */}
      {isLight && (
        <g>
          <rect x="10" y="10" width="32" height="6" fill="#F8FCFF" />
          <rect x="10" y="16" width="32" height="3" fill="#B6D7FA" />
          <rect x="114" y="8" width="36" height="6" fill="#F8FCFF" />
          <rect x="114" y="14" width="36" height="3" fill="#B6D7FA" />
        </g>
      )}

      {/* Grid horizon */}
      <rect x="0" y="68" width="160" height="28" fill={groundBg} />
      <rect x="0" y="66" width="160" height="4" fill={color} fillOpacity={isLight ? 0.85 : 0.45} />

      {chapter === 1 && (
        <g>
          <rect x="34" y="24" width="92" height="38" rx="4" fill={cardBg} stroke={color} strokeWidth="3" />
          <rect x="44" y="34" width="38" height="6" fill={color} />
          <rect x="44" y="46" width="58" height="6" fill={isLight ? '#0369A1' : '#38BDF8'} />
          <rect x="108" y="44" width="8" height="10" fill="#16A34A" />
        </g>
      )}
      {chapter === 2 && (
        <g>
          <rect x="76" y="22" width="8" height="44" fill={isLight ? '#334155' : '#94A3B8'} />
          <rect x="40" y="24" width="44" height="14" fill={color} />
          <rect x="76" y="40" width="48" height="14" fill="#FF9600" />
          <rect x="24" y="54" width="16" height="12" fill="#16A34A" />
          <rect x="120" y="54" width="16" height="12" fill="#16A34A" />
        </g>
      )}
      {chapter === 3 && (
        <g>
          <rect x="58" y="20" width="44" height="36" fill={isLight ? '#EDF6FF' : 'none'} fillOpacity={isLight ? 0.9 : 0} stroke={color} strokeWidth="6" />
          <rect x="72" y="14" width="16" height="12" fill="#FF9600" />
          <rect x="72" y="50" width="16" height="12" fill="#0284C7" />
        </g>
      )}
      {chapter >= 4 && (
        <g>
          <rect x="46" y="28" width="68" height="34" fill={isLight ? '#EDF6FF' : color} fillOpacity={isLight ? 0.9 : 0.25} stroke={color} strokeWidth="3" />
          <rect x="54" y="36" width="16" height="16" fill="#FF9600" />
          <rect x="74" y="36" width="16" height="16" fill="#0284C7" />
          <rect x="94" y="36" width="12" height="16" fill="#16A34A" />
        </g>
      )}
    </svg>
  );
}

/**
 * Pixel-town skyline banner with floating Minecraft voxel clouds displayed above the site footer.
 */
export function PixelTownBanner({ className = '' }: LandscapeProps) {
  const { isLight } = useTheme();
  const cTop = isLight ? '#F8FCFF' : '#26396B';
  const cFront = isLight ? '#CDE5FF' : '#18274E';
  const cUnder = isLight ? '#8FBCEB' : '#0E1733';

  return (
    <svg
      viewBox="0 0 1440 130"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
    >
      <rect width="1440" height="130" fill={isLight ? 'transparent' : '#000018'} />

      {/* Minecraft 3D Voxel Clouds hovering above the pixel town */}
      <g opacity={isLight ? 0.95 : 0.28}>
        <rect x="104" y="16" width="96" height="11" fill={cTop} />
        <rect x="104" y="27" width="96" height="7" fill={cFront} />
        <rect x="104" y="34" width="96" height="4" fill={cUnder} />

        <rect x="576" y="10" width="132" height="12" fill={cTop} />
        <rect x="576" y="22" width="132" height="7" fill={cFront} />
        <rect x="576" y="29" width="132" height="4" fill={cUnder} />

        <rect x="1032" y="16" width="112" height="11" fill={cTop} />
        <rect x="1032" y="27" width="112" height="7" fill={cFront} />
        <rect x="1032" y="34" width="112" height="4" fill={cUnder} />
      </g>

      {/* Distant silhouette buildings */}
      <path
        d="M0 130 V84 H60 V62 H120 V84 H190 V48 H260 V84 H330 V70 H410 V92 H500 V40 H580 V92 H660 V64 H750 V84 H840 V50 H920 V84 H1000 V68 H1090 V88 H1180 V44 H1260 V88 H1340 V60 H1440 V130 Z"
        fill={isLight ? '#4A96E3' : '#0D1530'}
      />
      {/* Lit pixel town windows */}
      <g fill={isLight ? '#EAF4FF' : '#FF9600'} opacity="0.95">
        <rect x="78" y="76" width="10" height="12" />
        <rect x="208" y="64" width="10" height="12" />
        <rect x="230" y="64" width="10" height="12" />
        <rect x="520" y="56" width="10" height="12" />
        <rect x="544" y="56" width="10" height="12" />
        <rect x="860" y="66" width="10" height="12" />
        <rect x="1200" y="60" width="10" height="12" />
        <rect x="1224" y="60" width="10" height="12" />
      </g>
      <g fill={isLight ? '#FDE047' : '#1CB0F6'} opacity="0.92">
        <rect x="352" y="84" width="10" height="10" />
        <rect x="684" y="78" width="10" height="10" />
        <rect x="1024" y="82" width="10" height="10" />
        <rect x="1364" y="76" width="10" height="10" />
      </g>
      <rect x="0" y="116" width="1440" height="14" fill={isLight ? '#3885D6' : '#000014'} />
    </svg>
  );
}
