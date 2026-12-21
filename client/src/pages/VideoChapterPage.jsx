import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Film,
  Lock,
  MessageCircle,
  Play,
  ShieldCheck,
  Sparkles,
  Unlock,
} from 'lucide-react';
import Seo from '../components/Seo.jsx';
import VideoPlayerModal from '../components/VideoPlayerModal.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { buildWhatsAppUrl } from '../config/site.js';

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (!s) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (h > 0) return `${h}h ${pad(m)}m`;
  return `${m}:${pad(r)}`;
}

export default function VideoChapterPage() {
  const { chapterId } = useParams();
  const { user } = useAuth();

  const [chapter, setChapter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [videoModal, setVideoModal] = useState(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setLoading(true);
    setError('');
    apiRequest(`/videos/chapters/${chapterId}`)
      .then((d) => setChapter(d.chapter))
      .catch((err) => setError(err.message || 'Could not load this video chapter.'))
      .finally(() => setLoading(false));
  }, [chapterId, user]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 sm:px-8 py-16 space-y-6">
        <div className="h-64 rounded-3xl skeleton" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl skeleton" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !chapter) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <Film className="mx-auto h-12 w-12 text-gold" />
        <h1 className="font-display text-2xl font-bold text-navy">Chapter Not Found</h1>
        <p className="text-sm text-slate-600">{error || 'This video chapter may have been removed.'}</p>
        <Link
          to="/courses#video-courses"
          className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-soft"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Video Courses
        </Link>
      </div>
    );
  }

  const buyUrl = buildWhatsAppUrl(
    `Hello Sir/Ma'am, I want to unlock the Video Chapter "${chapter.title}" (${chapter.feeLabel || 'Paid'})${
      user?.email ? `. My Email ID: ${user.email}` : ''
    }.`
  );
  const firstWatchable = chapter.videos?.find((v) => v.hasAccess) || null;
  const totalSeconds = (chapter.videos || []).reduce((sum, v) => sum + (v.durationSeconds || 0), 0);

  return (
    <>
      <Seo
        title={chapter.title}
        description={chapter.subtitle || chapter.description || `Watch ${chapter.title} lectures on THE CONCEPT.`}
      />

      {/* Chapter Hero Banner */}
      <section className="relative overflow-hidden bg-navy-mesh text-white border-b-4 border-gold">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/15 blur-3xl"
        />
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-14">
          <Link
            to="/courses#video-courses"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-light/90 hover:text-white mb-6"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Courses &amp; Video Lectures</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="rounded-full bg-white/15 border border-white/20 px-3 py-1 text-gold-light uppercase tracking-wider">
                  {chapter.board}
                </span>
                {chapter.level && (
                  <span className="rounded-full bg-white/10 px-3 py-1 text-slate-200">
                    {chapter.level}
                  </span>
                )}
                {chapter.firstVideoFree && chapter.isPaid && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-wa px-3 py-1 text-white">
                    <Sparkles className="h-3 w-3" /> 1st Video Free
                  </span>
                )}
                {chapter.hasAccess ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950/70 border border-emerald-400/40 px-3 py-1 text-emerald-300">
                    <Unlock className="h-3 w-3" /> Unlocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/35 border border-gold-light/40 px-3 py-1 text-gold-light">
                    <Lock className="h-3 w-3" /> {chapter.feeLabel || 'Paid Chapter'}
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-white">
                {chapter.title}
              </h1>
              {chapter.subtitle && (
                <p className="text-base text-gold-light/95 font-medium">{chapter.subtitle}</p>
              )}
              {chapter.description && (
                <p className="text-sm text-slate-200/90 leading-relaxed max-w-2xl">
                  {chapter.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Film className="h-4 w-4 text-gold-light" />
                  {chapter.videoCount} Lecture{chapter.videoCount === 1 ? '' : 's'}
                </span>
                {totalSeconds > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-gold-light" />
                    {formatDuration(totalSeconds)} total
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  Plays strictly on-site
                </span>
              </div>

              <div className="flex flex-wrap gap-3 pt-3">
                {firstWatchable && (
                  <button
                    type="button"
                    onClick={() =>
                      setVideoModal({ id: firstWatchable._id, title: firstWatchable.title })
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-3 text-sm font-semibold text-navy-deep hover:bg-gold-bright shadow-lg transition-colors"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>
                      {chapter.hasAccess ? 'Start Watching' : 'Watch Free Preview (Lecture 1)'}
                    </span>
                  </button>
                )}
                {!chapter.hasAccess && chapter.isPaid && (
                  <a
                    href={buyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-wa px-5 py-3 text-sm font-semibold text-white hover:bg-[#146340] shadow-lg transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Buy Chapter ({chapter.feeLabel || 'WhatsApp'})</span>
                  </a>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="aspect-video rounded-2xl overflow-hidden border-2 border-gold/45 bg-navy-deep shadow-2xl relative">
                {chapter.thumbnailUrl ? (
                  <img
                    src={chapter.thumbnailUrl}
                    alt={chapter.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-navy-mesh">
                    <Film className="h-14 w-14 text-gold-light/70" />
                  </div>
                )}
                {firstWatchable && (
                  <button
                    type="button"
                    onClick={() =>
                      setVideoModal({ id: firstWatchable._id, title: firstWatchable.title })
                    }
                    className="absolute inset-0 bg-black/25 hover:bg-black/35 flex items-center justify-center transition-colors"
                    aria-label="Play first lecture"
                  >
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold text-navy-deep shadow-2xl ring-4 ring-gold-light/40">
                      <Play className="h-7 w-7 ml-1 fill-current" />
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lecture Playlist */}
      <section className="bg-paper py-12 sm:py-16">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
                Chapter Curriculum
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy mt-1">
                All Lectures ({chapter.videos.length})
              </h2>
            </div>
            {!chapter.hasAccess && chapter.isPaid && (
              <p className="text-xs text-slate-600">
                Unlock the whole chapter once to watch all {chapter.videos.length} lectures.
              </p>
            )}
          </div>

          {chapter.videos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center text-sm text-slate-500">
              Lectures will be uploaded to this chapter soon.
            </div>
          ) : (
            <div className="space-y-3.5">
              {chapter.videos.map((v, idx) => (
                <article
                  key={v._id}
                  className={`rounded-2xl border bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 shadow-xs transition-all ${
                    v.hasAccess
                      ? 'border-line hover:border-gold/60 card-lift'
                      : 'border-line/80 bg-white/80'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="relative sm:w-44 aspect-video shrink-0 rounded-xl overflow-hidden bg-navy-deep">
                    {v.thumbnailUrl ? (
                      <img
                        src={v.thumbnailUrl}
                        alt={v.title}
                        className={`w-full h-full object-cover ${!v.hasAccess ? 'opacity-65' : ''}`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Film className="h-7 w-7 text-gold-light/60" />
                      </div>
                    )}
                    <span className="absolute top-2 left-2 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-gold-light">
                      #{idx + 1}
                    </span>
                    {!v.hasAccess && (
                      <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                        <Lock className="h-6 w-6 text-gold-light" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {v.isFreePreview && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          <Sparkles className="h-3 w-3" /> Free Preview
                        </span>
                      )}
                      {formatDuration(v.durationSeconds) && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                          <Clock className="h-3 w-3 text-gold" />
                          {formatDuration(v.durationSeconds)}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-navy leading-snug">
                      {v.title}
                    </h3>
                    {v.subtitle && <p className="text-xs text-slate-600">{v.subtitle}</p>}
                    {v.description && (
                      <p className="text-xs text-slate-500 line-clamp-2">{v.description}</p>
                    )}
                  </div>

                  {/* CTA */}
                  <div className="shrink-0">
                    {v.hasAccess ? (
                      <button
                        type="button"
                        onClick={() => setVideoModal({ id: v._id, title: v.title })}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
                      >
                        <Play className="h-3.5 w-3.5 text-gold-light fill-current" />
                        <span>Watch Lecture</span>
                      </button>
                    ) : (
                      <a
                        href={buyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-gold/50 bg-parchment px-4 py-2.5 text-xs font-semibold text-navy hover:bg-amber-50 transition-colors"
                      >
                        <Lock className="h-3.5 w-3.5 text-gold" />
                        <span>Unlock Chapter</span>
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <VideoPlayerModal
        isOpen={Boolean(videoModal)}
        videoId={videoModal?.id}
        initialTitle={videoModal?.title || ''}
        onClose={() => setVideoModal(null)}
      />
    </>
  );
}
