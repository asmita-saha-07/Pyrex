import { useRive } from '@rive-app/react-canvas';
import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useMascot } from '../context/useMascot';

interface RiveRuntimeCanvasProps {
  src: string;
  size: number;
  onFallback: () => void;
}

/**
 * Integrates @rive-app/react-canvas with MascotStateMachine inputs
 * (lookX, lookY, isHovering, isSleepy, wave, celebrate) when a .riv asset is configured.
 */
function RiveRuntimeCanvas({ src, size, onFallback }: RiveRuntimeCanvasProps) {
  const { lookX, lookY, isCurious, isSleepy, celebrateSignal, waveSignal } = useMascot();
  const stateMachineName = 'MascotStateMachine';

  const { rive, RiveComponent } = useRive({
    src,
    stateMachines: stateMachineName,
    autoplay: true,
    onLoadError: onFallback,
  });

  useEffect(() => {
    const inputs = rive?.stateMachineInputs(stateMachineName);
    if (!inputs) return;
    for (const input of inputs) {
      if (input.name === 'lookX') input.value = lookX;
      else if (input.name === 'lookY') input.value = lookY;
      else if (input.name === 'isHovering') input.value = isCurious;
      else if (input.name === 'isSleepy') input.value = isSleepy;
    }
  }, [rive, stateMachineName, lookX, lookY, isCurious, isSleepy]);

  useEffect(() => {
    if (waveSignal <= 0) return;
    const waveInput = rive?.stateMachineInputs(stateMachineName)?.find((i) => i.name === 'wave');
    waveInput?.fire();
  }, [rive, stateMachineName, waveSignal]);

  useEffect(() => {
    if (celebrateSignal <= 0) return;
    const celebrateInput = rive
      ?.stateMachineInputs(stateMachineName)
      ?.find((i) => i.name === 'celebrate');
    celebrateInput?.fire();
  }, [rive, stateMachineName, celebrateSignal]);

  return (
    <div style={{ width: size, height: size }}>
      <RiveComponent />
    </div>
  );
}

interface RiveMascotProps {
  size?: number;
  className?: string;
  showSpeechStatus?: boolean;
}

/**
 * Lively interactive Pyrex mascot backed by Rive state-machine hooks
 * with synchronized eye-tracking, page-load wave, curious head-tilts,
 * celebratory jumps, and 5s-idle sleepy blinking loops.
 */
export function RiveMascot({
  size = 86,
  className = '',
  showSpeechStatus = false,
}: RiveMascotProps) {
  const {
    lookX,
    lookY,
    isCurious,
    isSleepy,
    celebrateSignal,
    waveSignal,
    triggerCelebrate,
  } = useMascot();
  const prefersReduced = useReducedMotion();
  const riveAssetUrl = import.meta.env.VITE_RIVE_MASCOT_URL as string | undefined;
  const [useFallback, setUseFallback] = useState(!riveAssetUrl);
  const [clearedCelebrateSignal, setClearedCelebrateSignal] = useState(0);
  const [clearedWaveSignal, setClearedWaveSignal] = useState(0);
  const [blink, setBlink] = useState(false);

  const isWaving = !prefersReduced && waveSignal > clearedWaveSignal;
  const isJumping = !prefersReduced && celebrateSignal > clearedCelebrateSignal;

  // Page-load / trigger wave
  useEffect(() => {
    if (!isWaving) return;
    const t = window.setTimeout(() => setClearedWaveSignal(waveSignal), 1400);
    return () => window.clearTimeout(t);
  }, [isWaving, waveSignal]);

  // Celebratory jump trigger
  useEffect(() => {
    if (!isJumping) return;
    const t = window.setTimeout(() => setClearedCelebrateSignal(celebrateSignal), 700);
    return () => window.clearTimeout(t);
  }, [isJumping, celebrateSignal]);

  // Natural blinking & sleepy slow-blink loop
  useEffect(() => {
    if (prefersReduced) return;
    const intervalMs = isSleepy ? 2200 : 3800;
    let blinkTimeout: number | null = null;
    const id = window.setInterval(() => {
      setBlink(true);
      blinkTimeout = window.setTimeout(() => setBlink(false), isSleepy ? 500 : 140);
    }, intervalMs);
    return () => {
      window.clearInterval(id);
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
    };
  }, [isSleepy, prefersReduced]);

  const pupilOffsetX = prefersReduced ? 0 : (lookX / 100) * 3.2;
  const pupilOffsetY = prefersReduced ? 0 : (lookY / 100) * 2.6;

  return (
    <div className={`relative inline-flex flex-col items-center ${className}`}>
      {showSpeechStatus && (
        <motion.div
          key={`${isSleepy}-${isCurious}-${isJumping}`}
          initial={prefersReduced ? false : { opacity: 0, y: 4, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="mb-1.5 rounded-xl border-2 border-[#334155] bg-[#131F24] px-2.5 py-1 text-[11px] font-extrabold text-slate-200 shadow-lg"
        >
          {isJumping
            ? 'Hoot-ray! +XP!'
            : isSleepy
              ? 'Zzz... nudge me!'
              : isCurious
                ? 'Ooh, check this out!'
                : isWaving
                  ? 'Hoot! Welcome!'
                  : 'Watching your snake!'}
        </motion.div>
      )}

      <motion.button
        type="button"
        onClick={triggerCelebrate}
        aria-label="Pyrex interactive mascot — click to cheer"
        animate={
          prefersReduced
            ? {}
            : {
                y: isJumping ? [0, -18, 0, -8, 0] : isSleepy ? [0, 2, 0] : 0,
                rotate: isCurious ? -9 : isJumping ? [0, -6, 6, 0] : 0,
                scale: isJumping ? [1, 1.08, 0.96, 1] : 1,
              }
        }
        transition={{ duration: isJumping ? 0.65 : 0.35, type: 'spring', stiffness: 280, damping: 16 }}
        className="relative rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9600]"
      >
        {!useFallback && riveAssetUrl ? (
          <RiveRuntimeCanvas
            src={riveAssetUrl}
            size={size}
            onFallback={() => setUseFallback(true)}
          />
        ) : (
          <svg
            width={size}
            height={size}
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="drop-shadow-xl"
          >
            {/* Shadow */}
            <ellipse cx="60" cy="112" rx="34" ry="5" fill="#050814" fillOpacity="0.45" />
            {/* Talons */}
            <path d="M44 103 L40 110 M46 103 L46 111 M48 103 L52 110" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M72 103 L68 110 M74 103 L74 111 M76 103 L80 110" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />

            {/* Left Wing */}
            <motion.path
              d="M24 52 C12 60, 13 84, 27 89 L32 64 Z"
              fill="#EA580C"
              stroke="#9A3412"
              strokeWidth="2.5"
              strokeLinejoin="round"
              animate={
                isJumping
                  ? { rotate: 28 }
                  : { rotate: 0 }
              }
              style={{ originX: '30px', originY: '58px' }}
            />

            {/* Right Wing (Waves on load!) */}
            <motion.path
              d={
                isWaving || isJumping
                  ? 'M96 56 C110 38, 112 22, 97 30 L89 62 Z'
                  : 'M96 52 C108 60, 107 84, 93 89 L88 64 Z'
              }
              fill="#EA580C"
              stroke="#9A3412"
              strokeWidth="2.5"
              strokeLinejoin="round"
              animate={
                isWaving && !prefersReduced
                  ? { rotate: [0, -18, 14, -14, 0] }
                  : { rotate: 0 }
              }
              transition={{ duration: 0.9, repeat: isWaving ? 1 : 0 }}
              style={{ originX: '90px', originY: '58px' }}
            />

            {/* Ear Tufts */}
            <path d="M28 30 L21 12 L42 22 Z" fill="#FF9600" stroke="#9A3412" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M92 30 L99 12 L78 22 Z" fill="#FF9600" stroke="#9A3412" strokeWidth="2.5" strokeLinejoin="round" />

            {/* Chunky Rounded Owl Body */}
            <rect x="23" y="20" width="74" height="84" rx="36" fill="#FF9600" stroke="#9A3412" strokeWidth="3" />
            <ellipse cx="60" cy="81" rx="22" ry="18" fill="#FED7AA" />
            <path d="M51 78 Q55 82 59 78 M61 78 Q65 82 69 78" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />

            {/* Eye Discs */}
            <circle cx="44" cy="48" r="15" fill="#FFF7ED" />
            <circle cx="76" cy="48" r="15" fill="#FFF7ED" />

            {/* Dynamic Eye-Tracking Pupils / Blink / Sleepy / Celebrate */}
            {isJumping ? (
              <>
                <path d="M36 49 Q44 40 52 49" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
                <path d="M68 49 Q76 40 84 49" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
              </>
            ) : blink || isSleepy ? (
              <>
                <path d="M36 49 Q44 53 52 49" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                <path d="M68 49 Q76 53 84 49" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                {!blink && (
                  <>
                    <circle cx={44 + pupilOffsetX * 0.4} cy={50} r="4.5" fill="#0F172A" opacity="0.55" />
                    <circle cx={76 + pupilOffsetX * 0.4} cy={50} r="4.5" fill="#0F172A" opacity="0.55" />
                  </>
                )}
              </>
            ) : (
              <>
                <circle cx={44 + pupilOffsetX} cy={48 + pupilOffsetY} r="7" fill="#0F172A" />
                <circle cx={46.5 + pupilOffsetX} cy={45.5 + pupilOffsetY} r="2.3" fill="#FFFFFF" />
                <circle cx={76 + pupilOffsetX} cy={48 + pupilOffsetY} r="7" fill="#0F172A" />
                <circle cx={78.5 + pupilOffsetX} cy={45.5 + pupilOffsetY} r="2.3" fill="#FFFFFF" />
              </>
            )}

            {/* Round Glasses */}
            <circle cx="44" cy="48" r="16.5" stroke="#1E293B" strokeWidth="3.6" fill="#38BDF8" fillOpacity="0.1" />
            <circle cx="76" cy="48" r="16.5" stroke="#1E293B" strokeWidth="3.6" fill="#38BDF8" fillOpacity="0.1" />
            <path d="M59.5 47 H60.5" stroke="#1E293B" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M23 45 L27.5 47" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
            <path d="M97 45 L92.5 47" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />

            {/* Beak */}
            <path d="M55 56 L65 56 L60 65 Z" fill="#FACC15" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />

            {/* Blue Bowtie */}
            <path d="M60 71 L45 64 V78 Z" fill="#1CB0F6" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
            <path d="M60 71 L75 64 V78 Z" fill="#1CB0F6" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
            <rect x="56" y="67" width="8" height="8" rx="2.5" fill="#0284C7" stroke="#075985" strokeWidth="1.8" />
          </svg>
        )}

        {/* Sleepy floating Zzz */}
        {isSleepy && !prefersReduced && (
          <motion.span
            animate={{ y: [-2, -12], opacity: [0.9, 0] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            className="font-pixel pointer-events-none absolute -top-2 -right-2 text-[10px] text-[#1CB0F6]"
          >
            Z
          </motion.span>
        )}
      </motion.button>
    </div>
  );
}
