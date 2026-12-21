import { BookOpen, ShieldCheck } from 'lucide-react';

const BOARD_PALETTES = {
  ICSE: { bg: 'from-[#50090E] via-[#660E14] to-[#2B0406]', badge: 'bg-gold text-white', accent: 'border-gold-light/45' },
  ISC: { bg: 'from-[#2F0407] via-[#4A080C] to-[#1D0203]', badge: 'bg-gold-light text-navy', accent: 'border-gold-light/50' },
  CBSE: { bg: 'from-[#174B3A] via-[#123A2D] to-[#0B241C]', badge: 'bg-gold-light text-navy', accent: 'border-gold-light/35' },
  'West Bengal Board': { bg: 'from-[#7A5518] via-[#5E4111] to-[#3B2809]', badge: 'bg-white text-navy', accent: 'border-gold-light/45' },
  'Specialised Grammar': { bg: 'from-[#3D1419] via-[#2A0D10] to-[#180608]', badge: 'bg-gold text-white', accent: 'border-gold-light/40' },
  'Exercise-Based Learning': { bg: 'from-[#5B2125] via-[#3F1518] to-[#240A0C]', badge: 'bg-gold-light text-navy', accent: 'border-gold-light/35' },
  'Competitive Edge': { bg: 'from-[#240305] via-[#5C0B10] to-[#8F6522]', badge: 'bg-gold-bright text-navy-deep', accent: 'border-gold-light/55' },
};

export default function CourseBookCover({ course, compact = false }) {
  const style = BOARD_PALETTES[course?.board] || BOARD_PALETTES.ICSE;
  const previewCount = Math.min(course?.previewPages || 3, course?.totalPages || 3);

  // Use uploaded Cloudinary thumbnail if provided
  if (course?.thumbnailUrl) {
    return (
      <div
        className={`relative overflow-hidden rounded-xl bg-navy-deep ${
          compact ? 'aspect-[16/10]' : 'aspect-[16/10]'
        } flex flex-col justify-between text-white shadow-md`}
      >
        <img
          src={course.thumbnailUrl}
          alt={course.title || 'Course thumbnail'}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/35"
        />
        <div className="relative z-10 flex items-center justify-between gap-2 p-3">
          <span
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-xs ${style.badge}`}
          >
            {course?.board || 'Study Edition'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 backdrop-blur-xs px-2 py-0.5 text-[10px] font-medium text-gold-light border border-white/15">
            <ShieldCheck className="h-3 w-3" />
            View Only
          </span>
        </div>
        <div className="relative z-10 flex items-center justify-between text-[10px] text-slate-100 px-3 py-2.5">
          <span className="inline-flex items-center gap-1 font-medium">
            <BookOpen className="h-3 w-3 text-gold-light" />
            {course?.totalPages || 0} pages
          </span>
          <span className="font-semibold text-gold-light">
            {course?.hasAccess ? 'Unlocked' : `${previewCount}p Free Preview`}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-gradient-to-br ${style.bg} ${
        compact ? 'p-4 min-h-[155px]' : 'p-5 min-h-[190px]'
      } flex flex-col justify-between text-white book-cover-shadow`}
    >
      {/* Subtle geometric foil frame */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-2.5 rounded border ${style.accent}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold-light/10 blur-xl"
      />
      {/* Left spine groove */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3 w-px bg-black/25"
      />

      <div className="relative z-10 flex items-center justify-between gap-2 pl-2">
        <span
          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${style.badge}`}
        >
          {course?.board || 'Study Edition'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-medium text-gold-light border border-white/15">
          <ShieldCheck className="h-3 w-3" />
          View Only
        </span>
      </div>

      <div className="relative z-10 pl-2 my-2">
        <p className="text-[9px] uppercase tracking-[0.2em] text-gold-light/90 font-semibold">
          THE CONCEPT Edition
        </p>
        <h3
          className={`mt-1 font-display font-bold leading-snug text-white ${
            compact ? 'text-sm line-clamp-2' : 'text-[15px] sm:text-base line-clamp-2'
          }`}
        >
          {course?.title}
        </h3>
      </div>

      <div className="relative z-10 pl-2 flex items-center justify-between text-[10px] text-slate-200/90 border-t border-white/15 pt-2">
        <span className="inline-flex items-center gap-1">
          <BookOpen className="h-3 w-3 text-gold-light" />
          {course?.totalPages || 0} pages
        </span>
        <span className="font-semibold text-gold-light">
          {course?.hasAccess ? 'Unlocked' : `${previewCount}p Free Preview`}
        </span>
      </div>
    </div>
  );
}
