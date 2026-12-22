import { useTheme } from '../context/useTheme';

interface PixelCloudProps {
  width: number;
  className?: string;
  isLight: boolean;
}

function PixelCloud({ width, className = '', isLight }: PixelCloudProps) {
  const mainFill = isLight ? '#FFFFFF' : '#131D3B';
  const shadeFill = isLight ? '#D7EEFF' : '#0B1228';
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
      {/* Stepped pixel cloud silhouette */}
      <rect x="34" y="4" width="38" height="12" fill={mainFill} />
      <rect x="20" y="14" width="68" height="14" fill={mainFill} />
      <rect x="6" y="26" width="102" height="18" fill={mainFill} />
      <rect x="0" y="38" width="120" height="12" fill={mainFill} />
      {/* Subtle underside pixel shading */}
      <rect x="0" y="48" width="120" height="6" fill={shadeFill} />
      <rect x="10" y="54" width="96" height="4" fill={shadeFill} opacity="0.6" />
    </svg>
  );
}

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

/**
 * Global animated pixel backdrop shared across all pages in both modes:
 * - Light (White) mode: bright sky-blue gradient, glowing pixel sun, drifting white pixel clouds, sparkles.
 * - Dark mode: #000018 midnight space, glowing pixel moon, drifting indigo pixel clouds, twinkling stars.
 */
export function AnimatedPixelBackdrop() {
  const { isLight } = useTheme();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-300"
      style={{
        background: isLight
          ? 'linear-gradient(180deg, #A3D9FF 0%, #CBE8FF 48%, #E6F4FF 100%)'
          : '#000018',
      }}
    >
      {/* Subtle pixel grid overlay */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: isLight
            ? 'linear-gradient(to right, rgba(59, 130, 246, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(59, 130, 246, 0.06) 1px, transparent 1px)'
            : 'linear-gradient(to right, rgba(56, 189, 248, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.05) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Pixel Sun (Light) or Pixel Moon (Dark) in top-right */}
      <div className="absolute right-6 top-16 sm:right-14 sm:top-20">
        {isLight ? (
          <div className="relative flex items-center justify-center">
            <div className="h-28 w-28 rounded-full bg-[#FEF08A]/50 blur-xl" />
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
            </svg>
          </div>
        ) : (
          <div className="relative flex items-center justify-center">
            <div className="h-28 w-28 rounded-full bg-[#FDE047]/15 blur-xl" />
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

      {/* Twinkling Pixel Stars / Sparkles (same motion in both modes) */}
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

      {/* Drifting Pixel Clouds (same moving clouds in both white & dark mode) */}
      <div
        className="pixel-cloud-drift absolute top-[9%]"
        style={{ animationDuration: '58s', animationDelay: '-12s' }}
      >
        <PixelCloud width={180} isLight={isLight} className="opacity-95" />
      </div>

      <div
        className="pixel-cloud-drift absolute top-[24%]"
        style={{ animationDuration: '74s', animationDelay: '-38s' }}
      >
        <PixelCloud width={135} isLight={isLight} className="opacity-85" />
      </div>

      <div
        className="pixel-cloud-drift absolute top-[44%]"
        style={{ animationDuration: '64s', animationDelay: '-22s' }}
      >
        <PixelCloud width={205} isLight={isLight} className="opacity-90" />
      </div>

      <div
        className="pixel-cloud-drift absolute top-[66%]"
        style={{ animationDuration: '82s', animationDelay: '-50s' }}
      >
        <PixelCloud width={150} isLight={isLight} className="opacity-80" />
      </div>

      <div
        className="pixel-cloud-drift absolute top-[84%]"
        style={{ animationDuration: '68s', animationDelay: '-8s' }}
      >
        <PixelCloud width={165} isLight={isLight} className="opacity-85" />
      </div>
    </div>
  );
}
