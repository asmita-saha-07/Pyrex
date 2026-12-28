import { motion } from 'framer-motion';
import { ArrowRight, Check, Shield, Sparkles, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CharacterArt } from '../components/CharacterArt';
import { PixelHourglassLoader } from '../components/LottieWidgets';
import { MascotGuideCard } from '../components/MascotStages';
import { FloatingCloudPair } from '../components/PixelCloudDecor';
import { useAuth } from '../context/useAuth';
import { useMascot } from '../context/useMascot';
import { useTheme } from '../context/useTheme';
import { resolveReadableAccent } from '../utils/themeColors';
import { fetchCharacters, selectCharacterClass } from '../services/api';
import type { CharacterClassInfo } from '../types/pyrex';

export function CharacterSelectPage() {
  const { user, isAuthenticated, isLoading, setUserProfile } = useAuth();
  const { triggerCelebrate } = useMascot();
  const { isLight } = useTheme();
  const navigate = useNavigate();

  const [characters, setCharacters] = useState<CharacterClassInfo[]>([]);
  const [selectedId, setSelectedId] = useState<string>('mage');
  const [loadingChars, setLoadingChars] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/login?mode=signup', { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate]);

  useEffect(() => {
    let active = true;
    fetchCharacters()
      .then((list) => {
        if (!active) return;
        setCharacters(list);
        if (user?.character_class) {
          setSelectedId(user.character_class);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load character classes.');
      })
      .finally(() => {
        if (active) setLoadingChars(false);
      });
    return () => {
      active = false;
    };
  }, [user?.character_class]);

  const classSpecific = characters.filter((c) => !c.is_common);
  const commonChar = characters.find((c) => c.is_common);
  const activeChar = characters.find((c) => c.id === selectedId) ?? characters[0];

  const handleConfirm = async () => {
    if (!activeChar) return;
    setSaving(true);
    setError(null);
    try {
      const updatedUser = await selectCharacterClass(activeChar.id);
      setUserProfile(updatedUser);
      triggerCelebrate();
      if (!updatedUser.assessment_completed) {
        navigate('/assessment');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save character choice.');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading || loadingChars) {
    return (
      <div className="bg-pixel-grid flex min-h-[80vh] items-center justify-center bg-[#0B101E]">
        <PixelHourglassLoader size={56} label="Summoning Hero Classes..." />
      </div>
    );
  }

  return (
    <div className="bg-pixel-grid min-h-screen bg-[#0B101E] px-4 py-10 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* Step Header */}
        <div className="relative mb-8 text-center">
          <FloatingCloudPair className="-top-4 h-28 opacity-75" />
          <span className="relative z-10 inline-flex items-center gap-2 rounded-full border border-[#FF9600]/40 bg-[#131F24] px-4 py-1 font-pixel text-[10px] uppercase tracking-widest text-[#FF9600]">
            <Shield className="h-3.5 w-3.5" />
            Step 1 of 2 • Hero Forge
          </span>
          <h1 className="font-silkscreen mt-3 text-3xl font-bold text-white sm:text-4xl">
            Choose Your Character
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm font-semibold text-slate-300">
            Select a specialized Python RPG class—or choose the universal{' '}
            <span className="text-[#FF9600]">Wanderer (Char for All)</span>. Your hero visually
            evolves as you earn XP!
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mx-auto mb-6 max-w-2xl rounded-2xl border-2 border-rose-500/50 bg-[#2C1418] px-4 py-3 text-center text-sm font-bold text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Main Wireframe Grid: Left = 4 Classes, Right = Char for All + Live Hero Preview */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: 4 Core RPG Classes */}
          <div className="space-y-3.5 lg:col-span-6">
            <h2 className="font-silkscreen text-xs font-bold uppercase tracking-widest text-slate-400">
              Specialized RPG Classes
            </h2>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
              {classSpecific.map((cls) => {
                const isSelected = selectedId === cls.id;
                return (
                  <motion.button
                    key={cls.id}
                    type="button"
                    whileHover={{ x: 4 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => setSelectedId(cls.id)}
                    aria-pressed={isSelected}
                    className={`group flex w-full items-center gap-4 rounded-2xl border-2 border-b-4 p-4 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      isSelected
                        ? 'bg-[#17252D] shadow-xl'
                        : 'border-[#263640] bg-[#131F24] hover:border-slate-500'
                    }`}
                    style={
                      isSelected
                        ? { borderColor: cls.theme_color, boxShadow: `0 0 28px ${cls.theme_color}26` }
                        : undefined
                    }
                  >
                    <div
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 bg-[#0B101E]"
                      style={{ borderColor: `${cls.theme_color}66` }}
                    >
                      <CharacterArt characterClass={cls.id} stage={user?.evolution_stage ?? 1} size={58} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-silkscreen text-base font-bold text-white">
                          {cls.name}
                        </span>
                        <span
                          className="rounded-lg px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#0B101E]"
                          style={{ backgroundColor: cls.theme_color }}
                        >
                          {cls.trait}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-bold text-slate-400">{cls.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-300">{cls.description}</p>
                    </div>

                    {isSelected && (
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#0B101E]"
                        style={{ backgroundColor: cls.theme_color }}
                      >
                        <Check className="h-4 w-4 stroke-[3]" />
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Live Selected Hero Showcase + Char for All Option */}
          <div className="space-y-5 lg:col-span-6">
            {activeChar && (
              <motion.div
                key={activeChar.id}
                initial={{ opacity: 0.6, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22 }}
                className="rounded-3xl border-2 bg-[#131F24] p-6 shadow-2xl"
                style={{ borderColor: activeChar.theme_color }}
              >
                <div className="flex flex-col items-center gap-5 sm:flex-row">
                  <div
                    className="flex h-40 w-40 shrink-0 items-center justify-center rounded-3xl border-2 bg-[#0B101E]"
                    style={{
                      borderColor: `${activeChar.theme_color}88`,
                      boxShadow: `0 0 36px ${activeChar.theme_color}25`,
                    }}
                  >
                    <CharacterArt
                      characterClass={activeChar.id}
                      stage={user?.evolution_stage ?? 1}
                      equippedCosmetics={user?.equipped_cosmetics}
                      size={140}
                    />
                  </div>

                  <div className="text-center sm:text-left">
                    <span
                      className="font-pixel text-[10px] uppercase tracking-wider"
                      style={{ color: resolveReadableAccent(activeChar.theme_color, isLight) }}
                    >
                      {activeChar.is_common ? 'Universal Hero (Char for All)' : activeChar.title}
                    </span>
                    <h2 className="font-silkscreen mt-1 text-2xl font-bold text-white">
                      {activeChar.name}
                    </h2>
                    <p className="mt-2 text-sm font-semibold text-slate-200">
                      {activeChar.description}
                    </p>
                    <p className="mt-2 text-xs font-bold text-slate-400">
                      Personality: <span className="text-slate-200">{activeChar.personality}</span>
                    </p>
                  </div>
                </div>

                {/* Evolution Stages Preview */}
                <div className="mt-6 border-t border-[#263640] pt-4">
                  <p className="mb-3 flex items-center gap-1.5 font-silkscreen text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <Sparkles className="h-3.5 w-3.5 text-[#FF9600]" />
                    Evolution Path (Unlocks with XP)
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {activeChar.stages.map((st) => (
                      <div
                        key={st.stage}
                        className="rounded-xl border border-[#263640] bg-[#0B101E] p-2.5 text-center"
                      >
                        <p className="font-pixel text-[8px] text-slate-400">Stage {st.stage}</p>
                        <p className="mt-1 text-xs font-extrabold text-white">{st.name}</p>
                        <p
                          className="mt-0.5 text-[10px] font-bold"
                          style={{ color: resolveReadableAccent(activeChar.accent_color, isLight) }}
                        >
                          {st.min_xp} XP
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Common Character Option ("Char for All") from Wireframe 2 */}
            {commonChar && (
              <button
                type="button"
                onClick={() => setSelectedId(commonChar.id)}
                aria-pressed={selectedId === commonChar.id}
                className={`flex w-full items-center gap-4 rounded-2xl border-2 border-b-4 p-4 text-left transition-all ${
                  selectedId === commonChar.id
                    ? 'border-[#FF9600] bg-[#1A242B] shadow-lg'
                    : 'border-[#263640] bg-[#131F24] hover:border-[#FF9600]/60'
                }`}
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FF9600]/40 bg-[#0B101E]">
                  <CharacterArt characterClass={commonChar.id} stage={1} size={50} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#FF9600]" />
                    <span className="font-silkscreen text-sm font-bold text-white">
                      Char for All — {commonChar.name}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    Prefer a balanced common hero instead of a specialized class? Choose Wanderer!
                  </p>
                </div>
                {selectedId === commonChar.id && (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FF9600] text-[#0B101E]">
                    <Check className="h-4 w-4 stroke-[3]" />
                  </span>
                )}
              </button>
            )}

            {/* Mascot Note + Confirm CTA */}
            <MascotGuideCard stage={user?.mascot_stage ?? 1} title="Pip — Spiritual Guide">
              Pick the hero that resonates with you—you can always inspect your evolutions and equip
              arena outfits later in the Evolution Forge!
            </MascotGuideCard>

            <button
              type="button"
              disabled={saving || !activeChar}
              onClick={handleConfirm}
              className="btn-3d flex w-full items-center justify-center gap-2.5 rounded-2xl border-b-4 border-[#46A302] bg-[#58CC02] px-6 py-4 font-silkscreen text-sm font-bold uppercase tracking-wider text-[#0B101E] shadow-xl hover:brightness-105 disabled:opacity-60 active:border-b-0"
            >
              {saving
                ? 'Forging Character...'
                : user?.assessment_completed
                  ? `Save ${activeChar?.name ?? 'Character'} & Return`
                  : `Lock In ${activeChar?.name ?? 'Character'} & Start Skill Trial`}
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
