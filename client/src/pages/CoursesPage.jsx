import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Eye,
  GraduationCap,
  Layers,
  LayoutGrid,
  List,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import Seo from '../components/Seo.jsx';
import CourseBookCover from '../components/CourseBookCover.jsx';
import IncludedMaterialsList from '../components/IncludedMaterialsList.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import { CardSkeletonGrid } from '../components/Skeletons.jsx';
import { BOARD_SHOWCASE, COURSE_BOARDS, SITE } from '../config/site.js';
import { apiRequest, formatDate } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'fee-asc', label: 'Fee: Low to High' },
  { value: 'fee-desc', label: 'Fee: High to Low' },
  { value: 'pages-desc', label: 'Most Pages' },
  { value: 'title-asc', label: 'Title: A–Z' },
];

const VALUE_PILLARS = [
  {
    icon: Eye,
    title: 'Free Opening Preview',
    detail: 'Inspect the first 2–3 pages online in your browser before deciding.',
  },
  {
    icon: ShieldCheck,
    title: 'Clean, Fast PDF Reader',
    detail: 'Reads smoothly right in your browser with crisp pages and zero clutter.',
  },
  {
    icon: MessageCircle,
    title: 'Direct WhatsApp Activation',
    detail: 'Zero online gateways — confirm directly with the teacher offline.',
  },
  {
    icon: GraduationCap,
    title: 'Board & Exam Aligned',
    detail: 'Crafted for ICSE, ISC, CBSE, WB Board & Competitive English.',
  },
];

const UNLOCK_STEPS = [
  {
    step: '01',
    title: 'Preview Free Sample Pages',
    detail:
      'Open any published edition right on this page and read the opening chapter or worksheet sample without even signing in.',
  },
  {
    step: '02',
    title: 'Confirm on WhatsApp',
    detail:
      'Click "Buy Now on WhatsApp" to send the course title, fee, and your Email ID directly to THE CONCEPT Academy.',
  },
  {
    step: '03',
    title: 'Read Full Edition Anytime',
    detail:
      'Once activated by the teacher, sign in to the Student Portal with your Email ID to unlock every page of your course.',
  },
];

const COURSE_FAQS = [
  {
    q: 'Can I preview a course before purchasing?',
    a: 'Yes. Every published course includes free opening pages (typically 2–3 pages) viewable directly inside our browser reader without signing in.',
  },
  {
    q: 'How do I pay for and unlock a full course?',
    a: 'We do not collect online payments on the website. Click "Buy Now on WhatsApp" on any course card to message the teacher directly for offline payment details and manual activation.',
  },
  {
    q: 'Where do my unlocked courses appear after activation?',
    a: 'Once the teacher grants access to your Email ID, sign in via the Student Login portal (/login) and every unlocked book will be ready inside your Student Dashboard.',
  },
  {
    q: 'Do I need to have an account before messaging on WhatsApp?',
    a: 'Not required! The teacher can grant access to your Email ID immediately, and your unlocked courses will automatically appear once you sign up and verify that same email.',
  },
];

function parseFee(feeLabel) {
  const s = String(feeLabel || '').trim().toLowerCase();
  if (!s || s.includes('free')) return 0;
  const num = Number(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(num) ? num : Number.MAX_SAFE_INTEGER;
}

function CourseCard({ course, user, viewMode, onOpenReader }) {
  const previewCount = Math.min(course.previewPages || 3, course.totalPages || 0);
  const isList = viewMode === 'list';

  return (
    <article
      className={`group relative flex overflow-hidden rounded-2xl border border-line bg-white card-lift ${
        isList ? 'flex-col sm:flex-row sm:items-stretch' : 'flex-col'
      }`}
    >
      {/* Subtle gold foil top hairline */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-navy via-gold to-navy sm:hidden"
      />
      {!isList && (
        <div
          aria-hidden="true"
          className="hidden sm:block h-1 w-full bg-gradient-to-r from-navy via-gold to-navy opacity-85 group-hover:opacity-100 transition-opacity"
        />
      )}

      {/* Book cover */}
      <div className={isList ? 'p-5 sm:w-64 lg:w-72 shrink-0 flex flex-col justify-center bg-parchment/45 sm:border-r border-line' : 'p-5 pb-0'}>
        <CourseBookCover course={course} compact={!isList} />
      </div>

      {/* Details */}
      <div className={`flex flex-1 flex-col p-5 ${isList ? 'sm:p-6 justify-between' : 'pt-4'}`}>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-parchment px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                <BookOpen className="h-3 w-3 text-gold" />
                {course.board || 'Study Edition'}
              </span>
              {course.hasAccess ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <Unlock className="h-3 w-3" />
                  Unlocked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-gold">
                  {previewCount}p Free Preview
                </span>
              )}
            </div>

            <span className="rounded-lg bg-navy px-2.5 py-1 text-xs font-bold text-gold-light shadow-sm">
              {course.feeLabel || 'Contact'}
            </span>
          </div>

          <h3 className={`mt-3 font-display font-bold text-navy leading-snug ${isList ? 'text-xl' : 'text-lg'}`}>
            {course.title}
          </h3>

          <p className="mt-1 text-xs font-medium text-slate-500">
            {course.level || 'All Levels'}
            {course.totalPages ? ` • ${course.totalPages} pages` : ''}
            {course.createdAt ? ` • Updated ${formatDate(course.createdAt)}` : ''}
          </p>

          <p
            className={`mt-2.5 text-xs sm:text-sm leading-relaxed text-slate-600 ${
              isList ? 'line-clamp-3' : 'line-clamp-3'
            }`}
          >
            {course.description ||
              'Structured academy edition with curated explanations, solved examples, and exam-oriented practice.'}
          </p>

          <IncludedMaterialsList materials={course.studyMaterials} compact />
        </div>

        <div className="mt-5 pt-4 border-t border-line flex flex-wrap gap-2">
          {course.hasAccess ? (
            <button
              type="button"
              onClick={() => onOpenReader(course)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
            >
              <Unlock className="h-3.5 w-3.5 text-gold-light" />
              <span>Read Full Edition</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenReader(course)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-navy px-3.5 py-2.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Preview ({previewCount}p)</span>
              </button>
              <WhatsAppButton
                size="sm"
                label="Buy Now on WhatsApp"
                course={course}
                student={user}
                className="flex-1 rounded-lg whitespace-nowrap"
              />
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export default function CoursesPage() {
  const { user } = useAuth();
  const catalogueRef = useRef(null);

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedBoard, setSelectedBoard] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [openFaq, setOpenFaq] = useState(0);
  const [readerState, setReaderState] = useState(null);

  function fetchCourses() {
    setLoading(true);
    setLoadError('');
    apiRequest('/courses')
      .then((d) => setCourses(d.courses || []))
      .catch((err) => {
        setCourses([]);
        setLoadError(err.message || 'Could not load published courses right now.');
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchCourses();
  }, [user]);

  const boardCounts = useMemo(() => {
    const counts = { All: courses.length };
    for (const board of COURSE_BOARDS) counts[board] = 0;
    for (const c of courses) {
      if (c.board) counts[c.board] = (counts[c.board] || 0) + 1;
    }
    return counts;
  }, [courses]);

  const filterBoards = useMemo(() => {
    const extras = Object.keys(boardCounts).filter(
      (b) => b !== 'All' && !COURSE_BOARDS.includes(b) && boardCounts[b] > 0
    );
    return ['All', ...COURSE_BOARDS, ...extras];
  }, [boardCounts]);

  const totalPagesAcrossLibrary = useMemo(
    () => courses.reduce((sum, c) => sum + (Number(c.totalPages) || 0), 0),
    [courses]
  );

  const activeBoardsCount = useMemo(
    () => new Set(courses.map((c) => c.board).filter(Boolean)).size,
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = courses.filter((c) => {
      const boardMatch = selectedBoard === 'All' || c.board === selectedBoard;
      if (!boardMatch) return false;
      if (!q) return true;
      const haystack = `${c.title || ''} ${c.description || ''} ${c.board || ''} ${c.level || ''} ${c.feeLabel || ''}`.toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortBy === 'fee-asc') {
      sorted.sort((a, b) => parseFee(a.feeLabel) - parseFee(b.feeLabel));
    } else if (sortBy === 'fee-desc') {
      sorted.sort((a, b) => parseFee(b.feeLabel) - parseFee(a.feeLabel));
    } else if (sortBy === 'pages-desc') {
      sorted.sort((a, b) => (Number(b.totalPages) || 0) - (Number(a.totalPages) || 0));
    } else if (sortBy === 'title-asc') {
      sorted.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    } else {
      sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
    return sorted;
  }, [courses, selectedBoard, searchQuery, sortBy]);

  const featuredCourse = useMemo(() => {
    if (loading || courses.length === 0) return null;
    if (selectedBoard !== 'All' || searchQuery.trim() !== '') return null;
    return courses[0];
  }, [courses, loading, selectedBoard, searchQuery]);

  const heroBooks = useMemo(() => courses.slice(0, 3), [courses]);

  function openReader(course) {
    setReaderState({
      course,
      metaUrl: `/api/courses/${course._id}/view-meta`,
      pageUrlBase: `/api/courses/${course._id}/page`,
    });
  }

  function jumpToBoard(board) {
    setSelectedBoard(board);
    setSearchQuery('');
    catalogueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const hasActiveFilters = selectedBoard !== 'All' || searchQuery.trim() !== '' || sortBy !== 'newest';

  return (
    <>
      <Seo
        title="Courses & Study Editions"
        description="Browse published English Language & Literature courses and digital study editions at THE CONCEPT Academy — with free page previews and direct WhatsApp activation."
      />

      {/* ============ 1. DECORATED EDITORIAL HERO ============ */}
      <section className="relative overflow-hidden bg-navy-mesh text-white border-b-4 border-gold">
        <img
          src="/images/books-showcase.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-18 mix-blend-luminosity"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-navy-deep via-navy-deep/90 to-navy/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-gold/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-burgundy/25 blur-3xl"
        />

        <div className="relative z-10 w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-7 animate-fade-in">
              <nav
                aria-label="Breadcrumb"
                className="mb-4 flex items-center gap-1.5 text-xs text-slate-300"
              >
                <Link to="/" className="hover:text-gold-light transition-colors">
                  Home
                </Link>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-gold-light font-medium">Courses</span>
              </nav>

              <p className="inline-flex items-center gap-2 rounded-full border border-gold-light/40 bg-white/5 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-light">
                <Sparkles className="h-3.5 w-3.5 text-gold-bright" />
                Academy Course Library &bull; {SITE.sessionLabel}
              </p>

              <h1 className="mt-4 font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-bold leading-[1.15] text-white">
                Curated English Courses &amp; Study Editions
              </h1>

              <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-200 max-w-2xl">
                Explore meticulously crafted grammar workbooks, literature companions, and
                competitive exam modules. Preview opening pages free in your browser — and unlock
                full view-only editions directly through the teacher on WhatsApp.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    catalogueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-black/20 hover:bg-gold-bright hover:text-navy-deep transition-colors"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Browse All Courses</span>
                </button>
                <WhatsAppButton
                  size="lg"
                  label="Ask About a Course"
                  message="Hello Sir/Ma'am, I would like guidance on choosing the right course/study edition at THE CONCEPT Academy."
                  className="rounded-lg shadow-lg shadow-black/20"
                />
              </div>
            </div>

            {/* Hero Fanned Book Showcase */}
            <div className="hidden lg:flex lg:col-span-5 justify-center items-center relative min-h-[290px]">
              <div
                aria-hidden="true"
                className="absolute inset-x-10 top-6 bottom-6 rounded-full bg-gold-light/10 blur-2xl"
              />
              {heroBooks.length >= 2 ? (
                <div className="relative w-full max-w-[400px] h-[270px] animate-float-gentle">
                  {heroBooks[2] && (
                    <div className="absolute right-0 top-8 w-52 rotate-[7deg] opacity-90 scale-95 transition-transform hover:rotate-[3deg] hover:z-30">
                      <CourseBookCover course={heroBooks[2]} compact />
                    </div>
                  )}
                  {heroBooks[1] && (
                    <div className="absolute left-0 top-8 w-52 -rotate-[7deg] opacity-95 scale-95 transition-transform hover:-rotate-[3deg] hover:z-30">
                      <CourseBookCover course={heroBooks[1]} compact />
                    </div>
                  )}
                  <div className="absolute left-1/2 -translate-x-1/2 top-0 w-60 z-20 transition-transform hover:-translate-y-1">
                    <CourseBookCover course={heroBooks[0]} />
                  </div>
                </div>
              ) : heroBooks.length === 1 ? (
                <div className="relative w-64 animate-float-gentle">
                  <CourseBookCover course={heroBooks[0]} />
                </div>
              ) : (
                <div className="relative w-full max-w-xs rounded-2xl border border-gold-light/35 bg-white/5 backdrop-blur-sm p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gold/20 text-gold-light border border-gold-light/30">
                    <Layers className="h-6 w-6" />
                  </div>
                  <p className="mt-4 font-display text-lg font-bold text-white">
                    Digital Library
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    New ICSE, ISC, CBSE, WB Board &amp; Competitive study editions published
                    directly by THE CONCEPT Academy.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Live Hero Metrics Strip */}
          <div className="mt-10 pt-6 border-t border-white/15 grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs">
              <p className="font-display text-2xl font-bold text-gold-light">
                {loading ? '—' : courses.length}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 mt-0.5">
                Published Courses
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs">
              <p className="font-display text-2xl font-bold text-gold-light">
                {loading ? '—' : activeBoardsCount || COURSE_BOARDS.length}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 mt-0.5">
                Boards &amp; Tracks
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs">
              <p className="font-display text-2xl font-bold text-gold-light">
                {loading ? '—' : `${totalPagesAcrossLibrary}+`}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 mt-0.5">
                Curated Study Pages
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs">
              <p className="font-display text-2xl font-bold text-gold-light">2–3p</p>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 mt-0.5">
                Free Preview Every Book
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ 2. VALUE PILLARS STRIP ============ */}
      <section className="bg-white border-b border-line">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-7">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {VALUE_PILLARS.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-parchment border border-gold/25 text-navy">
                  <Icon className="h-5 w-5 text-gold" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-navy">{title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ 3. FEATURED EDITION SPOTLIGHT ============ */}
      {featuredCourse && (
        <section className="bg-parchment border-b border-line py-10 sm:py-14">
          <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
            <div className="relative overflow-hidden rounded-2xl border-2 border-gold/30 bg-white shadow-sm">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-gold/10 blur-3xl"
              />
              <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center p-6 sm:p-8 lg:p-10">
                <div className="lg:col-span-4 max-w-xs mx-auto lg:mx-0 w-full">
                  <CourseBookCover course={featuredCourse} />
                </div>

                <div className="lg:col-span-8 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-light">
                      <Sparkles className="h-3.5 w-3.5" />
                      Featured Edition
                    </span>
                    <span className="rounded-full bg-parchment px-3 py-1 text-[11px] font-semibold text-navy">
                      {featuredCourse.board}
                    </span>
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-gold">
                      {featuredCourse.feeLabel}
                    </span>
                  </div>

                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy leading-snug">
                    {featuredCourse.title}
                  </h2>

                  <p className="text-sm leading-relaxed text-slate-600 max-w-2xl">
                    {featuredCourse.description}
                  </p>

                  <IncludedMaterialsList materials={featuredCourse.studyMaterials} />

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pt-1">
                    <span className="font-medium text-navy">
                      Level: <span className="font-normal text-slate-600">{featuredCourse.level || 'All Levels'}</span>
                    </span>
                    <span className="font-medium text-navy">
                      Length: <span className="font-normal text-slate-600">{featuredCourse.totalPages || 0} pages</span>
                    </span>
                    <span className="font-medium text-navy">
                      Free Sample:{' '}
                      <span className="font-normal text-slate-600">
                        {Math.min(featuredCourse.previewPages || 3, featuredCourse.totalPages || 0)} opening pages
                      </span>
                    </span>
                  </div>

                  <div className="pt-2 flex flex-wrap gap-3">
                    {featuredCourse.hasAccess ? (
                      <button
                        type="button"
                        onClick={() => openReader(featuredCourse)}
                        className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors"
                      >
                        <Unlock className="h-4 w-4 text-gold-light" />
                        <span>Read Full Edition</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openReader(featuredCourse)}
                          className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors"
                        >
                          <Eye className="h-4 w-4 text-gold-light" />
                          <span>
                            Preview Free ({Math.min(featuredCourse.previewPages || 3, featuredCourse.totalPages || 0)}p)
                          </span>
                        </button>
                        <WhatsAppButton
                          size="lg"
                          label="Buy Now on WhatsApp"
                          course={featuredCourse}
                          student={user}
                          className="rounded-lg"
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ============ 4. INTERACTIVE COURSE CATALOGUE ============ */}
      <section
        id="catalogue"
        ref={catalogueRef}
        className="scroll-mt-24 bg-paper bg-academy-grid py-12 sm:py-16 border-b border-line"
      >
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Complete Course Catalogue
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
                Find Your Study Edition
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Filter by board or exam track, search by topic or class, and preview opening pages
                before ordering.
              </p>
            </div>
            <Link
              to="/programmes"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-navy hover:text-gold transition-colors"
            >
              <span>Looking for Classroom Batches?</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Search + Sort + View Controls */}
          <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by course title, board, class, or topic (e.g., ISC, Grammar, SSC)..."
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

              {/* Sort & View Toggle */}
              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="course-sort" className="sr-only">
                  Sort courses
                </label>
                <select
                  id="course-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="rounded-lg border border-line bg-paper px-3 py-2.5 text-xs sm:text-sm font-medium text-navy focus:border-navy focus:outline-none"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <div
                  className="inline-flex rounded-lg border border-line bg-paper p-1"
                  role="group"
                  aria-label="Layout view"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    className={`rounded-md p-1.5 transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-navy text-white shadow-xs'
                        : 'text-slate-500 hover:text-navy'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    className={`rounded-md p-1.5 transition-colors ${
                      viewMode === 'list'
                        ? 'bg-navy text-white shadow-xs'
                        : 'text-slate-500 hover:text-navy'
                    }`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Board Filter Pills */}
            <div className="flex flex-wrap gap-2 pt-1 border-t border-line/70">
              {filterBoards.map((board) => {
                const count = boardCounts[board] || 0;
                const active = selectedBoard === board;
                return (
                  <button
                    key={board}
                    type="button"
                    onClick={() => setSelectedBoard(board)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-navy text-white border-navy shadow-xs'
                        : 'bg-paper text-slate-700 border-line hover:border-navy/40 hover:bg-parchment'
                    }`}
                  >
                    <span>{board}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        active ? 'bg-gold text-white' : 'bg-white text-slate-500 border border-line'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Result Summary */}
          {!loading && !loadError && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <p>
                Showing <strong className="text-navy">{filteredCourses.length}</strong> of{' '}
                <strong className="text-navy">{courses.length}</strong> published courses
                {selectedBoard !== 'All' && (
                  <>
                    {' '}
                    in <strong className="text-navy">{selectedBoard}</strong>
                  </>
                )}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBoard('All');
                    setSearchQuery('');
                    setSortBy('newest');
                  }}
                  className="font-semibold text-navy hover:text-gold underline underline-offset-2"
                >
                  Reset all filters
                </button>
              )}
            </div>
          )}

          {/* Course Cards */}
          {loading ? (
            <CardSkeletonGrid count={6} />
          ) : loadError ? (
            <div className="rounded-2xl border border-red-200 bg-white p-10 text-center space-y-3">
              <p className="font-display text-lg font-bold text-navy">Unable to Load Courses</p>
              <p className="text-sm text-slate-600">{loadError}</p>
              <button
                type="button"
                onClick={fetchCourses}
                className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="rounded-2xl border border-line bg-white p-10 sm:p-12 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-parchment text-gold">
                <BookOpen className="h-6 w-6" />
              </div>
              <h3 className="font-display text-xl font-bold text-navy">
                No courses match your selection
              </h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {courses.length === 0
                  ? 'New digital study editions are being prepared by THE CONCEPT Academy. Check back shortly or enquire on WhatsApp.'
                  : 'Try clearing your search term or switching to another board category.'}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBoard('All');
                      setSearchQuery('');
                      setSortBy('newest');
                    }}
                    className="rounded-lg border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                  >
                    Show All Courses
                  </button>
                )}
                <WhatsAppButton
                  size="sm"
                  label="Request a Study Material"
                  message="Hello Sir/Ma'am, I am looking for a specific course or study PDF at THE CONCEPT Academy."
                  className="rounded-lg"
                />
              </div>
            </div>
          ) : (
            <div
              className={
                viewMode === 'list'
                  ? 'grid grid-cols-1 gap-5'
                  : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-7'
              }
            >
              {filteredCourses.map((course) => (
                <CourseCard
                  key={course._id}
                  course={course}
                  user={user}
                  viewMode={viewMode}
                  onOpenReader={openReader}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ============ 5. BROWSE BY BOARD TRACK ============ */}
      <section className="bg-white py-12 sm:py-16 border-b border-line">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
              Quick Filter by Board
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
              Explore Editions by Academic Track
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {BOARD_SHOWCASE.map((item) => (
              <button
                key={item.board}
                type="button"
                onClick={() => jumpToBoard(item.board)}
                className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${item.accent} p-6 text-left text-white card-lift`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gold-light/15 blur-xl"
                />
                <div className="relative z-10 flex flex-col h-full justify-between gap-5">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-gold-light">
                      {item.range}
                    </p>
                    <h3 className="mt-1.5 font-display text-xl font-bold text-white">
                      {item.board}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-200">{item.tagline}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold text-gold-light border-t border-white/15 pt-3">
                    <span>{boardCounts[item.board] || 0} published</span>
                    <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      Filter
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ============ 6. HOW TO UNLOCK IN 3 STEPS ============ */}
      <section className="relative overflow-hidden bg-navy-mesh text-white py-12 sm:py-16 border-b-4 border-gold">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 h-72 w-72 rounded-full bg-gold/15 blur-3xl"
        />
        <div className="relative z-10 w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-light">
              Simple &amp; Transparent Enrollment
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white">
              How to Unlock Full Course Access
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              No online checkout or hidden fees — every course is confirmed directly with the
              academy teacher.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {UNLOCK_STEPS.map((s) => (
              <div
                key={s.step}
                className="relative rounded-2xl border border-gold-light/25 bg-white/5 backdrop-blur-xs p-6"
              >
                <span className="font-display text-3xl font-bold text-gold-bright/90">
                  {s.step}
                </span>
                <h3 className="mt-3 font-display text-lg font-bold text-white">{s.title}</h3>
                <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-300">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ 7. FAQ & CLOSING CTA ============ */}
      <section className="bg-parchment py-12 sm:py-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* FAQ Accordion */}
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Common Questions
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy mb-4">
                Before You Order a Course
              </h2>
              <div className="space-y-2.5">
                {COURSE_FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={item.q}
                      className="rounded-xl border border-line bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        aria-expanded={isOpen}
                        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                      >
                        <span className="font-display text-sm sm:text-base font-bold text-navy">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-gold shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 text-xs sm:text-sm leading-relaxed text-slate-600 border-t border-line/60 pt-3">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Closing CTA Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border-2 border-gold/35 bg-white p-7 sm:p-8 shadow-sm space-y-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                  Need Personal Guidance?
                </p>
                <h3 className="font-display text-2xl font-bold text-navy leading-snug">
                  Not Sure Which Edition Fits Your Syllabus?
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Message the teacher with your board and class for tailored recommendations — or
                  explore our live classroom batches and Sunday mock test programme.
                </p>
                <div className="pt-2 flex flex-col gap-2.5">
                  <WhatsAppButton
                    size="lg"
                    label="Chat with the Teacher on WhatsApp"
                    message="Hello Sir/Ma'am, please help me pick the right course from THE CONCEPT Academy library."
                    className="w-full rounded-lg"
                  />
                  <Link
                    to="/programmes"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-navy px-4 py-2.5 text-sm font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                  >
                    <span>Explore Classroom Programmes</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to={user ? '/student' : '/login'}
                    className="w-full text-center text-xs font-semibold text-slate-500 hover:text-navy pt-1"
                  >
                    Already unlocked a course? Open Student Portal &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <PdfReaderModal
        isOpen={Boolean(readerState)}
        onClose={() => setReaderState(null)}
        title={readerState?.course?.title || ''}
        metaUrl={readerState?.metaUrl}
        pageUrlBase={readerState?.pageUrlBase}
        course={readerState?.course}
        student={user}
      />
    </>
  );
}
