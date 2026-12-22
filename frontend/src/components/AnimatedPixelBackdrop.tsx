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
  // High wispy layer (slow, soft depth)
  { top: '6%', width: 148, variant: 'wispy', duration: '92s', delay: '-18s', lightOpacity: 'opacity-75', darkOpacity: 'opacity-55' },
  { top: '16%', width: 126, variant: 'wispy', duration: '104s', delay: '-64s', lightOpacity: 'opacity-65', darkOpacity: 'opacity-45' },
  // Mid billowing layer
  { top: '11%', width: 196, variant: 'fluffy', duration: '66s', delay: '-10s', lightOpacity: 'opacity-95', darkOpacity: 'opacity-80' },
  { top: '27%', width: 152, variant: 'cumulus', duration: '76s', delay: '-42s', lightOpacity: 'opacity-90', darkOpacity: 'opacity-70' },
  { top: '42%', width: 224, variant: 'fluffy', duration: '62s', delay: '-24s', lightOpacity: 'opacity-90', darkOpacity: 'opacity-75' },
  { top: '56%', width: 142, variant: 'wispy', duration: '84s', delay: '-56s', lightOpacity: 'opacity-80', darkOpacity: 'opacity-60' },
  // Lower foreground layer
  { top: '68%', width: 184, variant: 'cumulus', duration: '70s', delay: '-48s', lightOpacity: 'opacity-85', darkOpacity: 'opacity-65' },
  { top: '81%', width: 168, variant: 'fluffy', duration: '60s', delay: '-8s', lightOpacity: 'opacity-90', darkOpacity: 'opacity-70' },
];

/**
 * Global animated pixel backdrop shared across all pages in both modes:
 * - Light mode: luminous sky-blue gradient, radiant pixel sun with beams, 3-depth drifting white pixel clouds,
 *   sparkle motes, and a soft horizon cloud bank along the bottom.
 * - Dark mode: #000018 midnight space, glowing cratered pixel moon, drifting indigo clouds, twinkling stars.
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
          ? 'linear-gradient(180deg, #7CC9FF 0%, #B4E2FF 38%, #DBF1FF 74%, #EFF9FF 100%)'
          : 'linear-gradient(180deg, #000018 0%, #040826 60%, #081034 100%)',
      }}
    >
      {/* Subtle pixel grid overlay */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: isLight
            ? 'linear-gradient(to right, rgba(14, 165, 233, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(14, 165, 233, 0.055) 1px, transparent 1px)'
            : 'linear-gradient(to right, rgba(56, 189, 248, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.05) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Pixel Sun (Light) or Pixel Moon (Dark) in top-right */}
      <div className="absolute right-6 top-16 sm:right-14 sm:top-20">
        {isLight ? (
          <div className="relative flex items-center justify-center">
            <div className="absolute h-40 w-40 rounded-full bg-[#FEF08A]/55 blur-2xl" />
            <svg
              width="82"
              height="82"
              viewBox="0 0 82 82"
              className="pixel-celestial-bob relative"
              fill="none"
            >
              {/* Stepped pixel sun rays */}
              <rect x="38" y="0" width="6" height="8" fill="#FEF08A" />
              <rect x="38" y="74" width="6" height="8" fill="#FDE047" />
              <rect x="0" y="38" width="8" height="6" fill="#FEF08A" />
              <rect x="74" y="38" width="8" height="6" fill="#FDE047" />
              <rect x="11" y="11" width="6" height="6" fill="#FEF08A" />
              <rect x="65" y="11" width="6" height="6" fill="#FEF08A" />
              <rect x="11" y="65" width="6" height="6" fill="#FACC15" />
              <rect x="65" y="65" width="6" height="6" fill="#FACC15" />
              {/* Pixel sun core */}
              <rect x="21" y="13" width="40" height="8" fill="#FEF08A" />
              <rect x="13" y="21" width="56" height="8" fill="#FEF08A" />
              <rect x="9" y="29" width="64" height="24" fill="#FDE047" />
              <rect x="13" y="53" width="56" height="8" fill="#FACC15" />
              <rect x="21" y="61" width="40" height="8" fill="#FACC15" />
              {/* Crisp pixel specular highlight */}
              <rect x="23" y="23" width="12" height="6" fill="#FFFFFF" opacity="0.65" />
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

      {/* Twinkling Pixel Stars / Sky Sparkles */}
      {SPARKLES.map((s, idx) => (
        <span
          key={idx}
          className="pixel-star-twinkle absolute"
          style={{
            left: s.left,
            top: s.top,
            width: `${s.size}px`,
            height: `${s.size}px`,
            backgroundColor: isLight ? '#FFFFFF' : idx % 3 === 0 ? '#38BDF8' : '#FDE68A',
            animationDelay: s.delay,
            animationDuration: s.duration,
          }}
        />
      ))}

      {/* Multi-Depth Parallax Drifting Pixel Clouds */}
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

      {/* Dreamy Bottom Cloud Bank Horizon in Light Mode */}
      {isLight && (
        <div className="absolute inset-x-0 bottom-0 opacity-75">
          <CloudHorizonBank className="h-16 sm:h-20" />
        </div>
      )}
    </div>
  );
}
