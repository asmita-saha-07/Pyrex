import {
  Award,
  BookOpen,
  Check,
  Code2,
  Compass,
  FileText,
  Flame,
  HelpCircle,
  Lock,
  Play,
  RefreshCw,
  Sparkles,
  Star,
  Trophy,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CharacterArt } from '../components/CharacterArt';
import { DynamicChapterQuizModal } from '../components/DynamicChapterQuizModal';
import { AuthGateModal } from '../components/LessonModal';
import { PixelHourglassLoader, RetroCoinAnimation } from '../components/LottieWidgets';
import { MascotGuideCard } from '../components/MascotStages';
import { OwlMascot } from '../components/OwlMascot';
import { StudyMaterialReader } from '../components/StudyMaterialReader';
import { useAuth } from '../context/useAuth';
import {
  fetchCurriculum,
  fetchCurriculumSource,
  fetchDashboard,
  fetchModuleStudyMaterial,
  reloadCurriculumPdf,
  uploadCurriculumPdf,
} from '../services/api';
import type {
  CurriculumSourceInfo,
  DashboardResponse,
  ModuleItem,
  ModuleStudyMaterial,
} from '../types/pyrex';
import { getExploredModuleIds, markModuleTheoryExplored } from '../utils/theoryProgress';

// Staggered horizontal offsets creating a winding RPG progression map
const WINDING_OFFSETS = [
  'translate-x-0',
  'translate-x-10 sm:translate-x-16',
  'translate-x-0',
  '-translate-x-10 sm:-translate-x-16',
];

export function CurriculumPage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [curriculumSource, setCurriculumSource] = useState<CurriculumSourceInfo | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [quizModalModule, setQuizModalModule] = useState<ModuleItem | null>(null);
  const [studyModalModule, setStudyModalModule] = useState<ModuleItem | null>(null);
  const [studyModalData, setStudyModalData] = useState<ModuleStudyMaterial | null>(null);
  const [loadingStudy, setLoadingStudy] = useState(false);
  const [exploredModuleIds, setExploredModuleIds] = useState<number[]>(() => getExploredModuleIds());
  const studyDialogRef = useRef<HTMLDialogElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gateModalModule, setGateModalModule] = useState<string | undefined>(undefined);
  const [gateOpen, setGateOpen] = useState(false);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const requestKey = `${isAuthenticated}-${user?.id ?? 'guest'}-${user?.xp ?? 0}-${reloadNonce}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    const promises: [
      Promise<{ modules: ModuleItem[] }>,
      Promise<DashboardResponse | null>,
      Promise<CurriculumSourceInfo | null>,
    ] = [
      fetchCurriculum(),
      isAuthenticated ? fetchDashboard().catch(() => null) : Promise.resolve(null),
      fetchCurriculumSource().catch(() => null),
    ];

    Promise.all(promises)
      .then(([currData, dashData, srcData]) => {
        if (!active) return;
        setModules(currData.modules);
        setDashboard(dashData);
        setCurriculumSource(srcData);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load curriculum. Ensure the FastAPI backend is running on port 8000.'
        );
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, requestKey]);

  const handleMarkExplored = (modId: number) => {
    setExploredModuleIds(markModuleTheoryExplored(modId));
  };

  const handleOpenStudyGuide = async (mod: ModuleItem) => {
    setStudyModalModule(mod);
    setStudyModalData(null);
    setLoadingStudy(true);
    studyDialogRef.current?.showModal();
    try {
      const data = await fetchModuleStudyMaterial(mod.id);
      setStudyModalData(data);
      handleMarkExplored(mod.id);
    } catch (err) {
      setLockedNotice(err instanceof Error ? err.message : 'Unable to load study material.');
      studyDialogRef.current?.close();
    } finally {
      setLoadingStudy(false);
    }
  };

  const handleUploadPdfFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPdf(true);
    setPdfNotice(null);
    try {
      const updated = await uploadCurriculumPdf(file);
      setCurriculumSource(updated);
      setPdfNotice(
        `Loaded "${updated.source_filename}" (${updated.chapters.length} chapters, ${updated.page_count} pages). All quizzes now draw from this PDF!`
      );
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setPdfNotice(err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleReloadDiskPdf = async () => {
    setUploadingPdf(true);
    setPdfNotice(null);
    try {
      const updated = await reloadCurriculumPdf();
      setCurriculumSource(updated);
      setPdfNotice(
        `Reloaded "${updated.source_filename}" (${updated.chapters.length} chapters) from backend/content/curriculum.pdf!`
      );
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setPdfNotice(err instanceof Error ? err.message : 'Could not reload PDF from disk.');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleLockedClick = (mod: ModuleItem) => {
    if (!isAuthenticated) {
      setGateModalModule(mod.title);
      setGateOpen(true);
    } else {
      setLockedNotice(
        mod.unlock_requirement ||
          `Complete the Level ${mod.order_index - 1} Star Trial to unlock ${mod.title}!`
      );
    }
  };

  const activeUser = dashboard?.user ?? user;
  const charInfo = dashboard?.character_info;
  const mascotInfo = dashboard?.mascot_current;

  return (
    <div className="bg-pixel-grid min-h-screen bg-[#0B101E] pb-20 pt-8 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Authenticated RPG Hero Dashboard HUD */}
        {isAuthenticated && activeUser ? (
          <div className="mb-10 space-y-5">
            {/* Onboarding Nudge if character or skill assessment not done yet */}
            {(!activeUser.character_class || !activeUser.assessment_completed) && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#FF9600]/50 bg-[#1A2029] px-5 py-3.5">
                <p className="text-sm font-bold text-slate-100">
                  {!activeUser.character_class
                    ? 'Forge your RPG hero class to personalize your Pyrex adventure!'
                    : 'Complete the 3-minute Skill Trial to calibrate your starting level and earn a Wayfarer Scarf!'}
                </p>
                <Link
                  to={!activeUser.character_class ? '/character-select' : '/assessment'}
                  className="btn-3d rounded-xl border-b-4 border-[#CC7700] bg-[#FF9600] px-4 py-2 text-xs font-black uppercase text-[#0B101E] active:border-b-0"
                >
                  {!activeUser.character_class ? 'Choose Character' : 'Take Skill Trial'}
                </Link>
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-12">
              {/* Hero Stats & Level Progress Card */}
              <div
                className="rounded-3xl border-2 bg-[#131F24] p-6 shadow-xl lg:col-span-8"
                style={{ borderColor: `${charInfo?.theme_color ?? '#FF9600'}66` }}
              >
                <div className="flex flex-col items-center gap-5 sm:flex-row">
                  <Link
                    to="/evolution"
                    className="group relative flex h-28 w-28 shrink-0 items-center justify-center rounded-3xl border-2 bg-[#0B101E] transition-transform hover:scale-105"
                    style={{ borderColor: charInfo?.theme_color ?? '#FF9600' }}
                    title="Inspect Character Evolution"
                  >
                    <CharacterArt
                      characterClass={activeUser.character_class}
                      stage={activeUser.evolution_stage}
                      equippedCosmetics={activeUser.equipped_cosmetics}
                      size={104}
                    />
                    <span
                      className="absolute -bottom-2 rounded-lg px-2 py-0.5 font-pixel text-[8px] uppercase text-[#0B101E]"
                      style={{ backgroundColor: charInfo?.theme_color ?? '#FF9600' }}
                    >
                      Lv.{activeUser.character_level}
                    </span>
                  </Link>

                  <div className="min-w-0 flex-1 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                      <h1 className="font-silkscreen text-2xl font-bold text-white">
                        {activeUser.username}
                      </h1>
                      <span
                        className="rounded-lg px-2.5 py-0.5 text-[11px] font-black uppercase text-[#0B101E]"
                        style={{ backgroundColor: charInfo?.theme_color ?? '#FF9600' }}
                      >
                        {charInfo?.name ?? 'Wanderer'} • Stage {activeUser.evolution_stage}
                      </span>
                      {dashboard?.rank_all_time && (
                        <Link
                          to="/leaderboard"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0B101E] px-2.5 py-0.5 text-xs font-extrabold text-[#1CB0F6] hover:border-[#1CB0F6]"
                        >
                          <Trophy className="h-3 w-3 text-[#FF9600]" />
                          Rank #{dashboard.rank_all_time}
                        </Link>
                      )}
                    </div>

                    {/* Next Level XP Bar */}
                    <div className="mt-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold">
                        <span className="inline-flex items-center gap-1 text-[#FF9600]">
                          <RetroCoinAnimation size={18} />
                          {activeUser.xp} XP
                        </span>
                        <span className="text-slate-400">
                          Next Level: {activeUser.next_level_xp} XP ({activeUser.level_progress_pct}
                          %)
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-[#0B101E]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(5, activeUser.level_progress_pct)}%`,
                            backgroundColor: charInfo?.theme_color ?? '#58CC02',
                          }}
                        />
                      </div>
                    </div>

                    {/* KPI Strip */}
                    <div className="mt-4 grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-[#263640] bg-[#0B101E] px-3 py-2">
                        <p className="text-[10px] font-bold uppercase text-slate-400">Lessons</p>
                        <p className="font-silkscreen text-sm font-bold text-white">
                          {dashboard?.completed_lessons_count ?? activeUser.completed_lesson_ids.length}
                          /{dashboard?.total_lessons ?? 16}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#263640] bg-[#0B101E] px-3 py-2">
                        <p className="text-[10px] font-bold uppercase text-slate-400">Streak</p>
                        <p className="font-silkscreen flex items-center justify-center gap-1 text-sm font-bold text-[#FF9600] sm:justify-start">
                          <Flame className="h-3.5 w-3.5 fill-[#FF9600]" />
                          {activeUser.streak}d
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#263640] bg-[#0B101E] px-3 py-2">
                        <p className="text-[10px] font-bold uppercase text-slate-400">Progress</p>
                        <p className="font-silkscreen text-sm font-bold text-[#58CC02]">
                          {dashboard?.overall_progress_pct ?? 0}%
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Strip */}
                <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#263640] pt-4">
                  {dashboard?.next_lesson && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/lesson/${dashboard.next_lesson!.module_id}/${dashboard.next_lesson!.id}`
                        )
                      }
                      className="btn-3d inline-flex items-center gap-2 rounded-xl border-b-4 border-[#46A302] bg-[#58CC02] px-4 py-2 text-xs font-black uppercase text-[#0B101E] active:border-b-0"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Continue: {dashboard.next_lesson.title}
                    </button>
                  )}
                  <Link
                    to="/evolution"
                    className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-4 py-2 text-xs font-extrabold uppercase text-[#1CB0F6] active:border-b-2"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Evolution &amp; Locker
                  </Link>
                  <Link
                    to="/assessment"
                    className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-4 py-2 text-xs font-extrabold uppercase text-slate-200 active:border-b-2"
                  >
                    <Compass className="h-3.5 w-3.5 text-[#FF9600]" />
                    Skill Trial
                  </Link>
                </div>
              </div>

              {/* Spiritual Mascot Restoration Card */}
              <div className="flex flex-col justify-between rounded-3xl border-2 border-[#263640] bg-[#131F24] p-5 shadow-xl lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-pixel text-[9px] uppercase tracking-wider text-[#FF9600]">
                      Mascot Spirit Power
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#1CB0F6]/15 px-2 py-0.5 text-[11px] font-black text-[#1CB0F6]">
                      <Zap className="h-3 w-3" />
                      {mascotInfo?.power_pct ?? 25}%
                    </span>
                  </div>
                  <MascotGuideCard
                    stage={activeUser.mascot_stage}
                    title={`Stage ${activeUser.mascot_stage}: ${mascotInfo?.name ?? 'Dimmed Spirit'}`}
                    className="mt-3 border-0 bg-[#0B101E] p-3"
                  >
                    <p className="text-xs text-slate-300">
                      {mascotInfo?.greeting ??
                        'Complete Python quests to restore my lost spiritual energy!'}
                    </p>
                  </MascotGuideCard>
                </div>

                <div className="mt-4">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B101E]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FF9600] to-[#38BDF8]"
                      style={{ width: `${mascotInfo?.power_pct ?? 25}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-400">
                      <Award className="mr-1 inline h-3.5 w-3.5 text-[#FF9600]" />
                      {activeUser.achievements.length} Achievements
                    </span>
                    <Link to="/evolution" className="text-[#1CB0F6] hover:underline">
                      View Lore →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Guest Top Banner */
          <div className="mb-10 flex flex-col items-start justify-between gap-6 rounded-3xl border-2 border-[#263640] bg-[#131F24] p-6 shadow-xl sm:flex-row sm:items-center">
            <div>
              <span className="font-pixel text-[10px] uppercase tracking-widest text-[#FF9600]">
                Trial Begins Now!! • Python Quest Map
              </span>
              <h1 className="font-silkscreen mt-2 text-2xl font-bold text-white sm:text-3xl">
                Your Python Learning Adventure
              </h1>
              <p className="mt-1.5 text-sm font-semibold text-slate-300">
                Level 1 is open to try right now! Create a free account to pick your RPG class,
                take the Skill Trial, evolve your hero, and unlock Levels 2–4.
              </p>
            </div>

            <Link
              to="/login?mode=signup"
              className="btn-3d shrink-0 rounded-2xl border-b-4 border-[#CC7700] bg-[#FF9600] px-5 py-3 font-silkscreen text-xs font-bold uppercase text-[#0B101E] active:border-b-0"
            >
              Create Hero Profile
            </Link>
          </div>
        )}

        {lockedNotice && (
          <div
            role="status"
            className="mb-6 flex items-center justify-between gap-4 rounded-2xl border-2 border-[#FF9600]/50 bg-[#1F1A14] px-5 py-3.5 text-sm font-bold text-amber-200"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-[#FF9600]" />
              <span>{lockedNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setLockedNotice(null)}
              className="text-xs font-black uppercase text-slate-400 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Active Study Material PDF & Dynamic Curriculum Bar */}
        {curriculumSource && (
          <div className="mb-8 rounded-3xl border-2 border-[#263640] bg-[#131F24] p-5 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#1CB0F6]/40 bg-[#1CB0F6]/15 text-[#1CB0F6]">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-pixel text-[9px] uppercase tracking-wider text-[#1CB0F6]">
                      Dynamic Curriculum Source
                    </span>
                    <span className="rounded-md bg-[#0B101E] px-2 py-0.5 text-[10px] font-extrabold uppercase text-slate-300">
                      {curriculumSource.chapters.length} Chapters
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        curriculumSource.gemini_enabled
                          ? 'bg-[#58CC02]/20 text-[#89E219]'
                          : 'bg-purple-500/20 text-purple-200'
                      }`}
                    >
                      {curriculumSource.gemini_enabled
                        ? 'Gemini AI Active'
                        : 'Dynamic Syllabus Engine'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-white">
                    {curriculumSource.source_filename}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Questions are generated dynamically from your syllabus PDFs—no hardcoded quiz bank.
                    Upload additional module PDFs anytime or drop them in{' '}
                    <code className="font-code text-slate-300">backend/content/modules/</code>.
                  </p>
                </div>
              </div>

              {isAuthenticated && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => void handleUploadPdfFile(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    disabled={uploadingPdf}
                    onClick={() => pdfInputRef.current?.click()}
                    className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-4 py-2 text-xs font-black uppercase text-[#0B101E] disabled:opacity-60 active:border-b-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingPdf ? 'Parsing PDF...' : 'Upload Study PDF'}
                  </button>
                  {curriculumSource.pdf_exists_on_disk && (
                    <button
                      type="button"
                      disabled={uploadingPdf}
                      onClick={() => void handleReloadDiskPdf()}
                      className="btn-3d inline-flex items-center gap-1.5 rounded-xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-3.5 py-2 text-xs font-extrabold uppercase text-slate-200 disabled:opacity-60 active:border-b-2"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reload PDF
                    </button>
                  )}
                </div>
              )}
            </div>

            {pdfNotice && (
              <p
                role="status"
                className="mt-3 rounded-xl border border-[#1CB0F6]/40 bg-[#0B101E] px-3.5 py-2 text-xs font-bold text-[#1CB0F6]"
              >
                {pdfNotice}
              </p>
            )}
          </div>
        )}

        {/* Interactive Winding Course Progression Map */}
        {loading ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-3xl border-2 border-[#1E293B] bg-[#131F24]/70">
            <PixelHourglassLoader size={56} label="Loading Your Quest Map..." />
          </div>
        ) : error ? (
          <div className="rounded-3xl border-2 border-rose-500/40 bg-[#131F24] p-8 text-center">
            <OwlMascot size={78} mood="thinking" className="mx-auto mb-4" />
            <h2 className="font-silkscreen text-lg font-bold text-white">
              Backend Connection Needed
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">{error}</p>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="btn-3d mt-5 rounded-2xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-6 py-2.5 text-sm font-black uppercase tracking-wider text-[#0B101E] active:border-b-0"
            >
              Retry Connection
            </button>
          </div>
        ) : (
          <div className="space-y-14">
            {modules.map((mod) => {
              const locked = mod.is_locked;
              const completedInMod = mod.lessons.filter((l) => l.is_completed).length;

              return (
                <section key={mod.id} className="relative">
                  {/* Level Banner Header */}
                  <div
                    className={`rounded-3xl border-2 p-5 shadow-lg sm:p-6 ${
                      locked
                        ? 'border-[#263640] bg-[#131F24]/70 opacity-85'
                        : 'border-b-4 bg-[#131F24]'
                    }`}
                    style={!locked ? { borderColor: mod.theme_color } : undefined}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className="rounded-lg px-2.5 py-0.5 font-pixel text-[10px] font-bold uppercase text-[#0B101E]"
                            style={{ backgroundColor: locked ? '#475569' : mod.theme_color }}
                          >
                            {mod.difficulty}
                          </span>
                          <span className="inline-flex items-center gap-1 font-silkscreen text-xs font-bold text-[#FF9600]">
                            <RetroCoinAnimation size={18} />+{mod.xp_reward} XP
                          </span>
                          {!locked && (
                            <span className="text-xs font-extrabold text-[#58CC02]">
                              {completedInMod}/{mod.lessons.length} Cleared
                            </span>
                          )}
                        </div>
                        <h2 className="font-silkscreen mt-2 text-xl font-bold text-white sm:text-2xl">
                          {mod.title}
                        </h2>
                        <p className="mt-1 text-sm font-semibold text-slate-300">{mod.subtitle}</p>
                        {locked && mod.unlock_requirement && (
                          <p className="mt-1.5 text-xs font-bold text-amber-300/90">
                            Requirement: {mod.unlock_requirement}
                          </p>
                        )}
                      </div>

                      {locked ? (
                        <button
                          type="button"
                          onClick={() => handleLockedClick(mod)}
                          className="btn-3d inline-flex items-center gap-2 rounded-2xl border-2 border-[#37464F] border-b-4 bg-[#202F36] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[#FF9600] hover:border-[#FF9600] active:border-b-2"
                        >
                          <Lock className="h-4 w-4" />
                          {isAuthenticated ? 'Locked' : 'Unlock Level'}
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void handleOpenStudyGuide(mod)}
                            className="btn-3d inline-flex items-center gap-1.5 rounded-2xl border-2 border-[#58CC02]/60 border-b-4 bg-[#202F36] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#89E219] hover:border-[#58CC02] active:border-b-2"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Explore Theory
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuizModalModule(mod)}
                            className="btn-3d inline-flex items-center gap-1.5 rounded-2xl border-b-4 border-[#1899D6] bg-[#1CB0F6] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#0B101E] hover:brightness-105 active:border-b-0"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Dynamic Chapter Quiz
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Winding Progression Nodes: Step 0 Explore Theory -> Lessons -> Star Milestone */}
                  <div className="relative mt-8 flex flex-col items-center gap-7">
                    {!locked && (
                      <div className="relative flex flex-col items-center">
                        <div
                          aria-hidden="true"
                          className="absolute top-20 h-10 w-1.5 rounded-full bg-[#263640]"
                        />
                        {!exploredModuleIds.includes(mod.id) && completedInMod === 0 ? (
                          <span className="mb-2 animate-bounce rounded-xl border-2 border-[#58CC02] bg-[#131F24] px-3 py-1 font-pixel text-[9px] uppercase text-[#89E219] shadow-md">
                            Step 1 • Learn Theory
                          </span>
                        ) : (
                          <span className="mb-2 rounded-xl border border-[#58CC02]/40 bg-[#58CC02]/15 px-2.5 py-0.5 font-pixel text-[8px] uppercase text-[#89E219]">
                            ✓ Theory Ready
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleOpenStudyGuide(mod)}
                          aria-label={`Explore theory for ${mod.title}`}
                          className={`btn-3d group relative flex h-20 w-20 items-center justify-center rounded-full border-b-[6px] shadow-xl transition-transform hover:scale-105 active:border-b-0 ${
                            exploredModuleIds.includes(mod.id)
                              ? 'border-[#1899D6] bg-[#1CB0F6] text-[#0B101E]'
                              : 'border-[#46A302] bg-[#58CC02] text-[#0B101E] ring-4 ring-[#58CC02]/25'
                          }`}
                        >
                          <BookOpen className="h-8 w-8 stroke-[2.5]" />
                        </button>
                        <div className="mt-2.5 text-center">
                          <p className="text-sm font-extrabold text-white">
                            Explore Theory &amp; Live Examples
                          </p>
                          <p className="text-xs font-bold text-[#89E219]">
                            Learn from PDF before quizzing
                          </p>
                        </div>
                      </div>
                    )}

                    {mod.lessons.map((lesson, idx) => {
                      const offsetClass = WINDING_OFFSETS[idx % WINDING_OFFSETS.length];
                      const isDone = lesson.is_completed;
                      const isFirstUnlocked =
                        !locked && idx === 0 && !isDone && exploredModuleIds.includes(mod.id);
                      const isMilestone = lesson.is_milestone;

                      return (
                        <div
                          key={lesson.id}
                          className={`relative flex flex-col items-center ${offsetClass}`}
                        >
                          {idx < mod.lessons.length - 1 && (
                            <div
                              aria-hidden="true"
                              className="absolute top-20 h-10 w-1.5 rounded-full bg-[#263640]"
                            />
                          )}

                          {isFirstUnlocked && (
                            <span className="mb-2 animate-bounce rounded-xl border-2 border-[#FF9600] bg-[#131F24] px-3 py-1 font-pixel text-[9px] uppercase text-[#FF9600] shadow-md">
                              Start
                            </span>
                          )}

                          {isMilestone && !locked && (
                            <span className="mb-2 rounded-xl border border-amber-400/60 bg-amber-500/15 px-2.5 py-0.5 font-pixel text-[8px] uppercase text-amber-300">
                              ★ Final Step • Next Realm
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (locked) {
                                handleLockedClick(mod);
                              } else {
                                navigate(`/lesson/${mod.id}/${lesson.id}`);
                              }
                            }}
                            aria-label={
                              locked
                                ? `${lesson.title} (Locked)`
                                : `Open lesson ${lesson.title}`
                            }
                            className={`btn-3d group relative flex items-center justify-center rounded-full border-b-[6px] shadow-xl transition-transform hover:scale-105 active:border-b-0 ${
                              isMilestone ? 'h-24 w-24' : 'h-20 w-20'
                            } ${
                              locked
                                ? 'border-[#1E293B] bg-[#202F36] text-slate-500'
                                : isDone
                                  ? 'border-[#46A302] bg-[#58CC02] text-[#0B101E]'
                                  : isMilestone
                                    ? 'border-[#B45309] bg-gradient-to-br from-[#FACC15] to-[#FF9600] text-[#0B101E] ring-4 ring-[#FACC15]/25'
                                    : 'border-[#CC7700] bg-[#FF9600] text-[#0B101E]'
                            }`}
                          >
                            {locked ? (
                              <Lock className="h-7 w-7" />
                            ) : isDone ? (
                              <Check className="h-8 w-8 stroke-[3]" />
                            ) : isMilestone ? (
                              <Star className="h-10 w-10 fill-current" />
                            ) : lesson.lesson_type === 'quiz' ? (
                              <HelpCircle className="h-8 w-8 stroke-[2.5]" />
                            ) : idx === 0 ? (
                              <Play className="h-8 w-8 fill-current" />
                            ) : (
                              <Code2 className="h-8 w-8 stroke-[2.5]" />
                            )}
                          </button>

                          <div className="mt-2.5 text-center">
                            <p
                              className={`text-sm font-extrabold ${
                                locked ? 'text-slate-500' : 'text-white'
                              }`}
                            >
                              {lesson.title}
                            </p>
                            <p className="text-xs font-bold text-slate-400">
                              {locked ? 'Locked' : `+${lesson.xp_reward} XP`}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Native <dialog> Auth Gate Modal for Guests */}
      <AuthGateModal
        open={gateOpen}
        moduleTitle={gateModalModule}
        onClose={() => setGateOpen(false)}
      />

      {/* Multi-Question Dynamic Chapter Quiz Modal */}
      <DynamicChapterQuizModal
        open={quizModalModule !== null}
        module={quizModalModule}
        onClose={() => setQuizModalModule(null)}
        onTheoryExplored={handleMarkExplored}
      />

      {/* Native <dialog> Module Study Material Reader */}
      <dialog
        ref={studyDialogRef}
        className="m-auto max-h-[92vh] w-[min(96vw,900px)] overflow-y-auto rounded-3xl border-2 border-[#334155] bg-[#0B101E] p-0 text-slate-100 shadow-2xl"
      >
        <div className="relative p-5 sm:p-7">
          <button
            type="button"
            onClick={() => studyDialogRef.current?.close()}
            aria-label="Close study guide"
            className="absolute top-5 right-5 z-10 rounded-xl border border-slate-700 bg-[#131F24] p-2 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>

          {loadingStudy || !studyModalData ? (
            <div className="flex min-h-[260px] items-center justify-center">
              <PixelHourglassLoader size={52} label="Loading Module Study Material..." />
            </div>
          ) : (
            <StudyMaterialReader
              material={studyModalData}
              primaryActionLabel={
                studyModalModule?.lessons[0] ? 'Start Lesson 1' : 'Take Chapter Quiz'
              }
              onPrimaryAction={() => {
                const target = studyModalModule;
                if (target) handleMarkExplored(target.id);
                studyDialogRef.current?.close();
                if (target?.lessons[0]) {
                  navigate(`/lesson/${target.id}/${target.lessons[0].id}`);
                } else if (target) {
                  setQuizModalModule(target);
                }
              }}
              secondaryActionLabel="Take 5-Question Quiz"
              onSecondaryAction={() => {
                const target = studyModalModule;
                if (target) handleMarkExplored(target.id);
                studyDialogRef.current?.close();
                if (target) setQuizModalModule(target);
              }}
              onExplored={handleMarkExplored}
            />
          )}
        </div>
      </dialog>
    </div>
  );
}
