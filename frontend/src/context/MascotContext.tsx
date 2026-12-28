import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MascotContext, type LookListener } from './useMascot';

export function MascotProvider({ children }: { children: ReactNode }) {
  // Store high-frequency pointer tracking in refs + RAF-throttled subscriber set
  // so moving the mouse NEVER re-renders AppShell or page trees.
  const lookRef = useRef({ x: 0, y: 0 });
  const listenersRef = useRef<Set<LookListener>>(new Set());
  const lookRafRef = useRef<number | null>(null);

  const [isCurious, setIsCurious] = useState(false);
  const [isSleepy, setIsSleepy] = useState(false);
  const [celebrateSignal, setCelebrateSignal] = useState(0);
  const [waveSignal, setWaveSignal] = useState(1); // Wave on initial page load
  const [lessonActiveCount, setLessonActiveCount] = useState(0);
  const idleTimerRef = useRef<number | null>(null);

  const scheduleIdle = useCallback(() => {
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      setIsSleepy(true);
    }, 5200);
  }, []);

  const resetIdle = useCallback(() => {
    setIsSleepy((prev) => (prev ? false : prev));
    scheduleIdle();
  }, [scheduleIdle]);

  const getLook = useCallback(() => lookRef.current, []);

  const subscribeLook = useCallback((listener: LookListener) => {
    listenersRef.current.add(listener);
    listener(lookRef.current.x, lookRef.current.y);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    scheduleIdle();

    const onPointerMove = (e: MouseEvent) => {
      const nx = Math.max(-100, Math.min(100, ((e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1) * 100));
      const ny = Math.max(-100, Math.min(100, ((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1) * 100));
      lookRef.current.x = nx;
      lookRef.current.y = ny;

      if (lookRafRef.current === null && listenersRef.current.size > 0) {
        lookRafRef.current = window.requestAnimationFrame(() => {
          lookRafRef.current = null;
          const { x, y } = lookRef.current;
          listenersRef.current.forEach((fn) => fn(x, y));
        });
      }
      resetIdle();
    };

    const onActivity = () => resetIdle();

    window.addEventListener('mousemove', onPointerMove, { passive: true });
    window.addEventListener('keydown', onActivity);
    window.addEventListener('mousedown', onActivity);
    window.addEventListener('scroll', onActivity, { passive: true });

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      if (lookRafRef.current !== null) window.cancelAnimationFrame(lookRafRef.current);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('mousedown', onActivity);
      window.removeEventListener('scroll', onActivity);
    };
  }, [resetIdle, scheduleIdle]);

  const setCurious = useCallback((val: boolean) => setIsCurious(val), []);
  const setLessonActive = useCallback((val: boolean) => {
    setLessonActiveCount((c) => Math.max(0, c + (val ? 1 : -1)));
  }, []);
  const triggerCelebrate = useCallback(() => {
    resetIdle();
    setCelebrateSignal((c) => c + 1);
  }, [resetIdle]);
  const triggerWave = useCallback(() => {
    resetIdle();
    setWaveSignal((w) => w + 1);
  }, [resetIdle]);

  const isLessonActive = lessonActiveCount > 0;

  const value = useMemo(
    () => ({
      getLook,
      subscribeLook,
      isCurious,
      isSleepy,
      celebrateSignal,
      waveSignal,
      isLessonActive,
      setCurious,
      setLessonActive,
      triggerCelebrate,
      triggerWave,
    }),
    [
      getLook,
      subscribeLook,
      isCurious,
      isSleepy,
      celebrateSignal,
      waveSignal,
      isLessonActive,
      setCurious,
      setLessonActive,
      triggerCelebrate,
      triggerWave,
    ]
  );

  return <MascotContext.Provider value={value}>{children}</MascotContext.Provider>;
}
