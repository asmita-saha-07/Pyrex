import { useReducedMotion } from 'framer-motion';
import { LottieLight as Lottie } from 'lottie-react';
import {
  pixelHourglassLottie,
  retroCoinLottie,
  slitheringSnakeLottie,
} from '../animations/lottieData';

export function PixelHourglassLoader({
  size = 44,
  label = 'Loading...',
}: {
  size?: number;
  label?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      className="inline-flex flex-col items-center justify-center gap-2"
      role="status"
      aria-label={label}
    >
      <Lottie
        src={pixelHourglassLottie}
        loop={!prefersReduced}
        autoplay={!prefersReduced}
        style={{ width: size, height: size }}
      />
      {label && (
        <span className="font-silkscreen text-xs font-bold tracking-wider text-slate-300">
          {label}
        </span>
      )}
    </div>
  );
}

export function RetroCoinAnimation({ size = 28 }: { size?: number }) {
  const prefersReduced = useReducedMotion();

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Lottie
        src={retroCoinLottie}
        loop={!prefersReduced}
        autoplay={!prefersReduced}
        style={{ width: size, height: size }}
      />
    </span>
  );
}

export function SlitheringLoaderBar({
  width = 160,
  label,
}: {
  width?: number;
  label?: string;
}) {
  const prefersReduced = useReducedMotion();
  const height = Math.round(width * 0.18);

  return (
    <div
      className="inline-flex flex-col items-center gap-1"
      role="status"
      aria-label={label ?? 'Processing'}
    >
      <Lottie
        src={slitheringSnakeLottie}
        loop={!prefersReduced}
        autoplay={!prefersReduced}
        style={{ width, height }}
      />
      {label && <span className="font-code text-xs font-bold text-[#58CC02]">{label}</span>}
    </div>
  );
}
