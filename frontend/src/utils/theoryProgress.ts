const STORAGE_KEY = 'pyrex_explored_module_theory_v1';
const PDF_PROGRESS_KEY = 'pyrex_module_pdf_progress_v1';

export function getExploredModuleIds(): number[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

export function hasExploredModuleTheory(moduleId: number): boolean {
  return getExploredModuleIds().includes(moduleId);
}

export function markModuleTheoryExplored(moduleId: number): number[] {
  const existing = getExploredModuleIds();
  if (existing.includes(moduleId)) return existing;
  const updated = [...existing, moduleId];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota / private mode errors
  }
  return updated;
}

function readPdfProgressMap(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(PDF_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function getModulePdfProgress(moduleId: number): number {
  const map = readPdfProgressMap();
  const val = map[String(moduleId)];
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.min(100, Math.round(val))) : 0;
}

export function saveModulePdfProgress(moduleId: number, pct: number): number {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const map = readPdfProgressMap();
  const best = Math.max(map[String(moduleId)] ?? 0, clamped);
  map[String(moduleId)] = best;
  try {
    window.localStorage.setItem(PDF_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage restriction errors
  }
  return best;
}
