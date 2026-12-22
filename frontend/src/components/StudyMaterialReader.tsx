import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { runPythonCode } from '../services/api';
import type { ModuleStudyMaterial } from '../types/pyrex';
import { markModuleTheoryExplored } from '../utils/theoryProgress';

interface StudyMaterialReaderProps {
  material: ModuleStudyMaterial;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  onExplored?: (moduleId: number) => void;
}

/**
 * Interactive section-by-section theory explorer rendered directly from an uploaded module PDF,
 * complete with runnable live Python sandbox blocks so learners can experiment before quizzing.
 */
export function StudyMaterialReader({
  material,
  primaryActionLabel = 'Start Module Challenges',
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
  onExplored,
}: StudyMaterialReaderProps) {
  // Slide 0 = Overview + Objectives, Slides 1..N = Study Sections, Last slide = Key Terms (if present)
  const hasKeyTerms = material.key_terms.length > 0;
  const totalSlides = 1 + material.sections.length + (hasKeyTerms ? 1 : 0);
  const [slideIdx, setSlideIdx] = useState(0);

  // Interactive sandbox state per code snippet key
  const [editableCode, setEditableCode] = useState<Record<string, string>>({});
  const [runState, setRunState] = useState<
    Record<string, { running: boolean; stdout: string; error: string | null }>
  >({});

  // Reset slide when switching to a different module
  useEffect(() => {
    setSlideIdx(0);
    setEditableCode({});
    setRunState({});
  }, [material.module_id]);

  // Mark module theory as explored once the learner views past overview or opens last slide
  useEffect(() => {
    if (slideIdx > 0 || totalSlides <= 1) {
      markModuleTheoryExplored(material.module_id);
      onExplored?.(material.module_id);
    }
  }, [slideIdx, totalSlides, material.module_id, onExplored]);

  const isOverview = slideIdx === 0;
  const isKeyTerms = hasKeyTerms && slideIdx === totalSlides - 1;
  const currentSection =
    !isOverview && !isKeyTerms ? material.sections[slideIdx - 1] ?? null : null;
  const isLastSlide = slideIdx >= totalSlides - 1;
  const progressPct = Math.round(((slideIdx + 1) / Math.max(1, totalSlides)) * 100);
  const totalCodeExamples = material.sections.reduce((acc, s) => acc + s.code_examples.length, 0);

  const handleRunExample = async (key: string, defaultCode: string) => {
    const codeToRun = editableCode[key] ?? defaultCode;
    setRunState((prev) => ({
      ...prev,
      [key]: { running: true, stdout: '', error: null },
    }));
    try {
      const res = await runPythonCode(codeToRun);
      setRunState((prev) => ({
        ...prev,
        [key]: { running: false, stdout: res.stdout, error: res.error },
      }));
    } catch (err) {
      setRunState((prev) => ({
        ...prev,
        [key]: {
          running: false,
          stdout: '',
          error: err instanceof Error ? err.message : 'Unable to execute snippet.',
        },
      }));
    }
  };

  const handlePrimaryClick = () => {
    markModuleTheoryExplored(material.module_id);
    onExplored?.(material.module_id);
    onPrimaryAction?.();
  };

  return (
    <div className="space-y-6">
      {/* Header + Progress */}
      <div className="rounded-3xl border-2 border-[#1CB0F6]/40 bg-[#131F24] p-5 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 font-pixel text-[9px] uppercase tracking-widest text-[#58CC02]">
              <BookOpen className="h-3.5 w-3.5" />
              Learn &amp; Explore Theory • From Uploaded PDF
            </span>
            <h2 className="font-silkscreen mt-1.5 text-xl font-bold text-white sm:text-2xl">
              {material.title}
            </h2>
            <p className="mt-1 text-xs font-bold text-slate-400">
              {material.difficulty} • {material.sections.length} Theory Sections •{' '}
              {totalCodeExamples} Interactive Examples • {material.key_terms.length} Key Terms
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onPrimaryAction && (
              <button
                type="button"
                onClick={handlePrimaryClick}
                className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-4 border-[#46A302] bg-[#58CC02] px-4 py-2 text-xs font-black uppercase text-[#0B101E] hover:brightness-105 active:border-b-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {primaryActionLabel}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#0B101E]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#58CC02] to-[#1CB0F6] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Section Navigator Pills */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSlideIdx(0)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
              slideIdx === 0
                ? 'border-[#58CC02] bg-[#58CC02] text-[#0B101E]'
                : 'border-[#263640] bg-[#0B101E] text-slate-300 hover:border-slate-500'
            }`}
          >
            Overview
          </button>
          {material.sections.map((sec, idx) => {
            const target = idx + 1;
            const active = slideIdx === target;
            return (
              <button
                key={`${sec.number}-${sec.title}`}
                type="button"
                onClick={() => setSlideIdx(target)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                  active
                    ? 'border-[#1CB0F6] bg-[#1CB0F6] text-[#0B101E]'
                    : 'border-[#263640] bg-[#0B101E] text-slate-300 hover:border-slate-500'
                }`}
              >
                {idx + 1}. {sec.title.length > 22 ? `${sec.title.slice(0, 22)}…` : sec.title}
              </button>
            );
          })}
          {hasKeyTerms && (
            <button
              type="button"
              onClick={() => setSlideIdx(totalSlides - 1)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                isKeyTerms
                  ? 'border-[#FF9600] bg-[#FF9600] text-[#0B101E]'
                  : 'border-[#263640] bg-[#0B101E] text-slate-300 hover:border-slate-500'
              }`}
            >
              Key Terms ({material.key_terms.length})
            </button>
          )}
        </div>
      </div>

      {/* Main Content Card */}
      <div className="rounded-3xl border-2 border-[#263640] bg-[#131F24] p-6 shadow-xl sm:p-8">
        {isOverview ? (
          <div className="space-y-5">
            <div>
              <span className="rounded-lg border border-[#FF9600]/40 bg-[#FF9600]/15 px-2.5 py-1 font-pixel text-[9px] uppercase text-[#FF9600]">
                Module Overview
              </span>
              <h3 className="font-silkscreen mt-3 text-xl font-bold text-white">
                What You Will Learn &amp; Explore
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{material.description}</p>
            </div>

            {material.learning_objectives.length > 0 && (
              <div className="rounded-2xl border border-[#263640] bg-[#0B101E] p-5">
                <p className="font-silkscreen mb-3 text-xs font-bold uppercase tracking-wider text-[#58CC02]">
                  Learning Objectives
                </p>
                <ul className="space-y-2.5">
                  {material.learning_objectives.map((obj) => (
                    <li key={obj} className="flex items-start gap-2.5 text-sm text-slate-200">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#58CC02]" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="rounded-xl border border-[#1CB0F6]/30 bg-[#0B101E] px-4 py-3 text-xs font-bold text-slate-300">
              Tip: Step through each section below to read the theory and run live Python examples
              before starting the module&apos;s quiz—every question and hint comes strictly from
              this material!
            </p>
          </div>
        ) : isKeyTerms ? (
          <div className="space-y-4">
            <div>
              <span className="rounded-lg border border-[#FF9600]/40 bg-[#FF9600]/15 px-2.5 py-1 font-pixel text-[9px] uppercase text-[#FF9600]">
                Glossary Review
              </span>
              <h3 className="font-silkscreen mt-3 text-xl font-bold text-white">Key Terms</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {material.key_terms.map((kt) => (
                <div
                  key={kt.term}
                  className="rounded-2xl border border-[#263640] bg-[#0B101E] p-4"
                >
                  <p className="font-silkscreen text-sm font-bold text-[#1CB0F6]">{kt.term}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{kt.definition}</p>
                </div>
              ))}
            </div>
          </div>
        ) : currentSection ? (
          <div className="space-y-5">
            <div>
              <span className="rounded-lg border border-[#1CB0F6]/40 bg-[#1CB0F6]/15 px-2.5 py-1 font-pixel text-[9px] uppercase text-[#1CB0F6]">
                Section {slideIdx} of {material.sections.length}
              </span>
              <h3 className="font-silkscreen mt-3 text-xl font-bold text-white sm:text-2xl">
                {currentSection.title}
              </h3>
            </div>

            {currentSection.body && (
              <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                {currentSection.body}
              </p>
            )}

            {currentSection.bullets.length > 0 && (
              <ul className="space-y-2 rounded-2xl border border-[#263640] bg-[#0B101E] p-4">
                {currentSection.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#FF9600]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}

            {currentSection.code_examples.length > 0 && (
              <div className="space-y-3">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#58CC02]">
                  <Code2 className="h-4 w-4" />
                  Interactive Python Examples (Edit &amp; Run Live)
                </p>
                {currentSection.code_examples.map((snippet, exIdx) => {
                  const key = `${slideIdx}-${exIdx}`;
                  const currentVal = editableCode[key] ?? snippet;
                  const state = runState[key];
                  const lineCount = Math.min(10, Math.max(2, currentVal.split('\n').length + 1));
                  const isEdited = editableCode[key] !== undefined && editableCode[key] !== snippet;

                  return (
                    <div
                      key={key}
                      className="overflow-hidden rounded-2xl border-2 border-[#1E293B] bg-[#090D16]"
                    >
                      <div className="flex items-center justify-between border-b border-[#1E293B] bg-[#0F172A] px-3.5 py-2">
                        <span className="font-code text-[11px] font-bold text-slate-400">
                          example_{slideIdx}_{exIdx + 1}.py
                        </span>
                        <div className="flex items-center gap-2">
                          {isEdited && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditableCode((prev) => ({ ...prev, [key]: snippet }));
                                setRunState((prev) => ({
                                  ...prev,
                                  [key]: { running: false, stdout: '', error: null },
                                }));
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131F24] px-2 py-1 text-[11px] font-bold text-slate-300 hover:text-white"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={state?.running}
                            onClick={() => void handleRunExample(key, snippet)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#58CC02] px-3 py-1 text-[11px] font-black uppercase text-[#0B101E] hover:brightness-105 disabled:opacity-60"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            {state?.running ? 'Running...' : 'Run Example'}
                          </button>
                        </div>
                      </div>
                      <textarea
                        aria-label={`Interactive Python example ${exIdx + 1}`}
                        value={currentVal}
                        onChange={(e) =>
                          setEditableCode((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        rows={lineCount}
                        spellCheck={false}
                        className="font-code w-full resize-y bg-[#090D16] p-3.5 text-sm leading-relaxed text-emerald-300 focus:outline-none"
                      />
                      {state && (state.stdout || state.error) && (
                        <div className="border-t border-[#1E293B] bg-[#060910] px-3.5 py-2.5">
                          <p className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                            <Terminal className="h-3 w-3 text-[#FF9600]" />
                            Output
                          </p>
                          <pre
                            className={`font-code whitespace-pre-wrap text-xs ${
                              state.error ? 'text-rose-400' : 'text-slate-100'
                            }`}
                          >
                            {state.error || state.stdout}
                          </pre>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* Bottom Stepper Controls */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#263640] pt-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-4 py-2.5 text-xs font-extrabold uppercase text-slate-200 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </button>
            {secondaryActionLabel && onSecondaryAction && (
              <button
                type="button"
                onClick={onSecondaryAction}
                className="rounded-xl px-3 py-2 text-xs font-extrabold uppercase text-slate-400 hover:text-white"
              >
                {secondaryActionLabel}
              </button>
            )}
          </div>

          {!isLastSlide ? (
            <button
              type="button"
              onClick={() => setSlideIdx((i) => Math.min(totalSlides - 1, i + 1))}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-5 py-2.5 text-xs font-black uppercase text-[#0B101E] active:border-b-0"
            >
              Next Section
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : onPrimaryAction ? (
            <button
              type="button"
              onClick={handlePrimaryClick}
              className="btn-3d inline-flex items-center gap-2 rounded-xl border-b-4 border-[#46A302] bg-[#58CC02] px-6 py-3 font-silkscreen text-xs font-bold uppercase text-[#0B101E] active:border-b-0"
            >
              <Sparkles className="h-4 w-4" />
              {primaryActionLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
