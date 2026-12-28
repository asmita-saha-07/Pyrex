const STORAGE_KEY_PREFIX = 'pyrex_explored_module_theory_v2';
const PDF_PROGRESS_KEY_PREFIX = 'pyrex_module_pdf_progress_v2';

let activeTheoryUserScope = 'guest';

/**
 * Scope theory exploration & PDF reading progress in localStorage per authenticated user ID
 * so switching accounts on a shared browser never leaks another learner's progress.
 */
export function setActiveTheoryUser(userId: number | null | undefined): void {
  activeTheoryUserScope = userId ? `user_${userId}` : 'guest';
}

function getExploredKey(userId?: number | null): string {
  const scope = userId !== undefined ? (userId ? `user_${userId}` : 'guest') : activeTheoryUserScope;
  return `${STORAGE_KEY_PREFIX}:${scope}`;
}

function getPdfProgressKey(userId?: number | null): string {
  const scope = userId !== undefined ? (userId ? `user_${userId}` : 'guest') : activeTheoryUserScope;
  return `${PDF_PROGRESS_KEY_PREFIX}:${scope}`;
}

export function getExploredModuleIds(userId?: number | null): number[] {
  try {
    const raw = window.localStorage.getItem(getExploredKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is number => typeof x === 'number') : [];
  } catch {
    return [];
  }
}

export function hasExploredModuleTheory(moduleId: number, userId?: number | null): boolean {
  return getExploredModuleIds(userId).includes(moduleId);
}

export function markModuleTheoryExplored(moduleId: number, userId?: number | null): number[] {
  const existing = getExploredModuleIds(userId);
  if (existing.includes(moduleId)) return existing;
  const updated = [...existing, moduleId];
  try {
    window.localStorage.setItem(getExploredKey(userId), JSON.stringify(updated));
  } catch {
    // Ignore storage quota / private mode errors
  }
  return updated;
}

function readPdfProgressMap(userId?: number | null): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(getPdfProgressKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, number>)
      : {};
  } catch {
    return {};
  }
}

export function getModulePdfProgress(moduleId: number, userId?: number | null): number {
  const map = readPdfProgressMap(userId);
  const val = map[String(moduleId)];
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(0, Math.min(100, Math.round(val)))
    : 0;
}

export function saveModulePdfProgress(moduleId: number, pct: number, userId?: number | null): number {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const map = readPdfProgressMap(userId);
  const best = Math.max(map[String(moduleId)] ?? 0, clamped);
  map[String(moduleId)] = best;
  try {
    window.localStorage.setItem(getPdfProgressKey(userId), JSON.stringify(map));
  } catch {
    // Ignore storage restriction errors
  }
  return best;
}
