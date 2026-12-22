import { Crown, Flame, Medal, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CharacterArt } from '../components/CharacterArt';
import { PixelHourglassLoader, RetroCoinAnimation } from '../components/LottieWidgets';
import { FloatingCloudPair } from '../components/PixelCloudDecor';
import { useAuth } from '../context/useAuth';
import { fetchLeaderboard } from '../services/api';
import type { LeaderboardResponse } from '../types/pyrex';

const CLASS_LABELS: Record<string, string> = {
  mage: 'Mage',
  swordmaster: 'Swordmaster',
  beast_tamer: 'Beast Tamer',
  healer: 'Healer',
  wanderer: 'Wanderer',
};

export function LeaderboardPage() {
  const { isAuthenticated, user } = useAuth();
  const [period, setPeriod] = useState<'all_time' | 'weekly'>('all_time');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestKey = `${period}-${user?.id ?? 'guest'}-${user?.xp ?? 0}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    fetchLeaderboard(period)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [period, requestKey]);

  const entries = data?.entries ?? [];
  const topThree = entries.slice(0, 3);

  return (
    <div className="bg-pixel-grid min-h-screen bg-[#0B101E] pb-20 pt-8 text-slate-100">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Header & Weekly/All-Time Switcher */}
        <div className="relative mb-8 flex flex-col items-start justify-between gap-5 overflow-hidden rounded-3xl border-2 border-[#263640] bg-[#131F24] p-6 shadow-xl sm:flex-row sm:items-center">
          <FloatingCloudPair className="h-24 opacity-55" />
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 font-pixel text-[10px] uppercase tracking-widest text-[#FF9600]">
              <Trophy className="h-3.5 w-3.5" />
              Hall of Champions
            </span>
            <h1 className="font-silkscreen mt-2 text-3xl font-bold text-white">Leaderboard</h1>
            <p className="mt-1 text-sm font-semibold text-slate-300">
              Live guild rankings calculated directly from earned quest, trial, and arena XP.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Leaderboard timeframe"
            className="flex rounded-2xl border-2 border-[#263640] bg-[#0B101E] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={period === 'all_time'}
              onClick={() => setPeriod('all_time')}
              className={`rounded-xl px-4 py-2 font-silkscreen text-xs font-bold uppercase transition-colors ${
                period === 'all_time'
                  ? 'bg-[#FF9600] text-[#0B101E]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              All-Time
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={period === 'weekly'}
              onClick={() => setPeriod('weekly')}
              className={`rounded-xl px-4 py-2 font-silkscreen text-xs font-bold uppercase transition-colors ${
                period === 'weekly'
                  ? 'bg-[#1CB0F6] text-[#0B101E]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Weekly
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-[300px] items-center justify-center rounded-3xl border-2 border-[#1E293B] bg-[#131F24]/70">
            <PixelHourglassLoader size={54} label="Tallying Guild XP..." />
          </div>
        ) : error ? (
          <div className="rounded-3xl border-2 border-rose-500/40 bg-[#131F24] p-8 text-center">
            <p className="font-silkscreen text-lg text-white">Could Not Load Rankings</p>
            <p className="mt-2 text-sm text-slate-300">{error}</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-3xl border-2 border-[#263640] bg-[#131F24] p-10 text-center">
            <Trophy className="mx-auto h-10 w-10 text-slate-500" />
            <h2 className="font-silkscreen mt-3 text-lg font-bold text-white">
              No XP Recorded Yet
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Complete a Python quest or arena event to claim the #1 throne!
            </p>
            <Link
              to="/dashboard"
              className="btn-3d mt-5 inline-block rounded-2xl border-b-4 border-[#46A302] bg-[#58CC02] px-6 py-2.5 text-xs font-black uppercase text-[#0B101E]"
            >
              Start Earning XP
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Top 3 RPG Podium */}
            <div className="grid gap-4 md:grid-cols-3">
              {topThree.map((entry, idx) => {
                const podiumBorder =
                  idx === 0
                    ? 'border-[#FACC15] bg-[#1B1D1A]'
                    : idx === 1
                      ? 'border-slate-300/70 bg-[#151E28]'
                      : 'border-amber-600/70 bg-[#1A181B]';
                const badgeColor =
                  idx === 0 ? '#FACC15' : idx === 1 ? '#CBD5E1' : '#D97706';

                return (
                  <div
                    key={entry.user_id}
                    className={`relative flex flex-col items-center rounded-3xl border-2 p-6 text-center shadow-xl ${podiumBorder} ${
                      entry.is_current_user ? 'ring-2 ring-[#1CB0F6]' : ''
                    }`}
                  >
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-pixel text-[9px] uppercase text-[#0B101E]"
                      style={{ backgroundColor: badgeColor }}
                    >
                      {idx === 0 ? (
                        <Crown className="h-3.5 w-3.5" />
                      ) : (
                        <Medal className="h-3.5 w-3.5" />
                      )}
                      Rank #{entry.rank}
                    </span>

                    <div className="mt-4">
                      <CharacterArt
                        characterClass={entry.character_class}
                        stage={entry.evolution_stage}
                        size={96}
                      />
                    </div>

                    <h2 className="font-silkscreen mt-3 text-lg font-bold text-white">
                      {entry.username}
                      {entry.is_current_user && (
                        <span className="ml-1.5 text-xs text-[#1CB0F6]">(You)</span>
                      )}
                    </h2>
                    <p className="mt-0.5 text-xs font-bold text-slate-400">
                      {CLASS_LABELS[entry.character_class] ?? 'Wanderer'} • Lv.
                      {entry.character_level}
                    </p>

                    <div className="mt-4 flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-silkscreen text-base font-bold text-[#FF9600]">
                        <RetroCoinAnimation size={20} />
                        {entry.xp} XP
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-300">
                        <Flame className="h-3.5 w-3.5 fill-[#FF9600] text-[#FF9600]" />
                        {entry.streak}d
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Full Ranked Roster */}
            <div className="rounded-3xl border-2 border-[#263640] bg-[#131F24] p-5 shadow-xl sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-silkscreen text-sm font-bold uppercase tracking-wider text-slate-300">
                  {period === 'weekly' ? 'This Week’s Top Adventurers' : 'All-Time Guild Rankings'}
                </h2>
                {isAuthenticated && data?.current_user_rank && (
                  <span className="rounded-xl border border-[#1CB0F6]/40 bg-[#1CB0F6]/15 px-3 py-1 text-xs font-extrabold text-[#1CB0F6]">
                    Your Standing: #{data.current_user_rank}
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {entries.map((entry) => (
                  <div
                    key={entry.user_id}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 px-4 py-3 transition-colors ${
                      entry.is_current_user
                        ? 'border-[#1CB0F6] bg-[#152834]'
                        : 'border-[#1E293B] bg-[#0B101E]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-pixel text-xs ${
                          entry.rank === 1
                            ? 'bg-[#FACC15] text-[#0B101E]'
                            : entry.rank === 2
                              ? 'bg-slate-300 text-[#0B101E]'
                              : entry.rank === 3
                                ? 'bg-amber-600 text-[#0B101E]'
                                : 'bg-[#131F24] text-slate-300'
                        }`}
                      >
                        #{entry.rank}
                      </span>

                      <CharacterArt
                        characterClass={entry.character_class}
                        stage={entry.evolution_stage}
                        size={44}
                      />

                      <div>
                        <p className="font-silkscreen text-sm font-bold text-white">
                          {entry.username}
                          {entry.is_current_user && (
                            <span className="ml-2 rounded-md bg-[#1CB0F6]/20 px-1.5 py-0.5 font-sans text-[10px] font-black uppercase text-[#1CB0F6]">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-semibold text-slate-400">
                          {CLASS_LABELS[entry.character_class] ?? 'Wanderer'} • Stage{' '}
                          {entry.evolution_stage} • Level {entry.character_level}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-300">
                        <Flame className="h-3.5 w-3.5 fill-[#FF9600] text-[#FF9600]" />
                        {entry.streak}d
                      </span>
                      <span className="inline-flex items-center gap-1 font-silkscreen text-sm font-bold text-[#FF9600]">
                        <RetroCoinAnimation size={18} />
                        {entry.xp} XP
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
