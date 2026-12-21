import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Film,
  FolderOpen,
  Lock,
  MessageCircle,
  Play,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { buildWhatsAppUrl } from '../config/site.js';

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (!s) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(r)}`;
  return `${m}:${pad(r)}`;
}

export default function VideoCoursesSection({
  chapters = [],
  standaloneVideos = [],
  loading = false,
  user = null,
  onPlayVideo,
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 rounded-2xl border border-line bg-white skeleton" />
        ))}
      </div>
    );
  }

  if (chapters.length === 0 && standaloneVideos.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-slate-500">
        No video lectures have been published yet.
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* VIDEO CHAPTERS — Each opens its own dedicated page (/videos/chapter/:id) */}
      {chapters.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-gold" />
            <h3 className="font-display text-xl font-bold text-navy">
              Video Chapters ({chapters.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {chapters.map((ch) => {
              const buyUrl = buildWhatsAppUrl(
                `Hello Sir/Ma'am, I want to unlock the Video Chapter "${ch.title}" (${ch.feeLabel || 'Paid'})${
                  user?.email ? `. My Email ID: ${user.email}` : ''
                }.`
              );
              const chapterHref = `/videos/chapter/${ch._id}`;

              return (
                <article
                  key={ch._id}
                  className="group rounded-2xl border border-line bg-white overflow-hidden shadow-xs flex flex-col card-lift"
                >
                  <Link
                    to={chapterHref}
                    className="aspect-video bg-navy-mesh relative overflow-hidden block"
                  >
                    {ch.thumbnailUrl ? (
                      <img
                        src={ch.thumbnailUrl}
                        alt={ch.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Film className="h-12 w-12 text-gold-light/70" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-navy">
                        {ch.board}
                      </span>
                      {ch.firstVideoFree && ch.isPaid && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-wa px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                          <Sparkles className="h-3 w-3" /> 1st Video Free
                        </span>
                      )}
                    </div>
                    <span className="absolute bottom-3 right-3 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white">
                      {ch.videoCount} Lecture{ch.videoCount === 1 ? '' : 's'}
                    </span>
                  </Link>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-gold">
                          {ch.isPaid ? ch.feeLabel || 'Paid Chapter' : 'Free Chapter'}
                        </span>
                        {ch.hasAccess ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-wa">
                            <Unlock className="h-3.5 w-3.5" /> Unlocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                            <Lock className="h-3.5 w-3.5 text-gold" /> Locked
                          </span>
                        )}
                      </div>
                      <Link to={chapterHref} className="block">
                        <h4 className="font-display text-lg font-bold text-navy leading-snug group-hover:text-gold transition-colors">
                          {ch.title}
                        </h4>
                      </Link>
                      {ch.subtitle && <p className="text-xs text-slate-600">{ch.subtitle}</p>}
                      {ch.description && (
                        <p className="text-xs text-slate-500 line-clamp-2">{ch.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={chapterHref}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
                      >
                        <Play className="h-3.5 w-3.5 text-gold-light" />
                        <span>Open Chapter ({ch.videoCount})</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      {!ch.hasAccess && ch.isPaid && (
                        <a
                          href={buyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-wa px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#146340]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> Buy Chapter
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* STANDALONE VIDEOS */}
      {standaloneVideos.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Film className="h-5 w-5 text-gold" />
            <h3 className="font-display text-xl font-bold text-navy">
              Standalone Video Lectures ({standaloneVideos.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {standaloneVideos.map((v) => {
              const buyUrl = buildWhatsAppUrl(
                `Hello Sir/Ma'am, I want to unlock the video lecture "${v.title}" (${v.feeLabel || 'Paid'})${
                  user?.email ? `. My Email ID: ${user.email}` : ''
                }.`
              );
              return (
                <article
                  key={v._id}
                  className="rounded-2xl border border-line bg-white overflow-hidden shadow-xs flex flex-col justify-between card-lift"
                >
                  <div>
                    <div className="aspect-video bg-navy-mesh relative overflow-hidden">
                      {v.thumbnailUrl ? (
                        <img
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Film className="h-10 w-10 text-gold-light/70" />
                        </div>
                      )}
                      {v.hasAccess && (
                        <button
                          type="button"
                          onClick={() => onPlayVideo({ id: v._id, title: v.title })}
                          className="absolute inset-0 bg-black/25 hover:bg-black/35 flex items-center justify-center transition-colors"
                          aria-label={`Watch ${v.title}`}
                        >
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gold text-navy-deep shadow-xl">
                            <Play className="h-5 w-5 ml-0.5 fill-current" />
                          </span>
                        </button>
                      )}
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-navy">
                        {v.board}
                      </span>
                      {formatDuration(v.durationSeconds) && (
                        <span className="absolute bottom-2.5 right-2.5 rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white">
                          {formatDuration(v.durationSeconds)}
                        </span>
                      )}
                    </div>
                    <div className="p-4 space-y-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          !v.isPaid
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-gold border border-amber-200'
                        }`}
                      >
                        {!v.isPaid ? 'Free Video' : v.feeLabel || 'Paid Video'}
                      </span>
                      <h4 className="font-display text-base font-bold text-navy leading-snug">
                        {v.title}
                      </h4>
                      {v.subtitle && <p className="text-xs text-slate-500 line-clamp-2">{v.subtitle}</p>}
                    </div>
                  </div>

                  <div className="p-4 pt-0">
                    {v.hasAccess ? (
                      <button
                        type="button"
                        onClick={() => onPlayVideo({ id: v._id, title: v.title })}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft"
                      >
                        <Play className="h-3.5 w-3.5 text-gold-light" /> Watch Lecture
                      </button>
                    ) : (
                      <a
                        href={buyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-wa px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#146340]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Buy Video on WhatsApp
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
