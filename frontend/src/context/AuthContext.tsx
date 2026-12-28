import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ApiError,
  fetchMe,
  getStoredToken,
  loginUser,
  registerUser,
  setStoredToken,
} from '../services/api';
import type { User } from '../types/pyrex';
import { setActiveTheoryUser } from '../utils/theoryProgress';
import { AuthContext, type WelcomeAnimationVariant } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [showPostLoginWelcome, setShowPostLoginWelcome] = useState<boolean>(false);
  const [welcomeVariant, setWelcomeVariant] = useState<WelcomeAnimationVariant>('login');
  const [welcomeCourseTitle, setWelcomeCourseTitle] = useState<string | null>(null);

  const dismissPostLoginWelcome = useCallback(() => {
    setShowPostLoginWelcome(false);
    setWelcomeCourseTitle(null);
  }, []);

  const triggerCourseComplete = useCallback((courseTitle?: string) => {
    setWelcomeVariant('course_complete');
    setWelcomeCourseTitle(courseTitle ?? null);
    setShowPostLoginWelcome(true);
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setActiveTheoryUser(null);
      setUser(null);
      setToken(null);
      setIsLoading(false);
      return;
    }
    try {
      const profile = await fetchMe();
      setActiveTheoryUser(profile.id);
      setUser(profile);
      setToken(activeToken);
    } catch (err) {
      // Only wipe credentials on explicit 401 unauthorized; preserve token across transient 5xx/offline errors
      if (err instanceof ApiError && err.status === 401) {
        setActiveTheoryUser(null);
        setStoredToken(null);
        setToken(null);
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const activeToken = getStoredToken();
    if (!activeToken) return;

    let active = true;
    fetchMe()
      .then((profile) => {
        if (!active) return;
        setActiveTheoryUser(profile.id);
        setUser(profile);
        setToken(activeToken);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          setActiveTheoryUser(null);
          setStoredToken(null);
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onAuthExpired = () => {
      setActiveTheoryUser(null);
      setStoredToken(null);
      setToken(null);
      setUser(null);
      setShowPostLoginWelcome(false);
    };
    window.addEventListener('pyrex:auth-expired', onAuthExpired);
    return () => window.removeEventListener('pyrex:auth-expired', onAuthExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginUser({ email, password });
    setActiveTheoryUser(res.user.id);
    setStoredToken(res.access_token);
    setToken(res.access_token);
    setUser(res.user);
    setWelcomeVariant('login');
    setWelcomeCourseTitle(null);
    setShowPostLoginWelcome(true);
    return res.user;
  }, []);

  const register = useCallback(async (email: string, username: string, password: string) => {
    const res = await registerUser({ email, username, password });
    setActiveTheoryUser(res.user.id);
    setStoredToken(res.access_token);
    setToken(res.access_token);
    setUser(res.user);
    setWelcomeVariant('register');
    setWelcomeCourseTitle(null);
    setShowPostLoginWelcome(true);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setActiveTheoryUser(null);
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setShowPostLoginWelcome(false);
  }, []);

  const setUserProfile = useCallback((updated: User) => {
    setUser(updated);
  }, []);

  const applyXpUpdate = useCallback((newTotalXp: number, completedLessonId?: number) => {
    setUser((prev) => {
      if (!prev) return prev;
      const completed =
        completedLessonId && !prev.completed_lesson_ids.includes(completedLessonId)
          ? [...prev.completed_lesson_ids, completedLessonId]
          : prev.completed_lesson_ids;
      return {
        ...prev,
        xp: newTotalXp,
        completed_lesson_ids: completed,
      };
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isLoading,
        showPostLoginWelcome,
        welcomeVariant,
        welcomeCourseTitle,
        dismissPostLoginWelcome,
        triggerCourseComplete,
        login,
        register,
        logout,
        refreshUser,
        setUserProfile,
        applyXpUpdate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
