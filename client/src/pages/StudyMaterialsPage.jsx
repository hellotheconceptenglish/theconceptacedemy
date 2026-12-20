import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Eye,
  FileText,
  Layers,
  Link2,
  Lock,
  Search,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import { CardSkeletonGrid } from '../components/Skeletons.jsx';
import { COURSE_BOARDS } from '../config/site.js';
import { apiRequest, formatDate } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function StudyMaterialsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetMaterialId = searchParams.get('material') || '';
  const targetCourseId = searchParams.get('course') || '';
  const cardRefs = useRef(new Map());

  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [boardFilter, setBoardFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'standalone' | 'linked'
  const [pricingFilter, setPricingFilter] = useState('all'); // 'all' | 'free' | 'paid'
  const [searchQuery, setSearchQuery] = useState('');
  const [readerState, setReaderState] = useState(null);

  function loadMaterials() {
    setLoading(true);
    setError('');
    apiRequest('/materials')
      .then((d) => setMaterials(d.materials || []))
      .catch((err) => {
        setMaterials([]);
        setError(err.message || 'Could not load study materials.');
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadMaterials();
  }, [user]);

  // Smoothly scroll to highlighted material when coming from a course card
  useEffect(() => {
    if (loading || !targetMaterialId) return;
    const timer = setTimeout(() => {
      const el = cardRefs.current.get(targetMaterialId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [loading, targetMaterialId, materials]);

  const stats = useMemo(() => {
    const freeCount = materials.filter((m) => m.isFree).length;
    const paidCount = materials.length - freeCount;
    const linkedCount = materials.filter((m) => m.linkedToCourse && m.course).length;
    return { total: materials.length, freeCount, paidCount, linkedCount };
  }, [materials]);

  const boardCounts = useMemo(() => {
    const map = { All: materials.length };
    for (const b of COURSE_BOARDS) map[b] = 0;
    for (const m of materials) {
      if (m.board) map[m.board] = (map[m.board] || 0) + 1;
    }
    return map;
  }, [materials]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((m) => {
      if (targetCourseId && String(m.courseId) !== targetCourseId) return false;
      if (boardFilter !== 'All' && m.board !== boardFilter) return false;
      if (typeFilter === 'standalone' && m.linkedToCourse) return false;
      if (typeFilter === 'linked' && !m.linkedToCourse) return false;
      if (pricingFilter === 'free' && !m.isFree) return false;
      if (pricingFilter === 'paid' && m.isFree) return false;
      if (!q) return true;
      const hay = `${m.title || ''} ${m.description || ''} ${m.board || ''} ${m.level || ''} ${m.course?.title || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [materials, targetCourseId, boardFilter, typeFilter, pricingFilter, searchQuery]);

  const hasFilters =
    boardFilter !== 'All' ||
    typeFilter !== 'all' ||
    pricingFilter !== 'all' ||
    searchQuery.trim() !== '' ||
    Boolean(targetCourseId) ||
    Boolean(targetMaterialId);

  function resetFilters() {
    setBoardFilter('All');
    setTypeFilter('all');
    setPricingFilter('all');
    setSearchQuery('');
    setSearchParams({});
  }

  function openMaterial(m) {
    setReaderState({
      material: m,
      metaUrl: `/api/materials/${m._id}/view-meta`,
    });
  }

  return (
    <>
      <Seo
        title="Study Materials"
        description="Browse standalone and course-linked study materials, grammar notes, and worksheets — free downloads to read online and paid editions via WhatsApp."
      />
      <PageHero
        breadcrumb="Study Materials"
        eyebrow="Notes, Worksheets & Companions"
        title="Free & Paid Study Materials"
        description="Explore standalone practice packs and course-linked study notes. Open free materials instantly inside the reader, or preview paid editions and unlock them via WhatsApp."
        image="/images/books-showcase.jpg"
      >
        <div className="flex flex-wrap gap-3 text-xs">
          <div className="rounded-xl border border-gold-light/30 bg-white/10 px-4 py-2 backdrop-blur-xs">
            <span className="font-display text-lg font-bold text-gold-light mr-1.5">
              {loading ? '—' : stats.total}
            </span>
            <span className="text-slate-200">Total Materials</span>
          </div>
          <div className="rounded-xl border border-emerald-300/30 bg-emerald-950/35 px-4 py-2 backdrop-blur-xs">
            <span className="font-display text-lg font-bold text-emerald-200 mr-1.5">
              {loading ? '—' : stats.freeCount}
            </span>
            <span className="text-emerald-100">Free to Read</span>
          </div>
          <div className="rounded-xl border border-gold-light/30 bg-white/10 px-4 py-2 backdrop-blur-xs">
            <span className="font-display text-lg font-bold text-gold-light mr-1.5">
              {loading ? '—' : stats.paidCount}
            </span>
            <span className="text-slate-200">Paid Editions</span>
          </div>
          <div className="rounded-xl border border-gold-light/30 bg-white/10 px-4 py-2 backdrop-blur-xs">
            <span className="font-display text-lg font-bold text-gold-light mr-1.5">
              {loading ? '—' : stats.linkedCount}
            </span>
            <span className="text-slate-200">Linked to Courses</span>
          </div>
        </div>
      </PageHero>

      <section className="w-full bg-paper bg-academy-grid px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-14 space-y-8">
        {/* Filter Controls */}
        <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search study material title, topic, class, or linked course..."
                className="w-full rounded-lg border border-line bg-paper pl-10 pr-9 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:border-navy focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-parchment hover:text-navy"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <div className="inline-flex rounded-lg border border-line bg-paper p-1 text-xs font-semibold">
                {[
                  { id: 'all', label: 'All Types' },
                  { id: 'standalone', label: 'Standalone' },
                  { id: 'linked', label: 'Course-Linked' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={`rounded-md px-3 py-1.5 transition-colors ${
                      typeFilter === opt.id ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-lg border border-line bg-paper p-1 text-xs font-semibold">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'free', label: 'Free' },
                  { id: 'paid', label: 'Paid' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPricingFilter(opt.id)}
                    className={`rounded-md px-3 py-1.5 transition-colors ${
                      pricingFilter === opt.id ? 'bg-gold text-white' : 'text-slate-600 hover:text-navy'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-line/70">
            {['All', ...COURSE_BOARDS].map((b) => {
              const active = boardFilter === b;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBoardFilter(b)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-navy text-white border-navy'
                      : 'bg-paper text-slate-700 border-line hover:border-navy/40'
                  }`}
                >
                  <span>{b}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      active ? 'bg-gold text-white' : 'bg-white text-slate-500 border border-line'
                    }`}
                  >
                    {boardCounts[b] || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary */}
        {!loading && !error && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <p>
              Showing <strong className="text-navy">{filtered.length}</strong> of{' '}
              <strong className="text-navy">{materials.length}</strong> study materials
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-navy hover:text-gold underline underline-offset-2"
              >
                Reset filters
              </button>
            )}
          </div>
        )}

        {/* Cards Grid */}
        {loading ? (
          <CardSkeletonGrid count={6} />
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white p-10 text-center space-y-3">
            <p className="font-display text-lg font-bold text-navy">Unable to Load Study Materials</p>
            <p className="text-sm text-slate-600">{error}</p>
            <button
              type="button"
              onClick={loadMaterials}
              className="rounded-lg bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft"
            >
              Try Again
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white p-12 text-center space-y-3">
            <Layers className="mx-auto h-10 w-10 text-gold" />
            <h2 className="font-display text-xl font-bold text-navy">
              No study materials found
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {materials.length === 0
                ? 'Study materials uploaded by the academy will appear here.'
                : 'Try adjusting your filters or search term.'}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
              >
                Show All Materials
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filtered.map((m) => {
              const isHighlighted = targetMaterialId === String(m._id);
              const previewCount = Math.min(m.previewPages || 2, m.totalPages || 1);
              return (
                <article
                  key={m._id}
                  ref={(el) => {
                    if (el) cardRefs.current.set(String(m._id), el);
                    else cardRefs.current.delete(String(m._id));
                  }}
                  className={`flex flex-col rounded-2xl bg-white overflow-hidden card-lift transition-all ${
                    isHighlighted
                      ? 'border-2 border-gold ring-4 ring-gold/25 shadow-xl'
                      : 'border border-line'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className={`h-1.5 w-full ${
                      m.isFree
                        ? 'bg-gradient-to-r from-emerald-wa via-emerald-400 to-emerald-wa'
                        : 'bg-gradient-to-r from-navy via-gold to-navy'
                    }`}
                  />

                  <div className="p-5 flex-1 flex flex-col">
                    {/* Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-parchment px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                        <FileText className="h-3 w-3 text-gold" />
                        {m.board}
                      </span>

                      {m.isFree ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          <Sparkles className="h-3 w-3" />
                          Free
                        </span>
                      ) : m.hasAccess ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          <Unlock className="h-3 w-3" />
                          Unlocked
                        </span>
                      ) : (
                        <span className="rounded-lg bg-navy px-2.5 py-0.5 text-xs font-bold text-gold-light">
                          {m.feeLabel || 'Paid'}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 font-display text-lg font-bold text-navy leading-snug">
                      {m.title}
                    </h2>

                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {m.level || 'All Levels'}
                      {m.totalPages ? ` • ${m.totalPages} pages` : ''}
                      {m.createdAt ? ` • ${formatDate(m.createdAt)}` : ''}
                    </p>

                    {/* Linked Course Badge */}
                    {m.linkedToCourse && m.course ? (
                      <Link
                        to="/courses"
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-gold/30 bg-parchment/70 px-2.5 py-1.5 text-[11px] font-semibold text-navy hover:border-gold transition-colors w-fit max-w-full"
                      >
                        <Link2 className="h-3.5 w-3.5 text-gold shrink-0" />
                        <span className="truncate">Included in Course: {m.course.title}</span>
                      </Link>
                    ) : (
                      <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-paper border border-line px-2.5 py-1 text-[11px] font-medium text-slate-600 w-fit">
                        <Layers className="h-3.5 w-3.5 text-gold shrink-0" />
                        Standalone Study Material
                      </span>
                    )}

                    <p className="mt-3 text-xs sm:text-sm text-slate-600 line-clamp-3 flex-1">
                      {m.description ||
                        'Curated English study material prepared by THE CONCEPT Academy.'}
                    </p>

                    {/* Actions */}
                    <div className="mt-5 pt-4 border-t border-line flex flex-wrap gap-2">
                      {m.isFree || m.hasAccess ? (
                        <button
                          type="button"
                          onClick={() => openMaterial(m)}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition-colors ${
                            m.isFree
                              ? 'bg-emerald-wa hover:bg-[#146340]'
                              : 'bg-navy hover:bg-navy-soft'
                          }`}
                        >
                          {m.isFree ? (
                            <BookOpen className="h-3.5 w-3.5" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5 text-gold-light" />
                          )}
                          <span>
                            {m.isFree
                              ? `Read Free PDF (${m.totalPages}p)`
                              : `Read Full Material (${m.totalPages}p)`}
                          </span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openMaterial(m)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-navy px-3.5 py-2.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Preview ({previewCount}p)</span>
                          </button>
                          <WhatsAppButton
                            size="sm"
                            label="Buy on WhatsApp"
                            course={{
                              title: `[Study Material] ${m.title}`,
                              board: m.board,
                              level: m.level,
                              feeLabel: m.feeLabel,
                            }}
                            student={user}
                            className="flex-1 rounded-lg whitespace-nowrap"
                          />
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Cross-link to Courses */}
        <div className="rounded-2xl border border-gold/30 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-parchment text-navy">
              <Lock className="h-5 w-5 text-gold" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-navy">
                Looking for Complete Course Books?
              </p>
              <p className="text-xs sm:text-sm text-slate-600">
                Browse our full English Language &amp; Literature course editions — each course
                automatically lists any included study materials.
              </p>
            </div>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
          >
            <span>Explore Courses</span>
            <ArrowRight className="h-4 w-4 text-gold-light" />
          </Link>
        </div>
      </section>

      <PdfReaderModal
        isOpen={Boolean(readerState)}
        onClose={() => setReaderState(null)}
        title={readerState?.material?.title || ''}
        metaUrl={readerState?.metaUrl}
        course={
          readerState?.material
            ? {
                title: readerState.material.title,
                board: readerState.material.board,
                level: readerState.material.level,
                feeLabel: readerState.material.feeLabel,
                totalPages: readerState.material.totalPages,
              }
            : null
        }
        student={user}
      />
    </>
  );
}
