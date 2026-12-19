import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export default function PageHero({
  eyebrow,
  title,
  description,
  breadcrumb,
  image = null,
  children,
}) {
  return (
    <section className="relative overflow-hidden bg-navy-mesh text-white border-b-4 border-gold">
      {image && (
        <>
          <img
            src={image}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-22 mix-blend-luminosity"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-navy-deep via-navy-deep/88 to-navy/70"
          />
        </>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/15 blur-3xl"
      />
      <div className="relative z-10 w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-16 lg:py-20 animate-fade-in">
        {breadcrumb && (
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex items-center gap-1.5 text-xs text-slate-300"
          >
            <Link to="/" className="hover:text-gold-light transition-colors">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-gold-light font-medium">{breadcrumb}</span>
          </nav>
        )}
        {eyebrow && (
          <p className="inline-flex items-center gap-2 rounded-full border border-gold-light/35 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-light mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-bright" />
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.18] text-white max-w-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-200 max-w-2xl">
            {description}
          </p>
        )}
        {children && <div className="mt-7 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
