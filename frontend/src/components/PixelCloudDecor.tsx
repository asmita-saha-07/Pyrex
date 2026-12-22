import { useTheme } from '../context/useTheme';

export type CloudVariant = 'cumulus' | 'fluffy' | 'wispy';

interface PixelCloudSpriteProps {
  width?: number;
  variant?: CloudVariant;
  isLight?: boolean;
  className?: string;
}

/**
 * Handcrafted 3-tone stepped pixel-art cloud sprites in 3 organic RPG silhouettes.
 */
export function PixelCloudSprite({
  width = 160,
  variant = 'cumulus',
  isLight = true,
  className = '',
}: PixelCloudSpriteProps) {
  const crown = isLight ? '#FFFFFF' : '#243566';
  const body = isLight ? '#F8FCFF' : '#17254A';
  const shade = isLight ? '#CFE9FF' : '#0E1733';
  const rim = isLight ? '#BAE6FD' : '#091026';

  if (variant === 'wispy') {
    const height = Math.round(width * 0.34);
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 140 48"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <rect x="44" y="6" width="40" height="8" fill={crown} />
        <rect x="24" y="14" width="84" height="10" fill={crown} />
        <rect x="8" y="22" width="120" height="12" fill={body} />
        <rect x="0" y="30" width="140" height="8" fill={shade} />
        <rect x="16" y="38" width="108" height="4" fill={rim} opacity="0.7" />
      </svg>
    );
  }

  if (variant === 'fluffy') {
    const height = Math.round(width * 0.52);
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 132 68"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        {/* Twin billowing cumulus puffs */}
        <rect x="28" y="6" width="28" height="12" fill={crown} />
        <rect x="68" y="12" width="30" height="12" fill={crown} />
        <rect x="16" y="16" width="94" height="16" fill={crown} />
        <rect x="6" y="30" width="118" height="18" fill={body} />
        <rect x="0" y="44" width="132" height="12" fill={body} />
        <rect x="0" y="54" width="132" height="8" fill={shade} />
        <rect x="12" y="62" width="108" height="4" fill={rim} opacity="0.65" />
      </svg>
    );
  }

  const height = Math.round(width * 0.48);
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 120 58"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="34" y="4" width="38" height="12" fill={crown} />
      <rect x="20" y="14" width="68" height="14" fill={crown} />
      <rect x="6" y="26" width="102" height="18" fill={body} />
      <rect x="0" y="38" width="120" height="12" fill={body} />
      <rect x="0" y="48" width="120" height="6" fill={shade} />
      <rect x="10" y="54" width="96" height="4" fill={rim} opacity="0.65" />
    </svg>
  );
}

/**
 * Full-width decorative pixel cloud bank for horizon edges & section transitions.
 */
export function CloudHorizonBank({
  className = '',
  flip = false,
}: {
  className?: string;
  flip?: boolean;
}) {
  const { isLight } = useTheme();
  const backFill = isLight ? '#E0F2FE' : '#0A132B';
  const midFill = isLight ? '#F0F9FF' : '#111D3D';
  const frontFill = isLight ? '#FFFFFF' : '#162447';

  return (
    <svg
      viewBox="0 0 1440 96"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none block w-full select-none ${flip ? 'rotate-180' : ''} ${className}`}
    >
      {/* Back soft cloud silhouettes */}
      <path
        d="M0 96 V52 H60 V36 H150 V52 H240 V32 H340 V48 H440 V26 H570 V48 H680 V38 H790 V54 H910 V28 H1040 V50 H1150 V34 H1280 V52 H1360 V40 H1440 V96 Z"
        fill={backFill}
        opacity={isLight ? 0.8 : 0.45}
      />
      {/* Mid cloud puffs */}
      <path
        d="M0 96 V66 H90 V50 H210 V64 H310 V46 H430 V62 H540 V42 H670 V64 H780 V52 H900 V66 H1020 V44 H1160 V62 H1270 V48 H1380 V66 H1440 V96 Z"
        fill={midFill}
        opacity={isLight ? 0.9 : 0.5}
      />
      {/* Front crisp cloud crest */}
      <path
        d="M0 96 V78 H120 V66 H250 V78 H380 V62 H510 V76 H640 V68 H770 V80 H920 V64 H1060 V76 H1200 V66 H1340 V78 H1440 V96 Z"
        fill={frontFill}
        opacity={isLight ? 0.92 : 0.35}
      />
    </svg>
  );
}

/**
 * Subtle decorative pair of gently swaying clouds framing key cards/sections.
 */
export function FloatingCloudPair({ className = '' }: { className?: string }) {
  const { isLight } = useTheme();

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden select-none ${className}`}
    >
      <div className="animate-cloud-sway absolute -left-8 top-2 opacity-75">
        <PixelCloudSprite width={118} variant="fluffy" isLight={isLight} />
      </div>
      <div
        className="animate-cloud-sway absolute -right-6 top-6 opacity-70"
        style={{ animationDelay: '-3.5s' }}
      >
        <PixelCloudSprite width={104} variant="wispy" isLight={isLight} />
      </div>
    </div>
  );
}
