import { Play, RotateCcw, Sparkles, Terminal } from 'lucide-react';
import { useState } from 'react';
import { SlitheringLoaderBar } from '../components/LottieWidgets';
import { MascotSpeechBubble } from '../components/OwlMascot';
import { runPythonCode } from '../services/api';

const PRESETS = [
  {
    name: 'Owl Greeting',
    code: 'name = "Pyrex"\nfor level in range(1, 4):\n    print(f"{name} Quest Level {level}!")\n',
  },
  {
    name: 'List Comprehension',
    code: 'scores = [10, 20, 30, 40]\ndoubled = [s * 2 for s in scores]\nprint("Doubled:", doubled)\n',
  },
  {
    name: 'Mini RPG Battle',
    code: 'def attack(hp, dmg):\n    return max(0, hp - dmg)\n\nprint("Dragon HP:", attack(100, 35))\n',
  },
];

export function PracticePage() {
  const [code, setCode] = useState(PRESETS[0].code);
  const [stdout, setStdout] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await runPythonCode(code);
      setStdout(res.stdout);
      setError(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Python runner.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="bg-pixel-grid min-h-screen bg-[#0B101E] py-10 text-slate-100">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <span className="font-pixel text-[10px] uppercase tracking-widest text-[#1CB0F6]">
              Python Sandbox
            </span>
            <h1 className="font-silkscreen mt-2 text-3xl font-bold text-white">
              Practice Arena
            </h1>
          </div>

          <MascotSpeechBubble mood="happy" owlSize={64}>
            <p className="text-xs font-bold text-slate-200 sm:text-sm">
              Experiment freely! Loops, functions, lists, and dictionaries all run safely here.
            </p>
          </MascotSpeechBubble>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => {
                setCode(preset.code);
                setStdout('');
                setError(null);
              }}
              className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-2 border-[#37464F] border-b-4 bg-[#131F24] px-3.5 py-2 text-xs font-extrabold text-slate-200 hover:border-[#FF9600] active:border-b-2"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FF9600]" />
              {preset.name}
            </button>
          ))}
        </div>

        <div
          data-surface="dark-code"
          className="overflow-hidden rounded-3xl border-2 border-[#334155] bg-[#131F24] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b-2 border-[#1E293B] bg-[#0F172A] px-5 py-3">
            <span className="font-code text-xs font-bold text-slate-400">sandbox.py</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCode('');
                  setStdout('');
                  setError(null);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-[#131F24] px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
              <button
                type="button"
                onClick={handleRun}
                disabled={running}
                className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-4 border-[#46A302] bg-[#58CC02] px-4 py-1.5 text-xs font-black uppercase tracking-wider text-[#0B101E] active:border-b-0"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {running ? 'Running...' : 'Run Python'}
              </button>
            </div>
          </div>

          <label htmlFor="practice-editor" className="sr-only">
            Python Sandbox Code Editor
          </label>
          <textarea
            id="practice-editor"
            value={code}
            onChange={(e) => setCode(e.target.value)}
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
            rows={10}
            className="font-code w-full bg-[#0B101E] p-5 text-sm leading-relaxed text-emerald-300 focus:outline-none"
          />

          <div className="border-t-2 border-[#1E293B] bg-[#090D16] p-5">
            <div className="mb-2 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <span className="inline-flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-[#FF9600]" />
                Console Output
              </span>
              {running && <SlitheringLoaderBar width={120} />}
            </div>
            {error ? (
              <pre className="font-code whitespace-pre-wrap text-sm text-rose-400">{error}</pre>
            ) : stdout ? (
              <pre className="font-code whitespace-pre-wrap text-sm text-white">{stdout}</pre>
            ) : (
              <p className="font-code text-xs text-slate-500">Press Run Python to see output.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
