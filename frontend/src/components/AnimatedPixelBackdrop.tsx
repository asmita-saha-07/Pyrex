import { useTheme } from '../context/useTheme';
import { CloudHorizonBank, PixelCloudSprite, type CloudVariant } from './PixelCloudDecor';

const SPARKLES = [
  { left: '7%', top: '12%', size: 6, delay: '0s', duration: '3.2s' },
  { left: '19%', top: '28%', size: 4, delay: '0.8s', duration: '4.1s' },
  { left: '31%', top: '9%', size: 5, delay: '1.4s', duration: '3.6s' },
  { left: '46%', top: '22%', size: 4, delay: '0.3s', duration: '4.4s' },
  { left: '61%', top: '14%', size: 6, delay: '1.9s', duration: '3.5s' },
  { left: '74%', top: '26%', size: 5, delay: '0.6s', duration: '3.9s' },
  { left: '88%', top: '18%', size: 4, delay: '1.2s', duration: '3.4s' },
  { left: '14%', top: '58%', size: 5, delay: '1.6s', duration: '4.2s' },
  { left: '39%', top: '68%', size: 4, delay: '0.4s', duration: '3.8s' },
  { left: '69%', top: '62%', size: 6, delay: '2.1s', duration: '4.0s' },
  { left: '92%', top: '72%', size: 5, delay: '0.9s', duration: '3.3s' },
];

const PARALLAX_CLOUDS: Array<{
  top: string;
  width: number;
  variant: CloudVariant;
  duration: string;
  delay: string;
  lightOpacity: string;
  darkOpacity: string;
}> = [
  // High altitude Minecraft cloud slabs (slow, serene depth)
  { top: '5%', width: 176, variant: 'wispy', duration: '96s', delay: '-16s', lightOpacity: 'opacity-85', darkOpacity: 'opacity-50' },
  { top: '13%', width: 220, variant: 'fluffy', duration: '74s', delay: '-52s', lightOpacity: 'opacity-95', darkOpacity: 'opacity-75' },
  { top: '21%', width: 158, variant: 'cumulus', duration: '88s', delay: '-8s', lightOpacity: 'opacity-90', darkOpacity: 'opacity-60' },
  // Mid sky Minecraft cloud formations
  { top: '31%', width: 244, variant: 'fluffy', duration: '66s', delay: '-34s', lightOpacity: 'opacity-95', darkOpacity: 'opacity-75' },
  { top: '42%', width: 184, variant: 'wispy', duration: '84s', delay: '-68s', lightOpacity: 'opacity-85', darkOpacity: 'opacity-55' },
  { top: '52%', width: 204, variant: 'cumulus', duration: '72s', delay: '-22s', lightOpacity: 'opacity-90', darkOpacity: 'opacity-65' },
  // Lower drifting voxel cloud deck
  { top: '63%', width: 236, variant: 'fluffy', duration: '62s', delay: '-46s', lightOpacity: 'opacity-90', darkOpacity: 'opacity-70' },
  { top: '74%', width: 172, variant: 'wispy', duration: '90s', delay: '-12s', lightOpacity: 'opacity-85', darkOpacity: 'opacity-55' },
  { top: '83%', width: 196, variant: 'cumulus', duration: '68s', delay: '-58s', lightOpacity: 'opacity-90', darkOpacity: 'opacity-65' },
];

/**
 * Global animated pixel backdrop shared across all pages in both modes:
 * - Light mode: calm, rich Minecraft-inspired daytime sky blue (never glaring white),
 *   iconic square Minecraft sun, 9 multi-depth drifting 3D voxel clouds, subtle sky grid,
 *   and a blocky Minecraft horizon cloud bank along the bottom.
 * - Dark mode: #000018 midnight space, glowing cratered pixel moon, drifting indigo voxel clouds, twinkling stars.
 */
export function AnimatedPixelBackdrop() {
  const { isLight } = useTheme();

  return (
    <div
      aria-hidden="true"
      data-testid="animated-pixel-backdrop"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-300"
      style={{
        background: isLight
          ? 'linear-gradient(180deg, #4B9BFF 0%, #6BB4FF 34%, #8AC8FF 68%, #A9DAFF 100%)'
          : 'linear-gradient(180deg, #000018 0%, #040826 60%, #081034 100%)',
      }}
    >
      {/* Subtle voxel sky grid overlay */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: isLight
            ? 'linear-gradient(to right, rgba(255, 255, 255, 0.085) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.085) 1px, transparent 1px)'
            : 'linear-gradient(to right, rgba(56, 189, 248, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.05) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Iconic Square Minecraft Sun (Light) or Cratered Pixel Moon (Dark) in top-right */}
      <div className="absolute right-6 top-16 sm:right-14 sm:top-20">
        {isLight ? (
          <div className="relative flex items-center justify-center">
            <div className="absolute h-36 w-36 bg-[#FEF08A]/40 blur-2xl" />
            <svg
              width="78"
              height="78"
              viewBox="0 0 78 78"
              className="pixel-celestial-bob relative"
              fill="none"
            >
              {/* Classic Minecraft nested square sun */}
              <rect x="0" y="0" width="78" height="78" fill="#FDE047" opacity="0.32" />
              <rect x="8" y="8" width="62" height="62" fill="#FEF08A" opacity="0.72" />
              <rect x="16" y="16" width="46" height="46" fill="#FEF9C3" />
              <rect x="22" y="22" width="34" height="34" fill="#FFFFFF" />
            </svg>
          </div>
        ) : (
          <div className="relative flex items-center justify-center">
            <div className="absolute h-32 w-32 rounded-full bg-[#FDE047]/15 blur-xl" />
            <svg
              width="72"
              height="72"
              viewBox="0 0 72 72"
              className="pixel-celestial-bob relative"
              fill="none"
            >
              <rect x="16" y="4" width="40" height="8" fill="#FEF08A" />
              <rect x="8" y="12" width="56" height="8" fill="#FEF08A" />
              <rect x="4" y="20" width="64" height="32" fill="#FDE047" />
              <rect x="8" y="52" width="56" height="8" fill="#FACC15" />
              <rect x="16" y="60" width="40" height="8" fill="#FACC15" />
              <rect x="20" y="24" width="10" height="10" fill="#EAB308" opacity="0.45" />
              <rect x="44" y="38" width="12" height="8" fill="#EAB308" opacity="0.45" />
            </svg>
          </div>
        )}
      </div>

      {/* Twinkling Pixel Stars (Dark) / Soft Sky Motes (Light) */}
      {SPARKLES.map((s, idx) => (
        <span
          key={idx}
          className="pixel-star-twinkle absolute"
          style={{
            left: s.left,
            top: s.top,
            width: `${s.size}px`,
            height: `${s.size}px`,
            backgroundColor: isLight
              ? 'rgba(255, 255, 255, 0.55)'
              : idx % 3 === 0
                ? '#38BDF8'
                : '#FDE68A',
            animationDelay: s.delay,
            animationDuration: s.duration,
          }}
        />
      ))}

      {/* Multi-Depth Parallax Drifting Minecraft Voxel Clouds */}
      {PARALLAX_CLOUDS.map((cloud, idx) => (
        <div
          key={idx}
          data-cloud-layer="backdrop"
          className="pixel-cloud-drift absolute"
          style={{
            top: cloud.top,
            animationDuration: cloud.duration,
            animationDelay: cloud.delay,
          }}
        >
          <PixelCloudSprite
            width={cloud.width}
            variant={cloud.variant}
            isLight={isLight}
            className={isLight ? cloud.lightOpacity : cloud.darkOpacity}
          />
        </div>
      ))}

      {/* Blocky Minecraft Bottom Cloud Shelf Horizon in Light Mode */}
      {isLight && (
        <div className="absolute inset-x-0 bottom-0 opacity-75">
          <CloudHorizonBank className="h-14 sm:h-20" />
        </div>
      )}
    </div>
  );
}
