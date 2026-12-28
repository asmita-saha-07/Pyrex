import { createContext, useContext } from 'react';

export interface MascotContextValue {
  lookX: number; // -100 to 100
  lookY: number; // -100 to 100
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
