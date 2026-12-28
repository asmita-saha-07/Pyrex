let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function withRunningAudioContext(fn: (ctx: AudioContext) => void) {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'running') {
    fn(ctx);
    return;
  }
  if (ctx.state === 'suspended') {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running') fn(ctx);
      })
      .catch(() => {
        // Ignore autoplay policy restrictions cleanly
      });
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'triangle'
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Play a crisp game-like sound effect for answer feedback.
 */
export function playFeedbackTone(kind: 'success' | 'error') {
  withRunningAudioContext((ctx) => {
    if (kind === 'success') {
      // Cheerful ascending chime (C5 -> E5 -> G5)
      playTone(ctx, 523.25, 0, 0.14, 0.085, 'triangle');
      playTone(ctx, 659.25, 0.085, 0.15, 0.09, 'triangle');
      playTone(ctx, 783.99, 0.17, 0.28, 0.1, 'sine');
    } else {
      // Soft gentle descending "oops" tone (E4 -> C4)
      playTone(ctx, 329.63, 0, 0.15, 0.08, 'sine');
      playTone(ctx, 261.63, 0.11, 0.24, 0.075, 'triangle');
    }
  });
}

/**
 * Play a celebratory sparkle fanfare when completing a course or registering.
 */
export function playCelebrationFanfare() {
  withRunningAudioContext((ctx) => {
    playTone(ctx, 523.25, 0, 0.14, 0.075, 'triangle');
    playTone(ctx, 659.25, 0.09, 0.14, 0.08, 'triangle');
    playTone(ctx, 783.99, 0.18, 0.16, 0.085, 'triangle');
    playTone(ctx, 1046.5, 0.28, 0.42, 0.1, 'sine');
  });
}
