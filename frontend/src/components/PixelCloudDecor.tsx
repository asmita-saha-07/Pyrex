import { useTheme } from '../context/useTheme';

export type CloudVariant = 'cumulus' | 'fluffy' | 'wispy';

interface PixelCloudSpriteProps {
  width?: number;
  variant?: CloudVariant;
  isLight?: boolean;
  className?: string;
}

/**
 * Iconic Minecraft-style 3D voxel block clouds:
 * flat orthogonal rectangular slabs with sunlit top faces, crisp voxel block tiles,
 * extruded front vertical walls, and cool sky-blue underside depth shadows.
 */
export function PixelCloudSprite({
  width = 160,
  variant = 'cumulus',
  isLight = true,
  className = '',
}: PixelCloudSpriteProps) {
  // 3D voxel shading palette (sunlit top, tile variation, extruded front wall, underside shadow)
  const top = isLight ? '#F8FCFF' : '#2E437A';
  const tile = isLight ? '#ECF6FF' : '#253868';
  const front = isLight ? '#CDE5FF' : '#1A2952';
  const side = isLight ? '#B6D7FA' : '#142042';
  const under = isLight ? '#8FBCEB' : '#0D1633';

  // Variant 1: Classic long flat Minecraft horizontal cloud slab with offset annex block
  if (variant === 'wispy') {
    const height = Math.round(width * 0.28);
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 180 50"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        {/* Top flat voxel plane */}
        <rect x="20" y="6" width="140" height="16" fill={top} />
        <rect x="0" y="14" width="36" height="14" fill={top} />
        <rect x="148" y="14" width="32" height="14" fill={top} />
        {/* Subtle Minecraft voxel grid tiles on top face */}
        <rect x="48" y="6" width="28" height="16" fill={tile} opacity="0.65" />
        <rect x="108" y="6" width="24" height="16" fill={tile} opacity="0.55" />
        {/* Extruded 3D front vertical wall (4-block Minecraft thickness) */}
        <rect x="0" y="28" width="180" height="12" fill={front} />
        <rect x="20" y="22" width="140" height="6" fill={front} />
        <rect x="148" y="28" width="32" height="12" fill={side} />
        {/* Underside depth shadow */}
        <rect x="0" y="40" width="180" height="6" fill={under} />
        <rect x="16" y="46" width="148" height="4" fill={under} opacity="0.45" />
      </svg>
    );
  }

  // Variant 2: Grand multi-block interlocking Minecraft overworld cloud formation
  if (variant === 'fluffy') {
    const height = Math.round(width * 0.36);
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 200 72"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        {/* Upper offset rectangular block tier */}
        <rect x="36" y="4" width="116" height="18" fill={top} />
        <rect x="64" y="4" width="32" height="18" fill={tile} opacity="0.6" />
        <rect x="128" y="4" width="24" height="18" fill={tile} opacity="0.5" />
        {/* Upper tier front bevel wall */}
        <rect x="36" y="22" width="116" height="8" fill={front} />
        <rect x="128" y="22" width="24" height="8" fill={side} />

        {/* Main wide Minecraft cloud slab */}
        <rect x="0" y="26" width="200" height="20" fill={top} />
        <rect x="24" y="26" width="28" height="20" fill={tile} opacity="0.55" />
        <rect x="104" y="26" width="36" height="20" fill={tile} opacity="0.6" />
        <rect x="172" y="26" width="28" height="20" fill={tile} opacity="0.45" />

        {/* Extruded 3D vertical front wall */}
        <rect x="0" y="46" width="200" height="14" fill={front} />
        <rect x="168" y="46" width="32" height="14" fill={side} />
        <rect x="0" y="46" width="20" height="14" fill={side} opacity="0.55" />

        {/* Deep underside slab shadow */}
        <rect x="0" y="60" width="200" height="7" fill={under} />
        <rect x="20" y="67" width="160" height="4" fill={under} opacity="0.45" />
      </svg>
    );
  }

  // Variant 3 (cumulus): Classic L-stepped blocky Minecraft voxel cloud cluster
  const height = Math.round(width * 0.34);
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 168 58"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Upper rectangular voxel block */}
      <rect x="24" y="4" width="92" height="16" fill={top} />
      <rect x="52" y="4" width="28" height="16" fill={tile} opacity="0.6" />
      <rect x="24" y="20" width="92" height="6" fill={front} />

      {/* Lower offset wide voxel slab */}
      <rect x="0" y="22" width="168" height="16" fill={top} />
      <rect x="92" y="22" width="32" height="16" fill={tile} opacity="0.55" />

      {/* Front 3D extruded wall */}
      <rect x="0" y="38" width="168" height="11" fill={front} />
      <rect x="136" y="38" width="32" height="11" fill={side} />

      {/* Underside voxel shadow */}
      <rect x="0" y="49" width="168" height="6" fill={under} />
      <rect x="12" y="55" width="144" height="3" fill={under} opacity="0.45" />
    </svg>
  );
}

/**
 * Full-width Minecraft-style stepped voxel cloud horizon bank for bottom edges & dividers.
 */
export function CloudHorizonBank({
  className = '',
  flip = false,
}: {
  className?: string;
  flip?: boolean;
}) {
  const { isLight } = useTheme();
  const backFill = isLight ? '#99CCFF' : '#0A132B';
  const midFill = isLight ? '#CBE5FF' : '#111D3D';
  const frontFill = isLight ? '#EAF4FF' : '#182852';

  return (
    <svg
      viewBox="0 0 1440 88"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none block w-full select-none ${flip ? 'rotate-180' : ''} ${className}`}
    >
      {/* Back blocky Minecraft cloud terrace */}
      <path
        d="M0 88 V44 H110 V28 H260 V44 H390 V22 H560 V40 H720 V26 H890 V46 H1030 V24 H1210 V42 H1330 V30 H1440 V88 Z"
        fill={backFill}
        opacity={isLight ? 0.72 : 0.45}
      />
      {/* Mid extruded cloud wall layer */}
      <path
        d="M0 88 V56 H140 V42 H310 V58 H470 V38 H660 V56 H810 V44 H980 V60 H1140 V40 H1310 V56 H1440 V88 Z"
        fill={midFill}
        opacity={isLight ? 0.85 : 0.5}
      />
      {/* Front bright sunlit voxel cloud shelf */}
      <path
        d="M0 88 V70 H180 V58 H360 V72 H540 V56 H760 V70 H940 V58 H1160 V72 H1340 V60 H1440 V88 Z"
        fill={frontFill}
        opacity={isLight ? 0.86 : 0.35}
      />
    </svg>
  );
}

/**
 * Subtle decorative pair of gently drifting Minecraft voxel clouds framing page headers.
 */
export function FloatingCloudPair({ className = '' }: { className?: string }) {
  const { isLight } = useTheme();

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden select-none ${className}`}
    >
      <div className="animate-cloud-sway absolute -left-8 top-2 opacity-85">
        <PixelCloudSprite width={132} variant="fluffy" isLight={isLight} />
      </div>
      <div
        className="animate-cloud-sway absolute -right-6 top-6 opacity-80"
        style={{ animationDelay: '-3.5s' }}
      >
        <PixelCloudSprite width={124} variant="wispy" isLight={isLight} />
      </div>
    </div>
  );
}
