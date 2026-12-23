import type { Lesson, ModuleItem } from '../types/pyrex';

export type RoadmapNodeKind =
  | 'completed'
  | 'current'
  | 'locked'
  | 'challenge'
  | 'milestone'
  | 'boss';

export interface WorldThemeMeta {
  worldNumber: number;
  worldName: string;
  realmTag: string;
  accentColor: string;
  secondaryColor: string;
  glowRgba: string;
  bannerBg: string;
  lightBannerBg: string;
  mascotTip: string;
  milestoneReward: string;
  isFinalBossWorld?: boolean;
}

export const WORLD_THEMES: Record<number, WorldThemeMeta> = {
  1: {
    worldNumber: 1,
    worldName: 'Python Origins',
    realmTag: 'WORLD 1 • FOUNDATION REALM',
    accentColor: '#1CB0F6',
    secondaryColor: '#38BDF8',
    glowRgba: 'rgba(28, 176, 246, 0.35)',
    bannerBg: 'from-[#0F2438] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#C8E4FF] via-[#E4F2FF] to-[#D6ECFF]',
    mascotTip:
      'Every grand interpreter begins with print(). Clear all 4 nodes to awaken your first Star Trial!',
    milestoneReward: 'Origin Spark +25 XP',
  },
  2: {
    worldNumber: 2,
    worldName: 'Fundamentals Outpost',
    realmTag: 'WORLD 2 • SYNTAX CITADEL',
    accentColor: '#38BDF8',
    secondaryColor: '#FF9600',
    glowRgba: 'rgba(56, 189, 248, 0.35)',
    bannerBg: 'from-[#10253B] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#C8E4FF] via-[#E4F2FF] to-[#FDEBD2]',
    mascotTip:
      'Watch your variable names and types closely—type() is your compass in the Fundamentals Outpost!',
    milestoneReward: 'Syntax Compass +55 XP',
  },
  3: {
    worldNumber: 3,
    worldName: 'Listwood Canopy',
    realmTag: 'WORLD 3 • ORDERED COLLECTIONS',
    accentColor: '#58CC02',
    secondaryColor: '#89E219',
    glowRgba: 'rgba(88, 204, 2, 0.35)',
    bannerBg: 'from-[#102B1A] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#C6F4D8] via-[#E4F6EC] to-[#D6F0E4]',
    mascotTip:
      'Remember: Python list indices start at 0, and negative indices count backwards from the end!',
    milestoneReward: 'Canopy Relic +65 XP',
  },
  4: {
    worldNumber: 4,
    worldName: 'Looping Jungle',
    realmTag: 'WORLD 4 • ITERATION WILDS',
    accentColor: '#A855F7',
    secondaryColor: '#CE82FF',
    glowRgba: 'rgba(168, 85, 247, 0.35)',
    bannerBg: 'from-[#231538] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#E2D4FF] via-[#EDE6FF] to-[#DFD4FA]',
    mascotTip:
      'Beware infinite while loops! Always double-check your loop counter and break conditions.',
    milestoneReward: 'Cycle Rune +75 XP',
  },
  5: {
    worldNumber: 5,
    worldName: 'Set Sanctum',
    realmTag: 'WORLD 5 • UNIQUE RELICS',
    accentColor: '#F43F5E',
    secondaryColor: '#FB7185',
    glowRgba: 'rgba(244, 63, 94, 0.35)',
    bannerBg: 'from-[#331320] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#FDD5DC] via-[#F9E6EB] to-[#F6DCE2]',
    mascotTip:
      'Sets automatically banish duplicates—and remember, {} creates an empty dict, while set() creates an empty set!',
    milestoneReward: 'Uniqueness Seal +85 XP',
  },
  6: {
    worldNumber: 6,
    worldName: 'Tuple Vaults',
    realmTag: 'WORLD 6 • IMMUTABLE ARCHIVE',
    accentColor: '#14B8A6',
    secondaryColor: '#2DD4BF',
    glowRgba: 'rgba(20, 184, 166, 0.35)',
    bannerBg: 'from-[#0E2929] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#B8F0E8] via-[#DFF5F3] to-[#CCEBE8]',
    mascotTip:
      'A single-element tuple needs a trailing comma like (42,)—without it, Python sees just parentheses!',
    milestoneReward: 'Vault Key +95 XP',
  },
  7: {
    worldNumber: 7,
    worldName: 'Stringweaver Spire',
    realmTag: 'WORLD 7 • TEXT ALCHEMY',
    accentColor: '#0EA5E9',
    secondaryColor: '#7DD3FC',
    glowRgba: 'rgba(14, 165, 233, 0.35)',
    bannerBg: 'from-[#0E2439] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#C8E4FF] via-[#E4F2FF] to-[#D6ECFF]',
    mascotTip:
      'Strings are immutable too—methods like .strip(), .split(), and f-strings forge brand new strings!',
    milestoneReward: 'Glyph Crest +100 XP',
  },
  8: {
    worldNumber: 8,
    worldName: 'Dictionary Dungeon',
    realmTag: 'WORLD 8 • KEY-VALUE LABYRINTH',
    accentColor: '#FF9600',
    secondaryColor: '#FACC15',
    glowRgba: 'rgba(255, 150, 0, 0.35)',
    bannerBg: 'from-[#30200D] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#FCE2A8] via-[#FBF0D9] to-[#F7E6C4]',
    mascotTip:
      'Use .get(key, default) when exploring unknown keys so a KeyError trap never ambushes your hero!',
    milestoneReward: 'Keymaster Emblem +110 XP',
  },
  9: {
    worldNumber: 9,
    worldName: 'Function Citadel',
    realmTag: 'WORLD 9 • FINAL BOSS ARENA',
    accentColor: '#F59E0B',
    secondaryColor: '#EF4444',
    glowRgba: 'rgba(245, 158, 11, 0.4)',
    bannerBg: 'from-[#381414] via-[#241811] to-[#0B101E]',
    lightBannerBg: 'from-[#FCE2A8] via-[#FBEAE2] to-[#FAD0D0]',
    mascotTip:
      'Final Boss ahead! Master def, parameters, return values, and scope to defeat the Syntax Dragon!',
    milestoneReward: 'Grand Interpreter Crown',
    isFinalBossWorld: true,
  },
};

export function getWorldMeta(mod: ModuleItem): WorldThemeMeta {
  const preset = WORLD_THEMES[mod.order_index];
  if (preset) {
    return preset;
  }
  return {
    worldNumber: mod.order_index,
    worldName: mod.title.replace(/^Module\s*\d+:\s*/i, ''),
    realmTag: `WORLD ${mod.order_index} • PYTHON REALM`,
    accentColor: mod.theme_color || '#1CB0F6',
    secondaryColor: '#FF9600',
    glowRgba: 'rgba(28, 176, 246, 0.3)',
    bannerBg: 'from-[#132233] via-[#131F24] to-[#0B101E]',
    lightBannerBg: 'from-[#C8E4FF] via-[#E4F2FF] to-[#D6ECFF]',
    mascotTip: mod.subtitle || 'Keep coding forward—every lesson powers up your Python skills!',
    milestoneReward: mod.badge_title || `World ${mod.order_index} Star`,
    isFinalBossWorld: false,
  };
}

/**
 * Determine the visual node state for a lesson in a module.
 */
export function resolveRoadmapNodeKind(
  mod: ModuleItem,
  lesson: Lesson,
  isCurrentLesson: boolean,
  isBossWorld: boolean
): RoadmapNodeKind {
  if (mod.is_locked) return 'locked';
  if (lesson.is_completed) {
    return isBossWorld && lesson.is_milestone ? 'boss' : 'completed';
  }
  if (isCurrentLesson) {
    return isBossWorld && lesson.is_milestone ? 'boss' : 'current';
  }
  if (isBossWorld && lesson.is_milestone) return 'boss';
  if (lesson.is_milestone) return 'milestone';
  if (lesson.lesson_type === 'code' || lesson.lesson_type === 'debugging') {
    return 'challenge';
  }
  return 'current';
}

/**
 * Find the single best "current" lesson ID across all unlocked modules
 * (the first incomplete lesson in the earliest unlocked module that still has incomplete lessons).
 */
export function findActiveLessonId(modules: ModuleItem[]): number | null {
  for (const mod of modules) {
    if (mod.is_locked) continue;
    const nextIncomplete = mod.lessons.find((l) => !l.is_completed);
    if (nextIncomplete) {
      return nextIncomplete.id;
    }
  }
  return null;
}

/**
 * Normalized horizontal offset percentages (in a 0..100 coordinate space)
 * so the winding path and SVG curve stay aligned across mobile, tablet, and desktop.
 */
export const WINDING_X_PCT = [50, 74, 50, 26];
