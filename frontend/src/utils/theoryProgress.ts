const STORAGE_KEY = 'pyrex_explored_module_theory_v1';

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
