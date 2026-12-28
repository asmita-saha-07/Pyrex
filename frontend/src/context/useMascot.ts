import { createContext, useContext } from 'react';

export type LookListener = (lookX: number, lookY: number) => void;

export interface MascotContextValue {
  getLook: () => { x: number; y: number };
  subscribeLook: (listener: LookListener) => () => void;
  isCurious: boolean;
  isSleepy: boolean;
  celebrateSignal: number;
  waveSignal: number;
  isLessonActive: boolean;
  setCurious: (val: boolean) => void;
  setLessonActive: (val: boolean) => void;
  triggerCelebrate: () => void;
  triggerWave: () => void;
}

export const MascotContext = createContext<MascotContextValue | undefined>(undefined);

export function useMascot(): MascotContextValue {
  const ctx = useContext(MascotContext);
  if (!ctx) {
    throw new Error('useMascot must be used inside MascotProvider');
  }
  return ctx;
}
