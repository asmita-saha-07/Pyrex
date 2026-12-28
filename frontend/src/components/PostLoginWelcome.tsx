import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WelcomeAnimationVariant } from '../context/useAuth';
import { useMascot } from '../context/useMascot';
import { playCelebrationFanfare } from '../utils/soundEffects';
import { RiveMascot } from './RiveMascot';

interface PostLoginWelcomeProps {
  visible: boolean;
  username?: string;
  variant?: WelcomeAnimationVariant;
  courseTitle?: string | null;
  onComplete: () => void;
}

const VARIANT_TOKENS: Record<WelcomeAnimationVariant, string[]> = {
  login: ['Hi', '!', 'Welcome', '!'],
  register: ['Welcome', 'Aboard', '!'],
  course_complete: ['Course', 'Complete', '!'],
};

const CONFETTI = [
  { id: 'cf-1', left: '18%', top: '12%', color: '#FFD84D', rotate: 18, drift: -24, delay: 0.15 },
  { id: 'cf-2', left: '28%', top: '8%', color: '#38BDF8', rotate: -22, drift: 20, delay: 0.28 },
  { id: 'cf-3', left: '39%', top: '14%', color: '#F472B6', rotate: 32, drift: -16, delay: 0.12 },
  { id: 'cf-4', left: '52%', top: '9%', color: '#4ADE80', rotate: -14, drift: 18, delay: 0.34 },
  { id: 'cf-5', left: '63%', top: '13%', color: '#FFD84D', rotate: 26, drift: -20, delay: 0.2 },
  { id: 'cf-6', left: '74%', top: '10%', color: '#38BDF8', rotate: -30, drift: 22, delay: 0.1 },
  { id: 'cf-7', left: '84%', top: '14%', color: '#F472B6', rotate: 15, drift: -18, delay: 0.3 },
  { id: 'cf-8', left: '24%', top: '18%', color: '#4ADE80', rotate: -20, drift: 16, delay: 0.4 },
  { id: 'cf-9', left: '68%', top: '17%', color: '#A78BFA', rotate: 28, drift: -22, delay: 0.24 },
  { id: 'cf-10', left: '46%', top: '6%', color: '#FB923C', rotate: -18, drift: 14, delay: 0.18 },
];

const SPARKLES = [
  { id: 'sp-1', left: '14%', top: '24%', size: 22, delay: 0.25, duration: 1.9, color: '#FFD84D' },
  { id: 'sp-2', left: '84%', top: '22%', size: 20, delay: 0.4, duration: 2.1, color: '#FFFFFF' },
  { id: 'sp-3', left: '22%', top: '62%', size: 16, delay: 0.55, duration: 1.8, color: '#7DD3FC' },
  { id: 'sp-4', left: '78%', top: '58%', size: 24, delay: 0.35, duration: 2.0, color: '#FFD84D' },
  { id: 'sp-5', left: '30%', top: '18%', size: 14, delay: 0.65, duration: 1.7, color: '#FFFFFF' },
  { id: 'sp-6', left: '70%', top: '16%', size: 16, delay: 0.5, duration: 2.2, color: '#BAE6FD' },
  { id: 'sp-7', left: '18%', top: '44%', size: 13, delay: 0.75, duration: 1.6, color: '#FDE68A' },
  { id: 'sp-8', left: '86%', top: '42%', size: 15, delay: 0.3, duration: 1.9, color: '#FFFFFF' },
];

const BUBBLES = [
  { id: 'bb-1', left: '10%', bottom: '8%', size: 16, delay: 0.1, duration: 2.8, drift: 14 },
  { id: 'bb-2', left: '21%', bottom: '4%', size: 10, delay: 0.45, duration: 2.5, drift: -10 },
  { id: 'bb-3', left: '33%', bottom: '10%', size: 20, delay: 0.25, duration: 3.0, drift: 12 },
  { id: 'bb-4', left: '44%', bottom: '2%', size: 12, delay: 0.6, duration: 2.6, drift: -8 },
  { id: 'bb-5', left: '56%', bottom: '6%', size: 18, delay: 0.15, duration: 2.9, drift: 10 },
  { id: 'bb-6', left: '67%', bottom: '3%', size: 11, delay: 0.5, duration: 2.4, drift: -12 },
  { id: 'bb-7', left: '77%', bottom: '12%', size: 22, delay: 0.3, duration: 3.1, drift: 16 },
  { id: 'bb-8', left: '89%', bottom: '6%', size: 14, delay: 0.55, duration: 2.7, drift: -14 },
];

const PARTICLES = [
  { id: 'pt-1', left: '16%', top: '76%', size: 5, delay: 0.1, duration: 2.2 },
  { id: 'pt-2', left: '26%', top: '34%', size: 4, delay: 0.3, duration: 2.4 },
  { id: 'pt-3', left: '38%', top: '80%', size: 6, delay: 0.2, duration: 2.5 },
  { id: 'pt-4', left: '48%', top: '20%', size: 4, delay: 0.5, duration: 2.0 },
  { id: 'pt-5', left: '60%', top: '78%', size: 5, delay: 0.15, duration: 2.3 },
  { id: 'pt-6', left: '72%', top: '32%', size: 4, delay: 0.45, duration: 2.1 },
  { id: 'pt-7', left: '82%', top: '74%', size: 6, delay: 0.25, duration: 2.6 },
  { id: 'pt-8', left: '92%', top: '28%', size: 4, delay: 0.6, duration: 2.0 },
];

function SparkleIcon({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 1.5C12.7 7.1 16.9 11.3 22.5 12C16.9 12.7 12.7 16.9 12 22.5C11.3 16.9 7.1 12.7 1.5 12C7.1 11.3 11.3 7.1 12 1.5Z"
        fill={color}
      />
    </svg>
  );
}

/**
 * Full-screen cloud curtain half used to smoothly part aside and reveal the dashboard.
 */
function CloudCurtainHalf({
  side,
  parting,
  reduced,
}: {
  side: 'left' | 'right';
  parting: boolean;
  reduced: boolean;
}) {
  const isLeft = side === 'left';

  return (
    <motion.div
      aria-hidden="true"
      initial={{ x: '0%' }}
      animate={{ x: parting ? (isLeft ? '-112%' : '112%') : '0%' }}
      transition={
        reduced
          ? { duration: 0.25 }
          : { duration: 0.88, ease: [0.22, 1, 0.36, 1] }
      }
      className={`pointer-events-none absolute inset-y-0 z-10 w-[56vw] overflow-visible ${
        isLeft ? 'left-0' : 'right-0'
      }`}
    >
      {/* Main soft pastel sky curtain body */}
      <div
        className={`absolute inset-y-0 w-full ${
          isLeft
            ? 'bg-gradient-to-r from-[#BFE3FF] via-[#DFF1FF] to-[#F4FAFF]'
            : 'bg-gradient-to-l from-[#BFE3FF] via-[#DFF1FF] to-[#F4FAFF]'
        }`}
      />

      {/* Fluffy scalloped cloud puffs along the inner seam */}
      <div
        className={`absolute inset-y-0 flex w-28 flex-col justify-between py-0 sm:w-40 ${
          isLeft ? '-right-14 sm:-right-20' : '-left-14 sm:-left-20'
        }`}
      >
        {[0, 1, 2, 3, 4, 5].map((idx) => {
          const offsetClass =
            idx % 2 === 0
              ? isLeft
                ? 'translate-x-4'
                : '-translate-x-4'
              : isLeft
                ? '-translate-x-2'
                : 'translate-x-2';
          return (
            <div
              key={idx}
              className={`h-32 w-32 rounded-full bg-[#F5FBFF] shadow-[0_12px_32px_rgba(125,190,245,0.28)] sm:h-44 sm:w-44 ${offsetClass} -my-6`}
            />
          );
        })}
      </div>

      {/* Soft inner blue cloud depth puffs */}
      <div
        className={`absolute inset-y-0 flex w-24 flex-col justify-around sm:w-36 ${
          isLeft ? '-right-4 sm:-right-8' : '-left-4 sm:-left-8'
        }`}
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 w-28 rounded-full bg-[#D7EEFF]/75 sm:h-40 sm:w-40"
          />
        ))}
      </div>
    </motion.div>
  );
}

/**
 * Premium post-login welcome intro overlay.
 * Reuses the existing Pyrex mascot component without redesigning it,
 * plays a one-shot bounce -> wave/blink -> "Hi ! I Welcome !" -> cloud-part reveal.
 */
function WelcomeOverlayContent({
  username,
  variant = 'login',
  courseTitle,
  onComplete,
}: {
  username?: string;
  variant?: WelcomeAnimationVariant;
  courseTitle?: string | null;
  onComplete: () => void;
}) {
  const prefersReduced = Boolean(useReducedMotion());
  const { triggerWave, triggerCelebrate } = useMascot();
  const [phase, setPhase] = useState<'intro' | 'parting'>('intro');
  const [mascotSize, setMascotSize] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 128 : 164
  );
  const completedRef = useRef(false);
  const skipTimerRef = useRef<number | null>(null);
  const skipButtonRef = useRef<HTMLButtonElement>(null);
  const isFestive = variant === 'register' || variant === 'course_complete';
  const tokens = VARIANT_TOKENS[variant];

  const subtitle =
    variant === 'course_complete'
      ? courseTitle
        ? `Amazing work finishing ${courseTitle}!`
        : 'You mastered this Python adventure!'
      : variant === 'register'
        ? username
          ? `Your account is ready, ${username}! Let's begin!`
          : 'Your account is ready! Let the experiments begin!'
        : username
          ? `Ready for Python experiments, ${username}?`
          : 'Entering your Python lab...';

  const finishNow = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  // Responsive mascot size
  useEffect(() => {
    const handleResize = () => {
      setMascotSize(window.innerWidth < 640 ? 128 : 164);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Schedule the bounce -> wave/celebrate -> cloud-part reveal sequence
  useEffect(() => {
    if (prefersReduced) {
      const doneTimer = window.setTimeout(() => finishNow(), 750);
      return () => window.clearTimeout(doneTimer);
    }

    if (isFestive) {
      playCelebrationFanfare();
    }

    // Trigger the penguin mascot's wave (login/register) or celebratory jump (course_complete)
    const actionTimer = window.setTimeout(() => {
      if (variant === 'course_complete') triggerCelebrate();
      else triggerWave();
    }, 360);
    // Part the clouds after ~2.35s to reveal the dashboard
    const partTimer = window.setTimeout(() => setPhase('parting'), 2350);
    // Unmount cleanly once clouds finish parting
    const doneTimer = window.setTimeout(() => finishNow(), 3250);

    return () => {
      window.clearTimeout(actionTimer);
      window.clearTimeout(partTimer);
      window.clearTimeout(doneTimer);
    };
  }, [prefersReduced, isFestive, variant, triggerWave, triggerCelebrate, finishNow]);

  const triggerSkip = useCallback(() => {
    setPhase('parting');
    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
    }
    skipTimerRef.current = window.setTimeout(() => {
      skipTimerRef.current = null;
      finishNow();
    }, prefersReduced ? 50 : 450);
  }, [prefersReduced, finishNow]);

  // Move focus into the overlay and restore prior focus on unmount
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    skipButtonRef.current?.focus();
    return () => {
      if (skipTimerRef.current !== null) {
        window.clearTimeout(skipTimerRef.current);
      }
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, []);

  // Allow Escape key to skip
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerSkip]);

  const handleSkip = () => {
    triggerSkip();
  };

  return (
    <motion.div
      key="pyrex-post-login-welcome"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Pyrex"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReduced ? 0.2 : 0.28 }}
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden ${
        phase === 'parting' ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
          {/* Soft pastel sky backing that dissolves as the clouds part */}
          <motion.div
            aria-hidden="true"
            animate={{ opacity: phase === 'parting' ? 0 : 1 }}
            transition={{ duration: prefersReduced ? 0.25 : 0.72, ease: 'easeOut' }}
            className="absolute inset-0 bg-[linear-gradient(180deg,#B9E0FF_0%,#D9F0FF_48%,#F1F9FF_100%)]"
          />

          {/* Parting left & right cloud curtains */}
          <CloudCurtainHalf side="left" parting={phase === 'parting'} reduced={prefersReduced} />
          <CloudCurtainHalf side="right" parting={phase === 'parting'} reduced={prefersReduced} />

          {/* Atmospheric particles: floating sparkles, bubbles & subtle motes */}
          {!prefersReduced && (
            <motion.div
              aria-hidden="true"
              animate={{ opacity: phase === 'parting' ? 0 : 1 }}
              transition={{ duration: 0.45 }}
              className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
            >
              {/* Soft warm halo behind mascot */}
              <motion.div
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: [0.92, 1.06, 1], opacity: 0.85 }}
                transition={{ duration: 1.1, ease: 'easeOut' }}
                className="absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.92)_0%,rgba(186,230,253,0.45)_52%,rgba(186,230,253,0)_74%)] sm:h-[28rem] sm:w-[28rem]"
              />

              {/* Twinkling 4-point sparkles */}
              {SPARKLES.map((s) => (
                <motion.span
                  key={s.id}
                  style={{ left: s.left, top: s.top }}
                  initial={{ scale: 0, opacity: 0, rotate: -15 }}
                  animate={{
                    scale: [0, 1.15, 0.85, 1.1, 0.9],
                    opacity: [0, 1, 0.75, 1, 0.6],
                    rotate: [-15, 12, -6, 18, 0],
                  }}
                  transition={{
                    duration: s.duration,
                    delay: s.delay,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    ease: 'easeInOut',
                  }}
                  className="absolute drop-shadow-[0_2px_8px_rgba(255,216,77,0.45)]"
                >
                  <SparkleIcon size={s.size} color={s.color} />
                </motion.span>
              ))}

              {/* Rising translucent sky bubbles */}
              {BUBBLES.map((b) => (
                <motion.span
                  key={b.id}
                  style={{
                    left: b.left,
                    bottom: b.bottom,
                    width: b.size,
                    height: b.size,
                  }}
                  initial={{ y: 12, opacity: 0, scale: 0.7 }}
                  animate={{
                    y: [-10, -145],
                    x: [0, b.drift],
                    opacity: [0, 0.78, 0.55, 0],
                    scale: [0.75, 1.05, 0.95],
                  }}
                  transition={{
                    duration: b.duration,
                    delay: b.delay,
                    ease: 'easeOut',
                  }}
                  className="absolute rounded-full border border-white/80 bg-[radial-gradient(circle_at_32%_30%,rgba(255,255,255,0.95)_0%,rgba(186,230,253,0.35)_58%,rgba(125,211,252,0.18)_100%)] shadow-[0_2px_10px_rgba(56,189,248,0.2)]"
                />
              ))}

              {/* Subtle floating light motes */}
              {PARTICLES.map((p) => (
                <motion.span
                  key={p.id}
                  style={{
                    left: p.left,
                    top: p.top,
                    width: p.size,
                    height: p.size,
                  }}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{
                    opacity: [0, 0.8, 0.35, 0.75, 0],
                    y: [8, -28, -52],
                  }}
                  transition={{
                    duration: p.duration,
                    delay: p.delay,
                    ease: 'easeInOut',
                  }}
                  className="absolute rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                />
              ))}

              {/* Celebratory falling confetti for register & course completion */}
              {isFestive &&
                CONFETTI.map((c) => (
                  <motion.span
                    key={c.id}
                    style={{ left: c.left, top: c.top, backgroundColor: c.color }}
                    initial={{ y: -20, x: 0, opacity: 0, rotate: c.rotate, scale: 0.7 }}
                    animate={{
                      y: [0, 260, 420],
                      x: [0, c.drift, c.drift * 1.3],
                      opacity: [0, 1, 0.9, 0],
                      rotate: [c.rotate, c.rotate + 180, c.rotate + 320],
                      scale: [0.8, 1.1, 0.9],
                    }}
                    transition={{
                      duration: 2.4,
                      delay: c.delay,
                      ease: 'easeOut',
                    }}
                    className="absolute h-3 w-2 rounded-[2px] shadow-sm"
                  />
                ))}
            </motion.div>
          )}

          {/* Skip button for accessibility & convenience */}
          <button
            ref={skipButtonRef}
            type="button"
            onClick={handleSkip}
            className="absolute top-5 right-5 z-40 rounded-full border-2 border-[#7CC4FA]/70 bg-white/75 px-4 py-1.5 text-xs font-extrabold tracking-wide text-[#0B3B66] backdrop-blur-sm transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          >
            Skip
          </button>

          {/* Center Hero Stage: Mascot + Animated Welcome Text */}
          <motion.div
            animate={
              phase === 'parting'
                ? prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: -28, scale: 0.92 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            transition={{ duration: prefersReduced ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-30 flex flex-col items-center px-6 text-center"
          >
            {/* Existing Pyrex mascot asset with playful spring bounce entrance */}
            <motion.div
              initial={
                prefersReduced
                  ? { opacity: 0 }
                  : { y: 120, scale: 0.62, opacity: 0, rotate: -6 }
              }
              animate={
                prefersReduced
                  ? { opacity: 1 }
                  : {
                      y: [120, -18, 6, 0],
                      scale: [0.62, 1.12, 0.96, 1],
                      opacity: [0, 1, 1, 1],
                      rotate: [-6, 4, -2, 0],
                    }
              }
              transition={
                prefersReduced
                  ? { duration: 0.25 }
                  : {
                      duration: 0.72,
                      times: [0, 0.56, 0.8, 1],
                      ease: [0.22, 1, 0.36, 1],
                    }
              }
              className="relative mb-4 select-none"
            >
              {/* Soft ground glow under mascot */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-6 -bottom-1 left-6 h-5 rounded-full bg-[#38BDF8]/25 blur-md"
              />
              <motion.div
                animate={
                  prefersReduced
                    ? {}
                    : { y: [0, -6, 0] }
                }
                transition={{
                  duration: 2.0,
                  delay: 0.75,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              >
                <RiveMascot size={mascotSize} interactive={false} />
              </motion.div>
            </motion.div>

            {/* Animated headline reveal */}
            <h1 className="font-silkscreen flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-3xl font-bold tracking-tight text-[#0C3559] drop-shadow-[0_3px_0_rgba(255,255,255,0.95)] sm:text-5xl">
              {tokens.map((token, idx) => (
                <motion.span
                  key={`${variant}-${token}-${idx}`}
                  initial={
                    prefersReduced
                      ? { opacity: 0 }
                      : { opacity: 0, y: 22, scale: 0.84 }
                  }
                  animate={
                    prefersReduced
                      ? { opacity: 1 }
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  transition={
                    prefersReduced
                      ? { duration: 0.22 }
                      : {
                          delay: 0.5 + idx * 0.085,
                          type: 'spring',
                          stiffness: 340,
                          damping: 20,
                        }
                  }
                  className={
                    token === '!'
                      ? 'text-[#0284C7]'
                      : token === 'Welcome' || token === 'Complete'
                        ? 'text-[#075985]'
                        : ''
                  }
                >
                  {token}
                </motion.span>
              ))}
            </h1>

            {/* Subtle cozy subtitle pill */}
            <motion.p
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={{
                delay: prefersReduced ? 0.05 : 0.95,
                duration: 0.4,
                ease: 'easeOut',
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-white/90 bg-white/75 px-4 py-1.5 text-xs font-extrabold text-[#1E5380] shadow-[0_6px_20px_rgba(56,189,248,0.18)] backdrop-blur-sm sm:text-sm"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.85)]"
              />
              {subtitle}
            </motion.p>
          </motion.div>
    </motion.div>
  );
}

export function PostLoginWelcome({
  visible,
  username,
  variant = 'login',
  courseTitle,
  onComplete,
}: PostLoginWelcomeProps) {
  return (
    <AnimatePresence>
      {visible && (
        <WelcomeOverlayContent
          key={`welcome-${variant}`}
          username={username}
          variant={variant}
          courseTitle={courseTitle}
          onComplete={onComplete}
        />
      )}
    </AnimatePresence>
  );
}
