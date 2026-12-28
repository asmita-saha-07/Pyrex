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
 * Lively interactive Pyrex smart chubby penguin mascot backed by Rive state-machine hooks
 * with synchronized eye-tracking, page-load wave, curious head-tilts,
 * celebratory jumps, PhD cap tassel sway, and sleepy blinking loops.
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
    const intervalMs = isSleepy ? 2200 : 3400;
    let blinkTimeout: number | null = null;
    const id = window.setInterval(() => {
      setBlink(true);
      blinkTimeout = window.setTimeout(() => setBlink(false), isSleepy ? 480 : 150);
    }, intervalMs);
    return () => {
      window.clearInterval(id);
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
    };
  }, [isSleepy, prefersReduced]);

  const pupilOffsetX = prefersReduced ? 0 : (lookX / 100) * 2.8;
  const pupilOffsetY = prefersReduced ? 0 : (lookY / 100) * 2.2;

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
            ? 'Woot! +XP!'
            : isSleepy
              ? 'Zzz... nudge me!'
              : isCurious
                ? 'Ooh, clever code!'
                : isWaving
                  ? 'Hi! Welcome!'
                  : 'Ready to experiment!'}
        </motion.div>
      )}

      <motion.button
        type="button"
        onClick={triggerCelebrate}
        aria-label="Pyrex smart penguin mascot — click to cheer"
        animate={
          prefersReduced
            ? {}
            : {
                y: isJumping ? [0, -18, 0, -8, 0] : isSleepy ? [0, 2, 0] : 0,
                rotate: isCurious ? -8 : isJumping ? [0, -6, 6, 0] : 0,
                scale: isJumping ? [1, 1.08, 0.96, 1] : 1,
              }
        }
        transition={{ duration: isJumping ? 0.65 : 0.35, type: 'spring', stiffness: 280, damping: 16 }}
        className="relative rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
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
            {/* Ground shadow */}
            <ellipse cx="60" cy="113" rx="34" ry="5" fill="#050814" fillOpacity="0.4" />

            {/* Cute Webbed Feet */}
            <ellipse cx="44" cy="107" rx="11" ry="5.5" fill="#F59E0B" stroke="#B45309" strokeWidth="2.2" />
            <ellipse cx="76" cy="107" rx="11" ry="5.5" fill="#F59E0B" stroke="#B45309" strokeWidth="2.2" />

            {/* Left Flipper */}
            <motion.path
              d="M27 58 C12 68, 12 88, 25 92 L34 68 Z"
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="2.5"
              strokeLinejoin="round"
              animate={isJumping ? { rotate: 32 } : { rotate: 0 }}
              style={{ originX: '32px', originY: '64px' }}
            />

            {/* Right Flipper (Waves!) */}
            <motion.path
              d={
                isWaving || isJumping
                  ? 'M94 60 C112 44, 112 24, 97 34 L87 68 Z'
                  : 'M93 58 C108 68, 108 88, 95 92 L86 68 Z'
              }
              fill="#1E293B"
              stroke="#0F172A"
              strokeWidth="2.5"
              strokeLinejoin="round"
              animate={
                isWaving && !prefersReduced
                  ? { rotate: [0, -20, 14, -14, 0] }
                  : { rotate: 0 }
              }
              transition={{ duration: 0.9, repeat: isWaving ? 1 : 0 }}
              style={{ originX: '88px', originY: '64px' }}
            />

            {/* Chubby Plump Penguin Body */}
            <ellipse cx="60" cy="69" rx="36" ry="39" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
            <path d="M36 46 Q46 34 62 35" stroke="#475569" strokeWidth="3" strokeLinecap="round" opacity="0.65" />

            {/* Snow-White Fluffy Belly + Heart-Shaped Face Patch */}
            <path
              d="M34 55 C34 40, 52 38, 60 47 C68 38, 86 40, 86 55 C86 66, 83 72, 83 78 C83 96, 73 105, 60 105 C47 105, 37 96, 37 78 C37 72, 34 66, 34 55 Z"
              fill="#F8FAFC"
            />
            <ellipse cx="60" cy="86" rx="18" ry="14" fill="#FFFFFF" opacity="0.85" />

            {/* Rosy Cheeks */}
            <ellipse cx="37" cy="62" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.72" />
            <ellipse cx="83" cy="62" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.72" />

            {/* Dynamic Eye-Tracking Pupils / Blink / Sleepy / Celebrate */}
            {isJumping ? (
              <>
                <path d="M39 55 Q46 46 53 55" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
                <path d="M67 55 Q74 46 81 55" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
              </>
            ) : blink || isSleepy ? (
              <>
                <path d="M39 54 Q46 59 53 54" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                <path d="M67 54 Q74 59 81 54" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                {!blink && (
                  <>
                    <circle cx={46 + pupilOffsetX * 0.35} cy={55.5} r="4" fill="#0F172A" opacity="0.5" />
                    <circle cx={74 + pupilOffsetX * 0.35} cy={55.5} r="4" fill="#0F172A" opacity="0.5" />
                  </>
                )}
              </>
            ) : (
              <>
                <circle cx={46 + pupilOffsetX} cy={54 + pupilOffsetY} r="6.5" fill="#0F172A" />
                <circle cx={48.2 + pupilOffsetX} cy={51.8 + pupilOffsetY} r="2.2" fill="#FFFFFF" />
                <circle cx={74 + pupilOffsetX} cy={54 + pupilOffsetY} r="6.5" fill="#0F172A" />
                <circle cx={76.2 + pupilOffsetX} cy={51.8 + pupilOffsetY} r="2.2" fill="#FFFFFF" />
              </>
            )}

            {/* Smart Round Spectacles */}
            <circle cx="46" cy="54" r="11.5" stroke="#334155" strokeWidth="2.8" fill="#38BDF8" fillOpacity="0.12" />
            <circle cx="74" cy="54" r="11.5" stroke="#334155" strokeWidth="2.8" fill="#38BDF8" fillOpacity="0.12" />
            <path d="M57.5 53 H62.5" stroke="#334155" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M30 51 L34.5 53" stroke="#334155" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M90 51 L85.5 53" stroke="#334155" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M39 48 L42 45" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
            <path d="M67 48 L70 45" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />

            {/* Cute Penguin Beak */}
            <path d="M53 60 Q60 57 67 60 Q60 70 53 60 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />

            {/* Blue Bowtie */}
            <path d="M60 76 L46 70 V82 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
            <path d="M60 76 L74 70 V82 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
            <rect x="56.5" y="72.5" width="7" height="7" rx="2.5" fill="#0284C7" stroke="#075985" strokeWidth="1.6" />

            {/* PhD Graduation Cap (Mortarboard) with Golden Tassel */}
            <rect x="44" y="27" width="32" height="10" rx="3" fill="#0F172A" stroke="#020617" strokeWidth="2" />
            <polygon points="60,12 90,23 60,33 30,23" fill="#1E293B" stroke="#020617" strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="60" cy="22.5" r="2.6" fill="#FACC15" />
            <motion.g
              animate={isWaving || isJumping ? { rotate: [0, 12, -8, 0] } : { rotate: 0 }}
              transition={{ duration: 0.8 }}
              style={{ originX: '60px', originY: '22.5px' }}
            >
              <path d="M60 22.5 Q78 24 81 36" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              <circle cx="81" cy="38" r="3" fill="#FBBF24" stroke="#B45309" strokeWidth="1.2" />
            </motion.g>
          </svg>
        )}

        {/* Sleepy floating Zzz */}
        {isSleepy && !prefersReduced && (
          <motion.span
            animate={{ y: [-2, -12], opacity: [0.9, 0] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            className="font-pixel pointer-events-none absolute -top-2 -right-2 text-[10px] text-[#38BDF8]"
          >
            Z
          </motion.span>
        )}
      </motion.button>
    </div>
  );
}
