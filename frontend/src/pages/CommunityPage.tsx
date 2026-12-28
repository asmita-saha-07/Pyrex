import { ArrowRight, BookOpen, Heart, MessageSquarePlus, Send, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CharacterArt } from '../components/CharacterArt';
import { PixelHourglassLoader } from '../components/LottieWidgets';
import { MascotGuideCard } from '../components/MascotStages';
import { FloatingCloudPair } from '../components/PixelCloudDecor';
import { useAuth } from '../context/useAuth';
import { useTheme } from '../context/useTheme';
import { resolveReadableAccent } from '../utils/themeColors';
import {
  createCommunityPost,
  fetchCommunityPosts,
  toggleLikeCommunityPost,
} from '../services/api';
import type { CommunityPost } from '../types/pyrex';

const TAGS = ['All', 'Tips', 'Strategy', 'Showcase', 'Question'] as const;

const DEVLOG_NOTES = [
  {
    tag: 'Beginner Guide',
    date: 'Dec 2026',
    title: 'Why print() Is Every Python Wizard’s First Spell',
    excerpt:
      'Before loops or classes, seeing your words appear in the console builds instant feedback loops. Here is how to debug with print() like a pro.',
    color: '#FF9600',
  },
  {
    tag: 'Game Design',
    date: 'Dec 2026',
    title: 'Restoring Pip: How Spiritual Evolution Guides Your Code',
    excerpt:
      'Every milestone star you clear restores another fragment of Pip’s Interpreter aura—turning syntax mastery into a living RPG narrative.',
    color: '#1CB0F6',
  },
  {
    tag: 'Python Tips',
    date: 'Dec 2026',
    title: '5 Common Indentation & Recursion Pitfalls to Dodge',
    excerpt:
      'Mixing tabs and spaces or forgetting a recursion base case? Keep 4 spaces consistent and always write your base case on line 1.',
    color: '#58CC02',
  },
];

export function CommunityPage() {
  const { isAuthenticated, user } = useAuth();
  const { isLight } = useTheme();
  const [activeTab, setActiveTab] = useState<'guild' | 'devlog'>('guild');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [postTag, setPostTag] = useState<'Tips' | 'Strategy' | 'Showcase' | 'Question'>('Tips');
  const [submitting, setSubmitting] = useState(false);

  const requestKey = `${selectedTag}-${user?.id ?? 'guest'}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    fetchCommunityPosts(selectedTag)
      .then((list) => {
        if (!active) return;
        setPosts(list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load community posts.');
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [selectedTag, requestKey]);

  const handleCreatePost = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await createCommunityPost({
        title: title.trim(),
        body: body.trim(),
        tag: postTag,
      });
      if (selectedTag === 'All' || selectedTag === created.tag) {
        setPosts((prev) => [created, ...prev]);
      } else {
        setSelectedTag(created.tag);
      }
      setTitle('');
      setBody('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (postId: number) => {
    if (!isAuthenticated) return;
    try {
      const updated = await toggleLikeCommunityPost(postId);
      setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    } catch {
      // Ignore transient like error
    }
  };

  return (
    <div className="bg-pixel-grid min-h-screen bg-[#0B101E] pb-20 pt-8 text-slate-100">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="relative mb-8 flex flex-col justify-between gap-5 overflow-hidden rounded-3xl border-2 border-[#263640] bg-[#131F24] p-6 shadow-xl sm:flex-row sm:items-center">
          <FloatingCloudPair className="h-24 opacity-50" />
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 font-pixel text-[10px] uppercase tracking-widest text-[#1CB0F6]">
              <Users className="h-3.5 w-3.5" />
              Pyrex Guild Hall
            </span>
            <h1 className="font-silkscreen mt-2 text-3xl font-bold text-white">Community</h1>
            <p className="mt-1 text-sm font-semibold text-slate-300">
              Share Python strategies, celebrate arena gear unlocks, and read Pyrex field notes.
            </p>
          </div>

          <div className="flex rounded-2xl border-2 border-[#263640] bg-[#0B101E] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('guild')}
              className={`rounded-xl px-4 py-2 font-silkscreen text-xs font-bold uppercase ${
                activeTab === 'guild'
                  ? 'bg-[#1CB0F6] text-[#0B101E]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Guild Board
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('devlog')}
              className={`rounded-xl px-4 py-2 font-silkscreen text-xs font-bold uppercase ${
                activeTab === 'devlog'
                  ? 'bg-[#FF9600] text-[#0B101E]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Field Notes
            </button>
          </div>
        </div>

        {activeTab === 'devlog' ? (
          <div className="grid gap-6 md:grid-cols-3">
            {DEVLOG_NOTES.map((post) => (
              <article
                key={post.title}
                className="flex flex-col justify-between rounded-3xl border-2 border-[#263640] border-b-4 bg-[#131F24] p-6"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span style={{ color: resolveReadableAccent(post.color, isLight) }}>
                      {post.tag}
                    </span>
                    <span className="text-slate-500">{post.date}</span>
                  </div>
                  <h2 className="font-silkscreen mt-3 text-lg font-bold text-white">{post.title}</h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{post.excerpt}</p>
                </div>
                <Link
                  to="/dashboard"
                  className="mt-6 inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#1CB0F6] hover:underline"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Practice in Quest Map
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Composer + Mascot */}
            <div className="space-y-5 lg:col-span-5">
              {isAuthenticated ? (
                <form
                  onSubmit={handleCreatePost}
                  className="rounded-3xl border-2 border-[#263640] bg-[#131F24] p-5 shadow-xl"
                >
                  <h2 className="font-silkscreen flex items-center gap-2 text-sm font-bold uppercase text-white">
                    <MessageSquarePlus className="h-4 w-4 text-[#58CC02]" />
                    Post to Guild Hall
                  </h2>

                  <div className="mt-4 space-y-3">
                    <div>
                      <label htmlFor="community-tag" className="sr-only">
                        Post Tag
                      </label>
                      <select
                        id="community-tag"
                        value={postTag}
                        onChange={(e) =>
                          setPostTag(
                            e.target.value as 'Tips' | 'Strategy' | 'Showcase' | 'Question'
                          )
                        }
                        className="w-full rounded-xl border-2 border-[#37464F] bg-[#0B101E] px-3 py-2 text-xs font-bold text-slate-100 focus:border-[#1CB0F6] focus:outline-none"
                      >
                        <option value="Tips">Tips</option>
                        <option value="Strategy">Strategy</option>
                        <option value="Showcase">Showcase</option>
                        <option value="Question">Question</option>
                      </select>
                    </div>

                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={120}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Headline (e.g., My Level 2 Pattern trick)"
                      className="w-full rounded-xl border-2 border-[#37464F] bg-[#0B101E] px-3.5 py-2.5 text-sm font-bold text-white placeholder:text-slate-500 focus:border-[#1CB0F6] focus:outline-none"
                    />

                    <textarea
                      required
                      minLength={6}
                      maxLength={1200}
                      rows={4}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Share your Python discovery, question, or arena victory..."
                      className="w-full resize-y rounded-xl border-2 border-[#37464F] bg-[#0B101E] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#1CB0F6] focus:outline-none"
                    />

                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-3d inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#46A302] bg-[#58CC02] px-4 py-2.5 text-xs font-black uppercase text-[#0B101E] disabled:opacity-60 active:border-b-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {submitting ? 'Publishing...' : 'Publish Post'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-3xl border-2 border-[#263640] bg-[#131F24] p-6 text-center">
                  <p className="font-silkscreen text-sm font-bold text-white">
                    Join the Pyrex Guild
                  </p>
                  <p className="mt-2 text-xs text-slate-300">
                    Sign in to publish tips, ask Python questions, and upvote fellow adventurers!
                  </p>
                  <Link
                    to="/login?mode=signup"
                    className="btn-3d mt-4 inline-block rounded-xl border-b-4 border-[#CC7700] bg-[#FF9600] px-5 py-2.5 text-xs font-black uppercase text-[#0B101E]"
                  >
                    Create Free Account
                  </Link>
                </div>
              )}

              <MascotGuideCard stage={user?.mascot_stage ?? 1} title="Pip — Guild Keeper">
                Teaching others is one of the fastest ways to master Python—share your first post to
                unlock the <strong>Guild Chronicler</strong> achievement!
              </MascotGuideCard>
            </div>

            {/* Right Feed */}
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap gap-2">
                {TAGS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedTag(t)}
                    className={`rounded-xl border-2 px-3.5 py-1.5 text-xs font-extrabold uppercase transition-colors ${
                      selectedTag === t
                        ? 'border-[#1CB0F6] bg-[#1CB0F6]/20 text-[#1CB0F6]'
                        : 'border-[#263640] bg-[#131F24] text-slate-400 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {error && (
                <div className="rounded-2xl border-2 border-rose-500/40 bg-[#2C1418] p-4 text-sm text-rose-200">
                  {error}
                </div>
              )}

              {loading ? (
                <div className="flex min-h-[220px] items-center justify-center rounded-3xl border-2 border-[#1E293B] bg-[#131F24]/70">
                  <PixelHourglassLoader size={46} label="Loading Guild Posts..." />
                </div>
              ) : posts.length === 0 ? (
                <div className="rounded-3xl border-2 border-[#263640] bg-[#131F24] p-8 text-center text-sm text-slate-400">
                  No posts under this tag yet—start the conversation!
                </div>
              ) : (
                posts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-3xl border-2 border-[#263640] bg-[#131F24] p-5 shadow-lg"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CharacterArt characterClass={post.character_class} stage={2} size={42} />
                        <div>
                          <p className="font-silkscreen text-xs font-bold text-white">
                            {post.username}
                          </p>
                          <span className="rounded-md bg-[#0B101E] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#1CB0F6]">
                            {post.tag}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!isAuthenticated}
                        onClick={() => void handleToggleLike(post.id)}
                        title={isAuthenticated ? 'Upvote post' : 'Sign in to upvote'}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-colors disabled:opacity-60 ${
                          post.liked_by_me
                            ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                            : 'border-[#263640] bg-[#0B101E] text-slate-300 hover:border-rose-400'
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${post.liked_by_me ? 'fill-rose-400 text-rose-400' : ''}`}
                        />
                        {post.likes}
                      </button>
                    </div>

                    <h3 className="font-silkscreen mt-3 text-base font-bold text-white">
                      {post.title}
                    </h3>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                      {post.body}
                    </p>
                  </article>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
