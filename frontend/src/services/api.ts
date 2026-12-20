import type {
  AssessmentStartResponse,
  AssessmentSubmitResponse,
  AuthResponse,
  CharacterClassInfo,
  CodeRunResponse,
  CommunityPost,
  CurriculumResponse,
  DashboardResponse,
  EventDetail,
  EventSubmitResponse,
  EventSummary,
  LeaderboardResponse,
  LessonSubmitResponse,
  ModuleItem,
  ProgressionResponse,
  User,
} from '../types/pyrex';

const API_BASE = import.meta.env.VITE_API_URL ?? '';
const TOKEN_STORAGE_KEY = 'pyrex_access_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody.detail === 'string') {
        detail = errBody.detail;
      } else if (Array.isArray(errBody.detail) && errBody.detail[0]?.msg) {
        detail = errBody.detail[0].msg;
      }
    } catch {
      // Keep generic message
    }
    throw new ApiError(detail, response.status);
  }

  return response.json() as Promise<T>;
}

// Auth
export function registerUser(payload: {
  email: string;
  username: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchMe(): Promise<User> {
  return request<User>('/api/auth/me');
}

// Characters & Cosmetics
export function fetchCharacters(): Promise<CharacterClassInfo[]> {
  return request<CharacterClassInfo[]>('/api/characters');
}

export function selectCharacterClass(characterClass: string): Promise<User> {
  return request<User>('/api/profile/character', {
    method: 'POST',
    body: JSON.stringify({ character_class: characterClass }),
  });
}

export function toggleCosmeticEquip(cosmeticId: string, equip: boolean): Promise<User> {
  return request<User>('/api/profile/cosmetics', {
    method: 'POST',
    body: JSON.stringify({ cosmetic_id: cosmeticId, equip }),
  });
}

// Skill Assessment
export function startAssessment(selfRating: 'new' | 'skilled' | 'master'): Promise<AssessmentStartResponse> {
  return request<AssessmentStartResponse>('/api/assessment/start', {
    method: 'POST',
    body: JSON.stringify({ self_rating: selfRating }),
  });
}

export function submitAssessment(payload: {
  assessment_id: number;
  answers: Record<string, number>;
}): Promise<AssessmentSubmitResponse> {
  return request<AssessmentSubmitResponse>('/api/assessment/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Dashboard & Progression
export function fetchDashboard(): Promise<DashboardResponse> {
  return request<DashboardResponse>('/api/dashboard');
}

export function fetchProgression(): Promise<ProgressionResponse> {
  return request<ProgressionResponse>('/api/progression');
}

// Curriculum & Lessons
export function fetchCurriculum(): Promise<CurriculumResponse> {
  return request<CurriculumResponse>('/api/curriculum');
}

export function fetchModuleDetail(moduleId: number): Promise<ModuleItem> {
  return request<ModuleItem>(`/api/curriculum/modules/${moduleId}`);
}

export function runPythonCode(code: string): Promise<CodeRunResponse> {
  return request<CodeRunResponse>('/api/lessons/run', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function submitLesson(payload: {
  module_id: number;
  lesson_id: number;
  code?: string;
  selected_choice_index?: number;
}): Promise<LessonSubmitResponse> {
  return request<LessonSubmitResponse>('/api/lessons/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Leaderboard
export function fetchLeaderboard(period: 'all_time' | 'weekly'): Promise<LeaderboardResponse> {
  return request<LeaderboardResponse>(`/api/leaderboard?period=${period}`);
}

// Events & Competitions
export function fetchEvents(): Promise<EventSummary[]> {
  return request<EventSummary[]>('/api/events');
}

export function fetchEventDetail(eventId: number): Promise<EventDetail> {
  return request<EventDetail>(`/api/events/${eventId}`);
}

export function submitEventEntry(
  eventId: number,
  payload: { answers: Record<string, number>; time_taken_seconds: number }
): Promise<EventSubmitResponse> {
  return request<EventSubmitResponse>(`/api/events/${eventId}/submit`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Community Guild
export function fetchCommunityPosts(tag?: string): Promise<CommunityPost[]> {
  const qs = tag && tag !== 'All' ? `?tag=${encodeURIComponent(tag)}` : '';
  return request<CommunityPost[]>(`/api/community${qs}`);
}

export function createCommunityPost(payload: {
  title: string;
  body: string;
  tag: string;
}): Promise<CommunityPost> {
  return request<CommunityPost>('/api/community', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function toggleLikeCommunityPost(postId: number): Promise<CommunityPost> {
  return request<CommunityPost>(`/api/community/${postId}/like`, {
    method: 'POST',
  });
}
