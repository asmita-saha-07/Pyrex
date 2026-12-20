import {
  CheckCircle2,
  Heart,
  Lock,
  Play,
  RotateCcw,
  Terminal,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useMascot } from '../context/useMascot';
import { ApiError, runPythonCode, submitLesson } from '../services/api';
import type { Lesson, LessonSubmitResponse } from '../types/pyrex';
import { RetroCoinAnimation, SlitheringLoaderBar } from './LottieWidgets';
import { MascotSpeechBubble, OwlMascot } from './OwlMascot';

/**
 * Light-dismiss fallback for browsers lacking native <dialog closedby="any">.
 */
function attachDialogLightDismissFallback(dialog: HTMLDialogElement, onClose: () => void) {
  if ('closedBy' in HTMLDialogElement.prototype) {
    return () => {};
  }
  const isOutside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  const onDown = (e: PointerEvent) => {
    pressedOutside = isOutside(e);
  };
  const onUp = (e: PointerEvent) => {
    if (pressedOutside && isOutside(e)) {
      dialog.close();
      onClose();
    }
  };
  dialog.addEventListener('pointerdown', onDown);
  dialog.addEventListener('pointerup', onUp);
  return () => {
    dialog.removeEventListener('pointerdown', onDown);
    dialog.removeEventListener('pointerup', onUp);
  };
}

let sharedAudioCtx: AudioContext | null = null;

function playFeedbackTone(kind: 'success' | 'error') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    const ctx = sharedAudioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.setValueAtTime(170, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch {
    // Ignore audio context restrictions
  }
}

interface AuthGateModalProps {
  open: boolean;
  moduleTitle?: string;
  onClose: () => void;
}

/**
 * Native <dialog> modal shown when an unauthenticated user clicks Module 2+.
 */
export function AuthGateModal({ open, moduleTitle, onClose }: AuthGateModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const navigate = useNavigate();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }

    const cleanupFallback = attachDialogLightDismissFallback(dialog, onClose);
    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);
    return () => {
      cleanupFallback();
      dialog.removeEventListener('close', handleClose);
    };
  }, [open, onClose]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(92vw,480px)] rounded-3xl border-2 border-[#334155] bg-[#131F24] p-0 text-slate-100 shadow-2xl"
    >
      <div className="relative p-6 sm:p-8">
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close modal"
          className="absolute top-4 right-4 rounded-xl border border-slate-700 bg-[#0B101E] p-2 text-slate-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#FF9600]/40 bg-[#FF9600]/15 text-[#FF9600]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 id={titleId} className="font-silkscreen text-xl font-bold text-white">
            {moduleTitle ? `Unlock ${moduleTitle}` : 'Unlock the Full Adventure'}
          </h1>
        </div>

        <MascotSpeechBubble mood="wink" owlSize={74} className="mb-6">
          <p className="font-bold text-white">
            &ldquo;Create a free account to save your XP and unlock the rest of the adventure!&rdquo;
          </p>
        </MascotSpeechBubble>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            autoFocus
            onClick={() => {
              dialogRef.current?.close();
              navigate('/login?mode=signup');
            }}
            className="btn-3d w-full rounded-2xl border-b-4 border-[#CC7700] bg-[#FF9600] px-5 py-3.5 text-center text-sm font-black uppercase tracking-wider text-[#0B101E] hover:brightness-105 active:border-b-0"
          >
            Create Free Account
          </button>
          <button
            type="button"
            onClick={() => {
              dialogRef.current?.close();
              navigate('/login');
            }}
            className="btn-3d w-full rounded-2xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-5 py-3 text-center text-sm font-extrabold uppercase tracking-wider text-[#1CB0F6] hover:bg-[#263840] active:border-b-2"
          >
            I Already Have an Account
          </button>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="mt-1 py-2 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200"
          >
            Keep Exploring Module 1
          </button>
        </div>
      </div>
    </dialog>
  );
}

interface LessonWorkspaceProps {
  lesson: Lesson;
  moduleTitle: string;
  lessonIndex: number;
  totalLessons: number;
  hasNextLesson: boolean;
  onCompleteSuccess?: () => void;
  onNextLesson: () => void;
  onExit: () => void;
}

/**
 * Shared Duolingo-style interactive lesson experience used in both
 * /lesson/:moduleId/:lessonId and LessonModal.
 */
export function LessonWorkspace({
  lesson,
  moduleTitle,
  lessonIndex,
  totalLessons,
  hasNextLesson,
  onCompleteSuccess,
  onNextLesson,
  onExit,
}: LessonWorkspaceProps) {
  const { applyXpUpdate, refreshUser } = useAuth();
  const { triggerCelebrate } = useMascot();
  const [code, setCode] = useState(lesson.starter_code || '');
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [stdout, setStdout] = useState('');
  const [runError, setRunError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<LessonSubmitResponse | null>(null);
  const [hearts, setHearts] = useState(5);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [authError, setAuthError] = useState(false);

  const progressPercent = Math.round(((lessonIndex + (submitResult?.correct ? 1 : 0)) / Math.max(totalLessons, 1)) * 100);

  const handleRunCode = async () => {
    setIsRunning(true);
    setRunError(null);
    try {
      const res = await runPythonCode(code);
      setStdout(res.stdout);
      setRunError(res.error);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Unable to reach Python runner.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleCheck = async () => {
    setIsSubmitting(true);
    setAuthError(false);
    try {
      const res = await submitLesson({
        module_id: lesson.module_id,
        lesson_id: lesson.id,
        code: lesson.lesson_type === 'code' ? code : undefined,
        selected_choice_index: lesson.lesson_type === 'quiz' ? selectedChoice ?? undefined : undefined,
      });
      setSubmitResult(res);
      if (lesson.lesson_type === 'code') {
        setStdout(res.stdout);
        setRunError(res.error);
      }
      if (res.correct) {
        triggerCelebrate();
        if (soundEnabled) playFeedbackTone('success');
        if (typeof res.total_xp === 'number') {
          applyXpUpdate(res.total_xp, lesson.id);
          void refreshUser();
        }
        onCompleteSuccess?.();
      } else {
        if (soundEnabled) playFeedbackTone('error');
        setHearts((h) => Math.max(1, h - 1));
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthError(true);
      } else {
        setSubmitResult({
          correct: false,
          xp_earned: 0,
          total_xp: null,
          mascot_feedback: err instanceof Error ? err.message : 'Could not verify answer.',
          stdout: '',
          error: null,
          leveled_up: false,
          new_level: null,
          evolved: false,
          evolution_stage: null,
          mascot_stage: null,
          unlocked_next_module: null,
          new_achievements: [],
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Support number key selection 1-4 on quizzes
  useEffect(() => {
    if (lesson.lesson_type !== 'quiz' || submitResult?.correct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < lesson.choices.length) {
        setSelectedChoice(idx);
        setSubmitResult(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lesson.lesson_type, lesson.choices.length, submitResult?.correct]);

  const canCheck =
    lesson.lesson_type === 'quiz' ? selectedChoice !== null : code.trim().length > 0;

  return (
    <div className="flex min-h-[82vh] flex-col justify-between bg-[#0B101E] text-slate-100">
      {/* Top Progress + Hearts Bar */}
      <div className="border-b-2 border-[#1E293B] bg-[#0B101E]/95 px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit lesson"
            className="rounded-xl border border-slate-700 bg-[#131F24] p-2 text-slate-300 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex-1">
            <div className="mb-1 flex items-center justify-between text-xs font-bold text-slate-400">
              <span className="truncate">{moduleTitle}</span>
              <span className="font-silkscreen text-[#1CB0F6]">
                {lessonIndex + 1} / {totalLessons}
              </span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#1E293B]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#58CC02] to-[#89E219] transition-all duration-300"
                style={{ width: `${Math.max(8, progressPercent)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="rounded-xl border border-slate-700 bg-[#131F24] p-2 text-slate-300 hover:text-white"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 text-[#1CB0F6]" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#37464F] bg-[#131F24] px-3 py-1.5 text-sm font-black text-rose-400">
            <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
            <span>{hearts}</span>
          </div>
        </div>
      </div>

      {/* Main Challenge Body */}
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Mascot & Concept */}
          <div className="space-y-5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <span className="rounded-lg border border-[#FF9600]/40 bg-[#FF9600]/15 px-2.5 py-1 font-pixel text-[10px] text-[#FF9600]">
                +{lesson.xp_reward} XP
              </span>
              <span className="rounded-lg border border-[#1CB0F6]/40 bg-[#1CB0F6]/15 px-2.5 py-1 text-xs font-extrabold uppercase text-[#1CB0F6]">
                {lesson.lesson_type === 'code' ? 'Code Quest' : 'Quick Quiz'}
              </span>
            </div>

            <h1 className="font-silkscreen text-2xl font-bold text-white">{lesson.title}</h1>

            <MascotSpeechBubble
              mood={submitResult?.correct ? 'celebrating' : submitResult && !submitResult.correct ? 'thinking' : 'happy'}
              owlSize={70}
            >
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#FF9600]">
                Pyrex Concept
              </p>
              <p className="mt-1 text-sm text-slate-200">{lesson.concept_intro}</p>
            </MascotSpeechBubble>

            <div className="rounded-2xl border-2 border-[#263640] bg-[#131F24] p-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#1CB0F6]">
                Your Mission
              </p>
              <p className="mt-1.5 text-base font-bold text-white">{lesson.prompt}</p>
              <p className="mt-3 text-xs font-semibold text-slate-400">
                Tip: {lesson.mascot_tip}
              </p>
            </div>
          </div>

          {/* Right Column: Interactive Editor or Quiz Cards */}
          <div className="lg:col-span-7">
            {authError ? (
              <div className="rounded-3xl border-2 border-[#FF9600]/40 bg-[#131F24] p-6 text-center">
                <OwlMascot size={78} mood="wink" className="mx-auto mb-3" />
                <h2 className="font-silkscreen text-lg font-bold text-white">
                  Sign in to access this module
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Module 1 is unlocked for everyone, while Chapters 2–4 unlock with a free Pyrex account.
                </p>
              </div>
            ) : lesson.lesson_type === 'quiz' ? (
              <div className="space-y-3">
                {lesson.choices.map((choice, idx) => {
                  const isSelected = selectedChoice === idx;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => {
                        setSelectedChoice(idx);
                        setSubmitResult(null);
                      }}
                      className={`btn-3d flex w-full items-center gap-4 rounded-2xl border-2 border-b-4 px-5 py-4 text-left transition-colors active:border-b-2 ${
                        isSelected
                          ? 'border-[#1CB0F6] bg-[#1CB0F6]/15 text-white'
                          : 'border-[#37464F] bg-[#131F24] text-slate-200 hover:border-slate-500 hover:bg-[#19272E]'
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 font-silkscreen text-xs font-bold ${
                          isSelected
                            ? 'border-[#1CB0F6] bg-[#1CB0F6] text-[#0B101E]'
                            : 'border-[#37464F] bg-[#0B101E] text-slate-400'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <code className="font-code text-sm sm:text-base">{choice}</code>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border-2 border-[#334155] bg-[#131F24] shadow-xl">
                {/* Editor Top Chrome */}
                <div className="flex items-center justify-between border-b-2 border-[#1E293B] bg-[#0F172A] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-rose-500/80" />
                    <span className="h-3 w-3 rounded-full bg-amber-400/80" />
                    <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
                    <span className="ml-2 font-code text-xs font-semibold text-slate-400">
                      quest.py
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCode(lesson.starter_code || '');
                        setStdout('');
                        setRunError(null);
                        setSubmitResult(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131F24] px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={handleRunCode}
                      disabled={isRunning}
                      className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-3.5 py-1.5 text-xs font-black uppercase tracking-wider text-[#0B101E] hover:brightness-105 disabled:opacity-60 active:border-b-0"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {isRunning ? 'Running...' : 'Run Code'}
                    </button>
                  </div>
                </div>

                {/* Code Textarea */}
                <label htmlFor="pyrex-lesson-editor" className="sr-only">
                  Python Code Editor
                </label>
                <textarea
                  id="pyrex-lesson-editor"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    if (submitResult) setSubmitResult(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      const textarea = e.currentTarget;
                      const start = textarea.selectionStart;
                      const end = textarea.selectionEnd;
                      const next = code.substring(0, start) + '    ' + code.substring(end);
                      setCode(next);
                      requestAnimationFrame(() => {
                        textarea.selectionStart = textarea.selectionEnd = start + 4;
                      });
                    }
                  }}
                  spellCheck={false}
                  rows={8}
                  className="font-code w-full resize-y bg-[#0B101E] p-4 text-sm leading-relaxed text-emerald-300 focus:outline-none"
                  placeholder="# Write your Python code here..."
                />

                {/* Output Console */}
                <div className="border-t-2 border-[#1E293B] bg-[#090D16] p-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    <span className="inline-flex items-center gap-2">
                      <Terminal className="h-3.5 w-3.5 text-[#FF9600]" />
                      Console Output
                    </span>
                    {(isRunning || isSubmitting) && <SlitheringLoaderBar width={110} />}
                  </div>
                  {runError ? (
                    <pre className="font-code whitespace-pre-wrap text-xs text-rose-400">{runError}</pre>
                  ) : stdout ? (
                    <pre className="font-code whitespace-pre-wrap text-xs text-slate-100">{stdout}</pre>
                  ) : (
                    <p className="font-code text-xs text-slate-500">
                      Click &ldquo;Run Code&rdquo; to preview your output, or &ldquo;Check&rdquo; to submit.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Sticky Check / Feedback Bar */}
      <div
        className={`sticky bottom-0 border-t-2 px-4 py-4 transition-colors sm:px-8 ${
          submitResult?.correct
            ? 'border-[#58CC02]/50 bg-[#142913]'
            : submitResult && !submitResult.correct
              ? 'border-[#FF4B4B]/50 bg-[#2C1418]'
              : 'border-[#1E293B] bg-[#131F24]'
        }`}
      >
        <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {submitResult ? (
              submitResult.correct ? (
                <>
                  <CheckCircle2 className="h-8 w-8 shrink-0 text-[#58CC02]" />
                  <div>
                    <p className="flex items-center gap-2 font-silkscreen text-sm font-bold text-[#89E219]">
                      Quest Complete!
                      {submitResult.xp_earned > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#58CC02]/20 px-2 py-0.5 text-xs">
                          <RetroCoinAnimation size={18} />+{submitResult.xp_earned} XP
                        </span>
                      )}
                    </p>
                    <p className="text-sm font-semibold text-emerald-100">
                      {submitResult.mascot_feedback}
                    </p>
                    {(submitResult.leveled_up ||
                      submitResult.evolved ||
                      submitResult.new_achievements.length > 0) && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5" aria-live="polite">
                        {submitResult.leveled_up && submitResult.new_level && (
                          <span className="rounded-lg border border-[#1CB0F6]/50 bg-[#1CB0F6]/20 px-2 py-0.5 text-[11px] font-black text-[#1CB0F6]">
                            Level Up → Lv.{submitResult.new_level}!
                          </span>
                        )}
                        {submitResult.evolved && submitResult.evolution_stage && (
                          <span className="rounded-lg border border-[#FF9600]/50 bg-[#FF9600]/20 px-2 py-0.5 text-[11px] font-black text-[#FF9600]">
                            Hero Evolved → Stage {submitResult.evolution_stage}!
                          </span>
                        )}
                        {submitResult.new_achievements.map((a) => (
                          <span
                            key={a.id}
                            className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[11px] font-black text-amber-200"
                          >
                            ★ {a.title}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <XCircle className="h-8 w-8 shrink-0 text-[#FF4B4B]" />
                  <div>
                    <p className="font-silkscreen text-sm font-bold text-[#FF6B6B]">
                      Not quite right
                    </p>
                    <p className="text-sm font-semibold text-rose-100">
                      {submitResult.mascot_feedback}
                    </p>
                  </div>
                </>
              )
            ) : (
              <p className="text-sm font-bold text-slate-400">
                Ready to test your answer? Press <span className="text-white">Check</span>!
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            {submitResult?.correct ? (
              <button
                type="button"
                onClick={onNextLesson}
                className="btn-3d w-full rounded-2xl border-b-4 border-[#46A302] bg-[#58CC02] px-7 py-3 text-sm font-black uppercase tracking-wider text-[#0B101E] hover:brightness-105 sm:w-auto active:border-b-0"
              >
                {hasNextLesson ? 'Continue' : 'Finish Chapter'}
              </button>
            ) : (
              <button
                type="button"
                disabled={!canCheck || isSubmitting}
                onClick={handleCheck}
                className="btn-3d w-full rounded-2xl border-b-4 border-[#46A302] bg-[#58CC02] px-8 py-3 text-sm font-black uppercase tracking-wider text-[#0B101E] hover:brightness-105 disabled:cursor-not-allowed disabled:border-[#263640] disabled:bg-[#202F36] disabled:text-slate-500 sm:w-auto active:border-b-0"
              >
                {isSubmitting ? 'Checking...' : 'Check'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface LessonModalProps {
  open: boolean;
  lesson: Lesson | null;
  moduleTitle: string;
  lessonIndex: number;
  totalLessons: number;
  hasNextLesson: boolean;
  onClose: () => void;
  onCompleteSuccess?: () => void;
  onNextLesson: () => void;
}

/**
 * Native <dialog> wrapper for rendering LessonWorkspace as an interactive modal.
 */
export function LessonModal({
  open,
  lesson,
  moduleTitle,
  lessonIndex,
  totalLessons,
  hasNextLesson,
  onClose,
  onCompleteSuccess,
  onNextLesson,
}: LessonModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && lesson && !dialog.open) {
      dialog.showModal();
    } else if ((!open || !lesson) && dialog.open) {
      dialog.close();
    }

    const cleanupFallback = attachDialogLightDismissFallback(dialog, onClose);
    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);
    return () => {
      cleanupFallback();
      dialog.removeEventListener('close', handleClose);
    };
  }, [open, lesson, onClose]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(96vw,960px)] max-h-[92vh] overflow-y-auto rounded-3xl border-2 border-[#334155] bg-[#0B101E] p-0 text-slate-100 shadow-2xl"
    >
      <span id={titleId} className="sr-only">
        {lesson ? `${moduleTitle}: ${lesson.title}` : 'Interactive Lesson'}
      </span>
      {lesson && (
        <LessonWorkspace
          key={lesson.id}
          lesson={lesson}
          moduleTitle={moduleTitle}
          lessonIndex={lessonIndex}
          totalLessons={totalLessons}
          hasNextLesson={hasNextLesson}
          onCompleteSuccess={onCompleteSuccess}
          onNextLesson={onNextLesson}
          onExit={() => dialogRef.current?.close()}
        />
      )}
    </dialog>
  );
}
