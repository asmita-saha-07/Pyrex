import { Eye, EyeOff, Moon, Sun, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MascotSpeechBubble } from '../components/OwlMascot';
import { FloatingCloudPair } from '../components/PixelCloudDecor';
import { useAuth } from '../context/useAuth';
import { useTheme } from '../context/useTheme';
import { ApiError } from '../services/api';

export function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode: 'login' | 'signup' = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);

  const { login, register, isAuthenticated, user } = useAuth();
  const { isLight, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const resolvePostAuthRoute = (u: { character_class: string | null; assessment_completed: boolean }) => {
    if (!u.character_class) return '/character-select';
    if (!u.assessment_completed) return '/assessment';
    return '/dashboard';
  };

  useEffect(() => {
    if (isAuthenticated && user) {
      const target = !user.character_class
        ? '/character-select'
        : !user.assessment_completed
          ? '/assessment'
          : '/dashboard';
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const isSignUp = mode === 'signup';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSocialNotice(null);
    setSubmitting(true);

    try {
      const loggedInUser = isSignUp
        ? await register(email.trim(), username.trim(), password)
        : await login(email.trim(), password);
      navigate(resolvePostAuthRoute(loggedInUser), { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to connect to Pyrex backend. Is FastAPI running on port 8000?');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent px-4 py-6 text-slate-100 sm:px-8">
      {/* Top Bar: Left Close (X) & Right Theme + Mode Toggle */}
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <Link
          to="/"
          aria-label="Return to landing page"
          className="rounded-xl border-2 border-[#263640] bg-[#0B101E]/60 p-2.5 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
        >
          <X className="h-5 w-5" />
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            aria-label={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            className="btn-3d rounded-xl border-2 border-[#37464F] border-b-4 bg-[#202F36] p-2.5 text-slate-300 hover:text-white active:border-b-2"
          >
            {isLight ? (
              <Moon className="h-4 w-4 text-[#1CB0F6]" />
            ) : (
              <Sun className="h-4 w-4 text-[#FF9600]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchParams(isSignUp ? {} : { mode: 'signup' }, { replace: true });
              setError(null);
              setSocialNotice(null);
            }}
            className="btn-3d rounded-2xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-[#1CB0F6] hover:bg-[#263840] active:border-b-2"
          >
            {isSignUp ? 'LOGIN' : 'SIGN UP'}
          </button>
        </div>
      </div>

      {/* Centered Duolingo-style Auth Form */}
      <main className="relative mx-auto mt-6 max-w-md sm:mt-10">
        <FloatingCloudPair className="-top-6 h-28 opacity-80" />
        {/* Mascot Header */}
        <div className="relative z-10 mb-6 flex justify-center">
          <MascotSpeechBubble mood="happy" owlSize={76}>
            <p className="font-bold text-white">
              {isSignUp
                ? 'Welcome! Create your profile to unlock Worlds 2–9 and track your XP!'
                : 'Welcome back, adventurer! Ready to keep your Python streak alive?'}
            </p>
          </MascotSpeechBubble>
        </div>

        <h1 className="font-silkscreen mb-6 text-center text-2xl font-bold text-white">
          {isSignUp ? 'Create your profile' : 'Log in'}
        </h1>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border-2 border-[#FF4B4B]/60 bg-[#2C1418] px-4 py-3 text-sm font-bold text-rose-200"
          >
            {error}
          </div>
        )}

        {socialNotice && (
          <div
            role="status"
            className="mb-4 rounded-2xl border-2 border-[#FF9600]/50 bg-[#FF9600]/10 px-4 py-3 text-xs font-bold text-[#FDBA74]"
          >
            {socialNotice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <div>
              <label
                htmlFor="pyrex-username"
                className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-300"
              >
                Username
              </label>
              <input
                id="pyrex-username"
                name="username"
                type="text"
                autoComplete="nickname"
                spellCheck={false}
                autoCapitalize="none"
                required
                minLength={2}
                maxLength={32}
                pattern="[a-zA-Z0-9_.-]+"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="pip_the_owl"
                className="pyrex-input w-full rounded-xl border-2 border-[#37464F] bg-[#202F36] px-4 py-3 text-sm font-bold text-white placeholder:text-slate-500 focus:border-[#1CB0F6] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="pyrex-email"
              className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-300"
            >
              Email
            </label>
            <input
              id="pyrex-email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="pyrex-input w-full rounded-xl border-2 border-[#37464F] bg-[#202F36] px-4 py-3 text-sm font-bold text-white placeholder:text-slate-500 focus:border-[#1CB0F6] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="pyrex-password"
              className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-300"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="pyrex-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                required
                minLength={isSignUp ? 6 : 1}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignUp ? 'At least 6 characters' : 'Enter your password'}
                className="pyrex-input w-full rounded-xl border-2 border-[#37464F] bg-[#202F36] py-3 pr-12 pl-4 text-sm font-bold text-white placeholder:text-slate-500 focus:border-[#1CB0F6] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-3d mt-2 w-full rounded-2xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-5 py-3.5 text-sm font-black uppercase tracking-wider text-[#0B101E] hover:brightness-105 disabled:opacity-60 active:border-b-0"
          >
            {submitting
              ? isSignUp
                ? 'Creating Account...'
                : 'Signing In...'
              : isSignUp
                ? 'CREATE ACCOUNT'
                : 'SIGN IN'}
          </button>
        </form>

        {/* OR Divider */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-0.5 flex-1 bg-[#263640]" />
          <span className="text-xs font-black tracking-widest text-slate-500">OR</span>
          <div className="h-0.5 flex-1 bg-[#263640]" />
        </div>

        {/* Social Auth Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() =>
              setSocialNotice(
                'Google OAuth requires client credentials in production. Use email & password above for instant local signup!'
              )
            }
            className="btn-3d flex items-center justify-center gap-2 rounded-2xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-4 py-3 text-xs font-black uppercase tracking-wider text-slate-100 hover:bg-[#263840] active:border-b-2"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            GOOGLE
          </button>

          <button
            type="button"
            onClick={() =>
              setSocialNotice(
                'GitHub OAuth requires client credentials in production. Use email & password above for instant local signup!'
              )
            }
            className="btn-3d flex items-center justify-center gap-2 rounded-2xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-4 py-3 text-xs font-black uppercase tracking-wider text-slate-100 hover:bg-[#263840] active:border-b-2"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
              <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
            </svg>
            GITHUB
          </button>
        </div>
      </main>
    </div>
  );
}
