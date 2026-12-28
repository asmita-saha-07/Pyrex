import { useRive } from '@rive-app/react-canvas';
import { useEffect } from 'react';
import { useMascot } from '../context/useMascot';

interface RiveRuntimeCanvasProps {
  src: string;
  size: number;
  onFallback: () => void;
}

/**
 * Lazy-loaded @rive-app/react-canvas integration with MascotStateMachine inputs
 * (lookX, lookY, isHovering, isSleepy, wave, celebrate). Only downloaded when
 * VITE_RIVE_MASCOT_URL is configured.
 */
export default function RiveRuntimeCanvas({ src, size, onFallback }: RiveRuntimeCanvasProps) {
  const { subscribeLook, isCurious, isSleepy, celebrateSignal, waveSignal } = useMascot();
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
      if (input.name === 'isHovering') input.value = isCurious;
      else if (input.name === 'isSleepy') input.value = isSleepy;
    }
  }, [rive, stateMachineName, isCurious, isSleepy]);

  useEffect(() => {
    if (!rive) return;
    return subscribeLook((lookX, lookY) => {
      const inputs = rive.stateMachineInputs(stateMachineName);
      if (!inputs) return;
      for (const input of inputs) {
        if (input.name === 'lookX') input.value = lookX;
        else if (input.name === 'lookY') input.value = lookY;
      }
    });
  }, [rive, stateMachineName, subscribeLook]);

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
