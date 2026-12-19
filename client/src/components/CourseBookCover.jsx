import { BookOpen, ShieldCheck } from 'lucide-react';

const BOARD_PALETTES = {
  ICSE: { bg: 'from-[#16243E] via-[#1D3154] to-[#0F192B]', badge: 'bg-gold text-white', accent: 'border-gold-light/40' },
  ISC: { bg: 'from-[#6D2634] via-[#531B26] to-[#340F17]', badge: 'bg-gold-light text-navy', accent: 'border-gold-light/45' },
  CBSE: { bg: 'from-[#174D3C] via-[#123E30] to-[#0B281F]', badge: 'bg-gold-light text-navy', accent: 'border-emerald-200/30' },
  'West Bengal Board': { bg: 'from-[#6F5017] via-[#583F11] to-[#3B2A0A]', badge: 'bg-white text-navy', accent: 'border-gold-light/45' },
  'Specialised Grammar': { bg: 'from-[#2A3347] via-[#1C2332] to-[#111622]', badge: 'bg-gold text-white', accent: 'border-gold-light/40' },
  'Exercise-Based Learning': { bg: 'from-[#1D3B4C] via-[#152D3B] to-[#0D1E28]', badge: 'bg-gold-light text-navy', accent: 'border-sky-200/30' },
  'Competitive Edge': { bg: 'from-[#0D1628] via-[#1E2B4A] to-[#4B232D]', badge: 'bg-gold-bright text-navy-deep', accent: 'border-gold-light/50' },
};

export default function CourseBookCover({ course, compact = false }) {
  const style = BOARD_PALETTES[course?.board] || BOARD_PALETTES.ICSE;
  const previewCount = Math.min(course?.previewPages || 3, course?.totalPages || 3);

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
