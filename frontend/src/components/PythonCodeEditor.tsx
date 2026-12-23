import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  snippetCompletion,
  type Completion,
  type CompletionContext,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { python, pythonLanguage } from '@codemirror/lang-python';
import {
  HighlightStyle,
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from '@codemirror/language';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { EditorState, Prec } from '@codemirror/state';
import {
  EditorView,
  crosshairCursor,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
  rectangularSelection,
} from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { Check, Copy, Sparkles } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

const PYTHON_COMPLETIONS: Completion[] = [
  // Core snippets
  snippetCompletion('print(${"Hello, Pyrex!"})', {
    label: 'print',
    type: 'function',
    detail: 'built-in',
    info: 'Print values to the console output',
  }),
  snippetCompletion('for ${item} in ${iterable}:\n    ${pass}', {
    label: 'for',
    type: 'keyword',
    detail: 'loop snippet',
    info: 'Iterate over items in a sequence',
  }),
  snippetCompletion('for ${i} in range(${5}):\n    ${print(i)}', {
    label: 'for range',
    type: 'keyword',
    detail: 'loop snippet',
    info: 'Loop a fixed number of times with range()',
  }),
  snippetCompletion('while ${condition}:\n    ${pass}', {
    label: 'while',
    type: 'keyword',
    detail: 'loop snippet',
    info: 'Repeat while condition stays True',
  }),
  snippetCompletion('def ${func_name}(${params}):\n    return ${None}', {
    label: 'def',
    type: 'keyword',
    detail: 'function snippet',
    info: 'Define a reusable Python function',
  }),
  snippetCompletion('if ${condition}:\n    ${pass}', {
    label: 'if',
    type: 'keyword',
    detail: 'conditional',
    info: 'Branch execution when condition is True',
  }),
  snippetCompletion('elif ${condition}:\n    ${pass}', {
    label: 'elif',
    type: 'keyword',
    detail: 'conditional',
    info: 'Additional branch condition',
  }),
  snippetCompletion('else:\n    ${pass}', {
    label: 'else',
    type: 'keyword',
    detail: 'conditional',
    info: 'Fallback branch when prior conditions fail',
  }),
  snippetCompletion('range(${start}, ${stop})', {
    label: 'range',
    type: 'function',
    detail: 'built-in',
    info: 'Generate a sequence of integers',
  }),
  // Essential Python built-ins
  { label: 'len', type: 'function', detail: 'built-in', apply: 'len()', info: 'Return item count of a sequence or collection' },
  { label: 'type', type: 'function', detail: 'built-in', apply: 'type()', info: 'Inspect the data type of an object' },
  { label: 'int', type: 'type', detail: 'built-in', info: 'Convert value to integer' },
  { label: 'float', type: 'type', detail: 'built-in', info: 'Convert value to floating-point number' },
  { label: 'str', type: 'type', detail: 'built-in', info: 'Convert value to string' },
  { label: 'bool', type: 'type', detail: 'built-in', info: 'Convert value to boolean (True/False)' },
  { label: 'list', type: 'type', detail: 'built-in', info: 'Create a mutable ordered list' },
  { label: 'tuple', type: 'type', detail: 'built-in', info: 'Create an immutable ordered tuple' },
  { label: 'set', type: 'type', detail: 'built-in', info: 'Create an unordered collection of unique items' },
  { label: 'dict', type: 'type', detail: 'built-in', info: 'Create a key-value dictionary' },
  { label: 'input', type: 'function', detail: 'built-in', info: 'Read text input as a string' },
  { label: 'sum', type: 'function', detail: 'built-in', info: 'Sum all numeric items in an iterable' },
  { label: 'min', type: 'function', detail: 'built-in', info: 'Return the smallest item' },
  { label: 'max', type: 'function', detail: 'built-in', info: 'Return the largest item' },
  { label: 'sorted', type: 'function', detail: 'built-in', info: 'Return a new sorted list' },
  { label: 'enumerate', type: 'function', detail: 'built-in', info: 'Yield (index, value) pairs while looping' },
  { label: 'zip', type: 'function', detail: 'built-in', info: 'Pair items from multiple iterables' },
  { label: 'abs', type: 'function', detail: 'built-in', info: 'Return absolute value of a number' },
  { label: 'round', type: 'function', detail: 'built-in', info: 'Round a number to given precision' },
  { label: 'isinstance', type: 'function', detail: 'built-in', info: 'Check if object is an instance of a type' },
  { label: 'return', type: 'keyword', detail: 'keyword' },
  { label: 'break', type: 'keyword', detail: 'keyword' },
  { label: 'continue', type: 'keyword', detail: 'keyword' },
  { label: 'import', type: 'keyword', detail: 'keyword' },
  { label: 'from', type: 'keyword', detail: 'keyword' },
  { label: 'True', type: 'constant', detail: 'bool' },
  { label: 'False', type: 'constant', detail: 'bool' },
  { label: 'None', type: 'constant', detail: 'NoneType' },
  // Common collection & string methods
  { label: 'append', type: 'method', detail: 'list', info: 'Add an item to the end of a list' },
  { label: 'extend', type: 'method', detail: 'list', info: 'Append all elements from an iterable' },
  { label: 'insert', type: 'method', detail: 'list', info: 'Insert an item at a specific index' },
  { label: 'remove', type: 'method', detail: 'list/set', info: 'Remove first matching value' },
  { label: 'pop', type: 'method', detail: 'list/dict', info: 'Remove and return item' },
  { label: 'sort', type: 'method', detail: 'list', info: 'Sort list in place' },
  { label: 'reverse', type: 'method', detail: 'list', info: 'Reverse list in place' },
  { label: 'split', type: 'method', detail: 'str', info: 'Split string into a list of substrings' },
  { label: 'join', type: 'method', detail: 'str', info: 'Join iterable of strings with separator' },
  { label: 'strip', type: 'method', detail: 'str', info: 'Trim leading and trailing whitespace' },
  { label: 'replace', type: 'method', detail: 'str', info: 'Return copy with substring replaced' },
  { label: 'lower', type: 'method', detail: 'str', info: 'Return lowercase copy of string' },
  { label: 'upper', type: 'method', detail: 'str', info: 'Return uppercase copy of string' },
  { label: 'get', type: 'method', detail: 'dict', info: 'Safely fetch dict value with default fallback' },
  { label: 'keys', type: 'method', detail: 'dict', info: 'View all keys in dictionary' },
  { label: 'values', type: 'method', detail: 'dict', info: 'View all values in dictionary' },
  { label: 'items', type: 'method', detail: 'dict', info: 'View all (key, value) pairs' },
  { label: 'update', type: 'method', detail: 'dict/set', info: 'Merge another mapping or iterable' },
  { label: 'add', type: 'method', detail: 'set', info: 'Add an element to a set' },
  { label: 'discard', type: 'method', detail: 'set', info: 'Remove element from set if present' },
  { label: 'union', type: 'method', detail: 'set', info: 'Return union of sets' },
  { label: 'intersection', type: 'method', detail: 'set', info: 'Return common elements across sets' },
  { label: 'difference', type: 'method', detail: 'set', info: 'Return elements in first set only' },
];

function pyrexPythonCompletionSource(context: CompletionContext) {
  const word = context.matchBefore(/[A-Za-z_][A-Za-z0-9_]*/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  return {
    from: word.from,
    options: PYTHON_COMPLETIONS,
    validFor: /^[A-Za-z0-9_]*$/,
  };
}

// High-contrast WCAG AA verified Python syntax palette on #0B101E dark IDE background
const pyrexHighlightStyle = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword], color: '#C084FC', fontWeight: '700' },
  { tag: [t.operatorKeyword, t.operator], color: '#7DD3FC' },
  { tag: [t.string, t.special(t.string)], color: '#6EE7B7' },
  { tag: [t.number, t.integer, t.float], color: '#FDBA74' },
  { tag: [t.bool, t.null, t.atom], color: '#FACC15', fontWeight: '700' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.variableName)], color: '#38BDF8' },
  { tag: [t.className, t.typeName, t.self], color: '#FDE047' },
  { tag: [t.variableName], color: '#F1F5F9' },
  { tag: [t.propertyName], color: '#93C5FD' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#94A3B8', fontStyle: 'italic' },
  { tag: [t.paren, t.squareBracket, t.brace, t.punctuation], color: '#E2E8F0' },
  { tag: [t.invalid], color: '#FB7185', textDecoration: 'underline wavy' },
]);

const pyrexEditorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#0B101E',
      color: '#F1F5F9',
      fontFamily: 'var(--font-mono)',
      fontSize: '0.875rem',
      lineHeight: '1.65',
    },
    '.cm-scroller': {
      overflow: 'auto',
      fontFamily: 'var(--font-mono)',
    },
    '.cm-content': {
      caretColor: '#38BDF8',
      padding: '14px 12px',
    },
    '.cm-line': {
      padding: '0 6px',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#38BDF8',
      borderLeftWidth: '2px',
    },
    '&.cm-focused': {
      outline: 'none',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(56, 189, 248, 0.28)',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(30, 58, 95, 0.36)',
    },
    '.cm-gutters': {
      backgroundColor: '#080D19',
      color: '#7B8FA8',
      borderRight: '1px solid #1E293B',
      userSelect: 'none',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(30, 58, 95, 0.52)',
      color: '#38BDF8',
      fontWeight: '700',
    },
    '.cm-foldGutter .cm-gutterElement': {
      padding: '0 4px',
      cursor: 'pointer',
      color: '#7B8FA8',
    },
    '.cm-matchingBracket, .cm-nonmatchingBracket': {
      backgroundColor: 'rgba(250, 204, 21, 0.24)',
      outline: '1px solid rgba(250, 204, 21, 0.72)',
      borderRadius: '3px',
      color: '#FEF08A !important',
    },
    '.cm-nonmatchingBracket': {
      backgroundColor: 'rgba(244, 63, 94, 0.28)',
      outline: '1px solid rgba(251, 113, 133, 0.85)',
      color: '#FDA4AF !important',
    },
    '.cm-selectionMatch': {
      backgroundColor: 'rgba(88, 204, 2, 0.2)',
      borderRadius: '2px',
    },
    '.cm-tooltip': {
      backgroundColor: '#0F172A',
      border: '1px solid #334155',
      borderRadius: '10px',
      color: '#F1F5F9',
      boxShadow: '0 12px 32px rgba(2, 6, 23, 0.65)',
      overflow: 'hidden',
    },
    '.cm-tooltip-autocomplete > ul > li': {
      padding: '5px 10px',
      color: '#E2E8F0',
    },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: '#1E3A5F',
      color: '#FFFFFF',
    },
    '.cm-completionDetail': {
      color: '#94A3B8',
      fontStyle: 'normal',
      marginLeft: '8px',
      fontSize: '0.75rem',
    },
    '.cm-panels': {
      backgroundColor: '#0F172A',
      color: '#E2E8F0',
      borderTop: '1px solid #1E293B',
    },
    '.cm-panel.cm-search input, .cm-panel.cm-search button': {
      backgroundColor: '#131F24',
      color: '#F1F5F9',
      border: '1px solid #334155',
      borderRadius: '6px',
      padding: '2px 8px',
    },
    '.cm-placeholder': {
      color: '#64748B',
    },
  },
  { dark: true }
);

let lastCopyAnnouncement = '';

async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  const prevFocus = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    prevFocus?.focus({ preventScroll: true });
  }
}

export interface PythonCodeEditorProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (nextCode: string) => void;
  onRun?: () => void;
  placeholder?: string;
  minHeight?: string;
  maxHeight?: string;
  compact?: boolean;
  showStatusBar?: boolean;
  className?: string;
}

/**
 * Modern Python 3 IDE editor powered by CodeMirror 6:
 * - Auto-closing parentheses (), brackets [], braces {}, and quotes '' / ""
 * - Smart closing-bracket skip-over & paired backspace deletion
 * - Selection wrapping with (), [], {}, '', ""
 * - Live Python syntax highlighting & matching bracket highlights
 * - Smart Python colon auto-indentation (4 spaces), Tab/Shift+Tab, Ctrl+/ comments
 * - Python keyword/built-in autocomplete, Ctrl+F Find/Replace, Undo/Redo
 * - Ctrl+Enter / Cmd+Enter to run code (IME-safe) + accessible Copy button
 */
export function PythonCodeEditor({
  id,
  ariaLabel = 'Python Code Editor',
  value,
  onChange,
  onRun,
  placeholder = '# Write your Python code here...',
  minHeight = '210px',
  maxHeight = '420px',
  compact = false,
  showStatusBar = true,
  className = '',
}: PythonCodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  const copyTimerRef = useRef<number | null>(null);
  const generatedId = useId();
  const editorId = id ?? generatedId;

  const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1, lines: 1 });
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [copyStatusText, setCopyStatusText] = useState('');

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onRunRef.current = onRun;
  }, [onRun]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const runShortcut = Prec.high(
      keymap.of([
        {
          key: 'Mod-Enter',
          run: (view) => {
            if (view.composing) return false;
            if (onRunRef.current) {
              onRunRef.current();
              return true;
            }
            return false;
          },
        },
      ])
    );

    const escapeBlur = Prec.low(
      keymap.of([
        {
          key: 'Escape',
          run: (view) => {
            view.contentDOM.blur();
            return true;
          },
        },
      ])
    );

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        onChangeRef.current(update.state.doc.toString());
      }
      if (update.selectionSet || update.docChanged) {
        const pos = update.state.selection.main.head;
        const lineObj = update.state.doc.lineAt(pos);
        setCursorInfo({
          line: lineObj.number,
          col: pos - lineObj.from + 1,
          lines: update.state.doc.lines,
        });
      }
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        foldGutter(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentUnit.of('    '),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({
          activateOnTyping: true,
          override: [pyrexPythonCompletionSource],
        }),
        pythonLanguage.data.of({ autocomplete: pyrexPythonCompletionSource }),
        rectangularSelection(),
        crosshairCursor(),
        highlightSelectionMatches(),
        search({ top: false }),
        python(),
        syntaxHighlighting(pyrexHighlightStyle),
        pyrexEditorTheme,
        cmPlaceholder(placeholder),
        EditorView.contentAttributes.of({
          id: editorId,
          'aria-label': ariaLabel,
          spellcheck: 'false',
          autocapitalize: 'off',
          autocorrect: 'off',
        }),
        runShortcut,
        keymap.of([
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...foldKeymap,
          ...completionKeymap,
          indentWithTab,
        ]),
        escapeBlur,
        updateListener,
      ],
    });

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    // Initialize cursor stats
    const initLine = view.state.doc.lineAt(view.state.selection.main.head);
    setCursorInfo({
      line: initLine.number,
      col: view.state.selection.main.head - initLine.from + 1,
      lines: view.state.doc.lines,
    });

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once per component instance; value sync is handled below without recreating EditorView
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorId, ariaLabel, placeholder]);

  // Sync external prop updates (e.g. Clear / Reset / Preset button clicks)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (value !== current) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    const currentText = viewRef.current?.state.doc.toString() ?? value;
    const ok = await copyTextSafe(currentText);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    let msg = ok ? 'Copied' : 'Copy failed';
    if (msg === lastCopyAnnouncement) msg += '\u00A0';
    lastCopyAnnouncement = msg;

    setCopyState(ok ? 'copied' : 'failed');
    setCopyStatusText('');
    requestAnimationFrame(() => setCopyStatusText(msg));

    copyTimerRef.current = window.setTimeout(() => {
      setCopyState('idle');
      setCopyStatusText('');
    }, 2000);
  };

  return (
    <div
      data-surface="dark-code"
      data-testid="pyrex-code-editor"
      className={`relative bg-[#0B101E] text-slate-100 ${className}`}
    >
      <div
        ref={hostRef}
        className="pyrex-cm-host w-full overflow-hidden"
        style={{
          minHeight,
          maxHeight,
          fontSize: compact ? '0.8rem' : '0.875rem',
        }}
      />

      {showStatusBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E293B] bg-[#080D19] px-3.5 py-1.5 text-[11px] font-semibold text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-code text-slate-300">
              Ln {cursorInfo.line}, Col {cursorInfo.col}
            </span>
            <span className="hidden text-slate-400 sm:inline">Spaces: 4</span>
            <span className="inline-flex items-center gap-1 text-[#38BDF8]">
              <Sparkles className="h-3 w-3" />
              Auto-Pairs () [] {} &quot;&quot;
            </span>
            {onRun && (
              <span className="hidden text-slate-400 md:inline">Ctrl+Enter Run • Ctrl+/ Comment</span>
            )}
          </div>

          <span className="relative inline-flex items-center gap-2">
            <span
              role="status"
              className={`text-[11px] font-bold transition-opacity duration-150 ${
                copyState === 'idle'
                  ? 'opacity-0'
                  : copyState === 'copied'
                    ? 'text-emerald-300 opacity-100'
                    : 'text-rose-400 opacity-100'
              }`}
            >
              {copyStatusText}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Copy Python code"
              className="inline-flex min-h-[26px] min-w-[26px] items-center gap-1 rounded-lg border border-slate-700 bg-[#131F24] px-2 py-0.5 text-[11px] font-bold text-slate-200 transition-colors hover:border-[#38BDF8] hover:text-white"
            >
              {copyState === 'copied' ? (
                <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copyState === 'copied' ? 'Copied' : 'Copy'}</span>
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
