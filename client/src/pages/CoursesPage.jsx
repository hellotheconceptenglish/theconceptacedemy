import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Eye,
  FileText,
  Film,
  GraduationCap,
  Layers,
  LayoutGrid,
  Link2,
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
import VideoCoursesSection from '../components/VideoCoursesSection.jsx';
import VideoPlayerModal from '../components/VideoPlayerModal.jsx';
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
    title: 'Free Opening Previews',
    detail: 'Inspect sample pages of paid books & materials right in your browser.',
  },
  {
    icon: ShieldCheck,
    title: 'Clean Protected Reader',
    detail: 'Crisp normal PDF pages with screenshot & save deterrents — zero clutter.',
  },
  {
    icon: MessageCircle,
    title: 'Direct WhatsApp Activation',
    detail: 'Zero online gateways — confirm directly with the teacher offline.',
  },
  {
    icon: GraduationCap,
    title: 'Free & Paid Study Notes',
    detail: 'Standalone practice packs and course-linked materials in one library.',
  },
];

const UNLOCK_STEPS = [
  {
    step: '01',
    title: 'Read Free or Preview Paid',
    detail:
      'Open free study materials immediately. For paid books and materials, inspect the opening preview pages online.',
  },
  {
    step: '02',
    title: 'Confirm on WhatsApp',
    detail:
      'Click "Buy Now on WhatsApp" to send the title, fee, and your Email ID directly to The Concept.',
  },
  {
    step: '03',
    title: 'Unlock Every Page',
    detail:
      'Once activated by the teacher, sign in to the Student Portal with your Email ID to read the complete edition.',
  },
];

const LIBRARY_FAQS = [
  {
    q: 'Can I preview paid courses and study materials first?',
    a: 'Yes. Every paid course book and study material includes free opening pages viewable directly inside our browser reader without signing in.',
  },
  {
    q: 'Are free study materials open to everyone?',
    a: 'Yes. Any study material marked Free opens immediately with all pages — no payment or purchase required.',
  },
  {
    q: 'How do I unlock a paid book or paid study material?',
    a: 'We do not collect online payments on the website. Click "Buy Now on WhatsApp" on any paid card to contact the teacher for offline payment details and manual activation.',
  },
  {
    q: 'Where do my unlocked items appear after activation?',
    a: 'Once the teacher grants access to your Email ID, sign in through the Student Login portal (/login) and every unlocked book and study material will be ready in your dashboard.',
  },
];

function parseFee(feeLabel) {
  const s = String(feeLabel || '').trim().toLowerCase();
  if (!s || s.includes('free')) return 0;
  const num = Number(s.replace(/[^\d.]/g, ''));
  return Number.isFinite(num) ? num : Number.MAX_SAFE_INTEGER;
}

function CourseCard({ course, user, viewMode, onOpenReader, onSelectMaterial }) {
  const previewCount = Math.min(course.previewPages || 3, course.totalPages || 0);
  const isList = viewMode === 'list';

  return (
    <article
      className={`group relative flex overflow-hidden rounded-2xl border border-line bg-white card-lift ${
        isList ? 'flex-col sm:flex-row sm:items-stretch' : 'flex-col'
      }`}
    >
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

      <div
        className={
          isList
            ? 'p-5 sm:w-64 lg:w-72 shrink-0 flex flex-col justify-center bg-parchment/45 sm:border-r border-line'
            : 'p-5 pb-0'
        }
      >
        <CourseBookCover course={course} compact={!isList} />
      </div>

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

          <h3
            className={`mt-3 font-display font-bold text-navy leading-snug ${
              isList ? 'text-xl' : 'text-lg'
            }`}
          >
            {course.title}
          </h3>

          <p className="mt-1 text-xs font-medium text-slate-500">
            {course.level || 'All Levels'}
            {course.totalPages ? ` • ${course.totalPages} pages` : ''}
            {course.createdAt ? ` • Updated ${formatDate(course.createdAt)}` : ''}
          </p>

          <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-slate-600 line-clamp-3">
            {course.description ||
              'Structured academy edition with curated explanations, solved examples, and exam-oriented practice.'}
          </p>

          <IncludedMaterialsList
            materials={course.studyMaterials}
            compact
            onSelectMaterial={onSelectMaterial}
          />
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
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetMaterialId = searchParams.get('material') || '';

  const catalogueRef = useRef(null);
  const materialsRef = useRef(null);
  const videosRef = useRef(null);
  const materialCardRefs = useRef(new Map());

  // Library section view: 'all' | 'courses' | 'materials' | 'videos'
  const [sectionView, setSectionView] = useState('all');

  // Courses state
  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [coursesError, setCoursesError] = useState('');
  const [selectedBoard, setSelectedBoard] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');

  // Study Materials state
  const [materials, setMaterials] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [materialsError, setMaterialsError] = useState('');
  const [matBoard, setMatBoard] = useState('All');
  const [matType, setMatType] = useState('all'); // 'all' | 'standalone' | 'linked'
  const [matPricing, setMatPricing] = useState('all'); // 'all' | 'free' | 'paid'
  const [matQuery, setMatQuery] = useState('');

  const [openFaq, setOpenFaq] = useState(0);
  const [readerState, setReaderState] = useState(null);
  const [videoCatalog, setVideoCatalog] = useState({ chapters: [], standaloneVideos: [] });
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [videoModal, setVideoModal] = useState(null);

  function fetchAll() {
    setLoadingCourses(true);
    setLoadingMaterials(true);
    setLoadingVideos(true);
    setCoursesError('');
    setMaterialsError('');

    apiRequest('/courses')
      .then((d) => setCourses(d.courses || []))
      .catch((err) => {
        setCourses([]);
        setCoursesError(err.message || 'Could not load published courses.');
      })
      .finally(() => setLoadingCourses(false));

    apiRequest('/materials')
      .then((d) => setMaterials(d.materials || []))
      .catch((err) => {
        setMaterials([]);
        setMaterialsError(err.message || 'Could not load study materials.');
      })
      .finally(() => setLoadingMaterials(false));

    apiRequest('/videos/catalog')
      .then((d) =>
        setVideoCatalog({
          chapters: d.chapters || [],
          standaloneVideos: d.standaloneVideos || [],
        })
      )
      .catch(() => setVideoCatalog({ chapters: [], standaloneVideos: [] }))
      .finally(() => setLoadingVideos(false));
  }

  useEffect(() => {
    fetchAll();
  }, [user]);

  // Handle #study-materials / #video-courses hash jump
  useEffect(() => {
    if (location.hash === '#study-materials' && !loadingMaterials) {
      setTimeout(() => {
        materialsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } else if (location.hash === '#video-courses' && !loadingVideos) {
      setTimeout(() => {
        videosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  }, [location.hash, loadingMaterials, loadingVideos]);

  // Smoothly scroll to & highlight targeted study material (?material=<id>)
  useEffect(() => {
    if (loadingMaterials || !targetMaterialId) return;
    if (sectionView === 'courses') setSectionView('all');
    const timer = setTimeout(() => {
      const el = materialCardRefs.current.get(targetMaterialId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 140);
    return () => clearTimeout(timer);
  }, [loadingMaterials, targetMaterialId, materials, sectionView]);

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

  const matBoardCounts = useMemo(() => {
    const counts = { All: materials.length };
    for (const b of COURSE_BOARDS) counts[b] = 0;
    for (const m of materials) {
      if (m.board) counts[m.board] = (counts[m.board] || 0) + 1;
    }
    return counts;
  }, [materials]);

  const freeMaterialsCount = useMemo(
    () => materials.filter((m) => m.isFree).length,
    [materials]
  );

  const totalPagesAcrossLibrary = useMemo(() => {
    const cPages = courses.reduce((sum, c) => sum + (Number(c.totalPages) || 0), 0);
    const mPages = materials.reduce((sum, m) => sum + (Number(m.totalPages) || 0), 0);
    return cPages + mPages;
  }, [courses, materials]);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = courses.filter((c) => {
      if (selectedBoard !== 'All' && c.board !== selectedBoard) return false;
      if (!q) return true;
      const hay = `${c.title || ''} ${c.description || ''} ${c.board || ''} ${c.level || ''} ${c.feeLabel || ''}`.toLowerCase();
      return hay.includes(q);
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

  const filteredMaterials = useMemo(() => {
    const q = matQuery.trim().toLowerCase();
    return materials.filter((m) => {
      if (matBoard !== 'All' && m.board !== matBoard) return false;
      if (matType === 'standalone' && m.linkedToCourse) return false;
      if (matType === 'linked' && !m.linkedToCourse) return false;
      if (matPricing === 'free' && !m.isFree) return false;
      if (matPricing === 'paid' && m.isFree) return false;
      if (!q) return true;
      const hay = `${m.title || ''} ${m.description || ''} ${m.board || ''} ${m.level || ''} ${m.course?.title || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [materials, matBoard, matType, matPricing, matQuery]);

  const featuredCourse = useMemo(() => {
    if (loadingCourses || courses.length === 0) return null;
    if (sectionView === 'materials') return null;
    if (selectedBoard !== 'All' || searchQuery.trim() !== '') return null;
    return courses[0];
  }, [courses, loadingCourses, sectionView, selectedBoard, searchQuery]);

  const heroBooks = useMemo(() => courses.slice(0, 3), [courses]);

  function openCourseReader(course) {
    setReaderState({
      title: course.title,
      metaUrl: `/api/courses/${course._id}/view-meta`,
      course,
    });
  }

  function openMaterialReader(material) {
    setReaderState({
      title: material.title,
      metaUrl: `/api/materials/${material._id}/view-meta`,
      course: {
        title: material.title,
        board: material.board,
        level: material.level,
        feeLabel: material.feeLabel,
        totalPages: material.totalPages,
      },
    });
  }

  function handleSelectIncludedMaterial(m) {
    setSectionView('all');
    setMatBoard('All');
    setMatType('all');
    setMatPricing('all');
    setMatQuery('');
    setSearchParams({ material: String(m._id) });
    setTimeout(() => {
      const el = materialCardRefs.current.get(String(m._id));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else materialsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }

  function jumpToBoard(board) {
    setSectionView('all');
    setSelectedBoard(board);
    setMatBoard(board);
    setSearchQuery('');
    setMatQuery('');
    catalogueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetCourseFilters() {
    setSelectedBoard('All');
    setSearchQuery('');
    setSortBy('newest');
  }

  function resetMaterialFilters() {
    setMatBoard('All');
    setMatType('all');
    setMatPricing('all');
    setMatQuery('');
    if (targetMaterialId) setSearchParams({});
  }

  const hasCourseFilters = selectedBoard !== 'All' || searchQuery.trim() !== '' || sortBy !== 'newest';
  const hasMatFilters =
    matBoard !== 'All' ||
    matType !== 'all' ||
    matPricing !== 'all' ||
    matQuery.trim() !== '' ||
    Boolean(targetMaterialId);

  const showCourses = sectionView === 'all' || sectionView === 'courses';
  const showMaterials = sectionView === 'all' || sectionView === 'materials';

  return (
    <>
      <Seo
        title="Courses & Study Materials"
        description="Browse published English Language & Literature courses, books, and free or paid study materials at The Concept — with browser previews and direct WhatsApp activation."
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
            <div className="lg:col-span-7 animate-fade-in">
              <nav
                aria-label="Breadcrumb"
                className="mb-4 flex items-center gap-1.5 text-xs text-slate-300"
              >
                <Link to="/" className="hover:text-gold-light transition-colors">
                  Home
                </Link>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-gold-light font-medium">Courses &amp; Study Materials</span>
              </nav>

              <p className="inline-flex items-center gap-2 rounded-full border border-gold-light/40 bg-white/5 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-light">
                <Sparkles className="h-3.5 w-3.5 text-gold-bright" />
                Complete Digital Library &bull; {SITE.sessionLabel}
              </p>

              <h1 className="mt-4 font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-bold leading-[1.15] text-white">
                Courses, Books &amp; Study Materials
              </h1>

              <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-200 max-w-2xl">
                Everything you need in one library — full English Language &amp; Literature course
                books, standalone worksheets, and course-linked study materials. Read free notes
                immediately, preview paid editions online, and unlock full access via WhatsApp.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSectionView('all');
                    catalogueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-black/20 hover:bg-gold-bright hover:text-navy-deep transition-colors"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Browse Courses</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSectionView('all');
                    setTimeout(() => {
                      materialsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 50);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-gold-light/45 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  <Layers className="h-4 w-4 text-gold-light" />
                  <span>Study Materials</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSectionView('all');
                    setTimeout(() => {
                      videosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 50);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-gold-light/45 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  <Film className="h-4 w-4 text-gold-light" />
                  <span>Video Lectures</span>
                </button>
                <WhatsAppButton
                  size="lg"
                  label="Ask on WhatsApp"
                  message="Hello Sir/Ma'am, I would like guidance on choosing a course or study material at The Concept."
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
                    ICSE, ISC, CBSE, WB Board &amp; Competitive courses and study materials in one
                    place.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Live Metrics Strip */}
          <div className="mt-10 pt-6 border-t border-white/15 grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs">
              <p className="font-display text-2xl font-bold text-gold-light">
                {loadingCourses ? '—' : courses.length}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 mt-0.5">
                Published Courses
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs">
              <p className="font-display text-2xl font-bold text-gold-light">
                {loadingMaterials ? '—' : materials.length}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 mt-0.5">
                Study Materials
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs">
              <p className="font-display text-2xl font-bold text-emerald-200">
                {loadingMaterials ? '—' : freeMaterialsCount}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 mt-0.5">
                Free to Read
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs">
              <p className="font-display text-2xl font-bold text-gold-light">
                {loadingCourses && loadingMaterials ? '—' : `${totalPagesAcrossLibrary}+`}
              </p>
              <p className="text-[11px] uppercase tracking-wider text-slate-300 mt-0.5">
                Total Study Pages
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ 2. VALUE PILLARS & SECTION SWITCHER ============ */}
      <section className="bg-white border-b border-line">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-7 space-y-6">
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

          {/* Unified Library View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-line/70">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              Show in Library
            </p>
            <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-line bg-parchment/70 p-1">
              {[
                {
                  id: 'all',
                  label: `All (${
                    courses.length +
                    materials.length +
                    videoCatalog.chapters.length +
                    videoCatalog.standaloneVideos.length
                  })`,
                },
                { id: 'courses', label: `Courses (${courses.length})` },
                { id: 'materials', label: `Study Materials (${materials.length})` },
                {
                  id: 'videos',
                  label: `Video Lectures (${
                    videoCatalog.chapters.length + videoCatalog.standaloneVideos.length
                  })`,
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSectionView(opt.id)}
                  className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                    sectionView === opt.id
                      ? 'bg-navy text-white shadow-xs'
                      : 'text-slate-700 hover:text-navy hover:bg-white/70'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============ 3. FEATURED COURSE SPOTLIGHT ============ */}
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
                      Featured Course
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

                  <IncludedMaterialsList
                    materials={featuredCourse.studyMaterials}
                    onSelectMaterial={handleSelectIncludedMaterial}
                  />

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 pt-1">
                    <span className="font-medium text-navy">
                      Level:{' '}
                      <span className="font-normal text-slate-600">
                        {featuredCourse.level || 'All Levels'}
                      </span>
                    </span>
                    <span className="font-medium text-navy">
                      Length:{' '}
                      <span className="font-normal text-slate-600">
                        {featuredCourse.totalPages || 0} pages
                      </span>
                    </span>
                    <span className="font-medium text-navy">
                      Free Sample:{' '}
                      <span className="font-normal text-slate-600">
                        {Math.min(featuredCourse.previewPages || 3, featuredCourse.totalPages || 0)}{' '}
                        opening pages
                      </span>
                    </span>
                  </div>

                  <div className="pt-2 flex flex-wrap gap-3">
                    {featuredCourse.hasAccess ? (
                      <button
                        type="button"
                        onClick={() => openCourseReader(featuredCourse)}
                        className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors"
                      >
                        <Unlock className="h-4 w-4 text-gold-light" />
                        <span>Read Full Edition</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openCourseReader(featuredCourse)}
                          className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors"
                        >
                          <Eye className="h-4 w-4 text-gold-light" />
                          <span>
                            Preview Free (
                            {Math.min(featuredCourse.previewPages || 3, featuredCourse.totalPages || 0)}
                            p)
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

      {/* ============ 4. PUBLISHED COURSES CATALOGUE ============ */}
      {showCourses && (
        <section
          id="catalogue"
          ref={catalogueRef}
          className="scroll-mt-24 bg-paper bg-academy-grid py-12 sm:py-16 border-b border-line"
        >
          <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                  Course Catalogue
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
                  Published Course Books
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Filter by board or class, preview opening pages free, and click any included
                  study material to jump directly to it below.
                </p>
              </div>
              <Link
                to="/programmes"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-navy hover:text-gold transition-colors"
              >
                <span>Classroom Batches</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search courses by title, board, class, or topic..."
                    className="w-full rounded-lg border border-line bg-paper pl-10 pr-9 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:border-navy focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear course search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-parchment hover:text-navy"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label="Sort courses"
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

            {!loadingCourses && !coursesError && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <p>
                  Showing <strong className="text-navy">{filteredCourses.length}</strong> of{' '}
                  <strong className="text-navy">{courses.length}</strong> courses
                </p>
                {hasCourseFilters && (
                  <button
                    type="button"
                    onClick={resetCourseFilters}
                    className="font-semibold text-navy hover:text-gold underline underline-offset-2"
                  >
                    Reset course filters
                  </button>
                )}
              </div>
            )}

            {loadingCourses ? (
              <CardSkeletonGrid count={3} />
            ) : coursesError ? (
              <div className="rounded-2xl border border-red-200 bg-white p-10 text-center space-y-3">
                <p className="font-display text-lg font-bold text-navy">Unable to Load Courses</p>
                <p className="text-sm text-slate-600">{coursesError}</p>
                <button
                  type="button"
                  onClick={fetchAll}
                  className="rounded-lg bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft"
                >
                  Try Again
                </button>
              </div>
            ) : filteredCourses.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-10 text-center space-y-3">
                <BookOpen className="mx-auto h-10 w-10 text-gold" />
                <h3 className="font-display text-xl font-bold text-navy">No courses match</h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Try clearing your search term or switching to another board category.
                </p>
                {hasCourseFilters && (
                  <button
                    type="button"
                    onClick={resetCourseFilters}
                    className="rounded-lg border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                  >
                    Show All Courses
                  </button>
                )}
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
                    onOpenReader={openCourseReader}
                    onSelectMaterial={handleSelectIncludedMaterial}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ============ 5. STUDY MATERIALS SECTION (MERGED!) ============ */}
      {showMaterials && (
        <section
          id="study-materials"
          ref={materialsRef}
          className="scroll-mt-24 bg-parchment/70 py-12 sm:py-16 border-b border-line"
        >
          <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 space-y-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Notes, Worksheets &amp; Companions
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
                Free &amp; Paid Study Materials
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Standalone study packs and course-linked PDFs. Free materials open completely right
                away; paid editions include free preview pages and direct WhatsApp ordering.
              </p>
            </div>

            {/* Study Material Filters */}
            <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={matQuery}
                    onChange={(e) => setMatQuery(e.target.value)}
                    placeholder="Search study materials by title, topic, class, or linked course..."
                    className="w-full rounded-lg border border-line bg-paper pl-10 pr-9 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:border-navy focus:outline-none"
                  />
                  {matQuery && (
                    <button
                      type="button"
                      onClick={() => setMatQuery('')}
                      aria-label="Clear material search"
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
                        onClick={() => setMatType(opt.id)}
                        className={`rounded-md px-3 py-1.5 transition-colors ${
                          matType === opt.id ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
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
                        onClick={() => setMatPricing(opt.id)}
                        className={`rounded-md px-3 py-1.5 transition-colors ${
                          matPricing === opt.id ? 'bg-gold text-white' : 'text-slate-600 hover:text-navy'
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
                  const active = matBoard === b;
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setMatBoard(b)}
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
                        {matBoardCounts[b] || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {!loadingMaterials && !materialsError && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <p>
                  Showing <strong className="text-navy">{filteredMaterials.length}</strong> of{' '}
                  <strong className="text-navy">{materials.length}</strong> study materials
                </p>
                {hasMatFilters && (
                  <button
                    type="button"
                    onClick={resetMaterialFilters}
                    className="font-semibold text-navy hover:text-gold underline underline-offset-2"
                  >
                    Reset material filters
                  </button>
                )}
              </div>
            )}

            {loadingMaterials ? (
              <CardSkeletonGrid count={3} />
            ) : materialsError ? (
              <div className="rounded-2xl border border-red-200 bg-white p-10 text-center space-y-3">
                <p className="font-display text-lg font-bold text-navy">
                  Unable to Load Study Materials
                </p>
                <p className="text-sm text-slate-600">{materialsError}</p>
                <button
                  type="button"
                  onClick={fetchAll}
                  className="rounded-lg bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft"
                >
                  Try Again
                </button>
              </div>
            ) : filteredMaterials.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-10 text-center space-y-3">
                <Layers className="mx-auto h-10 w-10 text-gold" />
                <h3 className="font-display text-xl font-bold text-navy">
                  No study materials found
                </h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  {materials.length === 0
                    ? 'Study materials published by The Concept will appear here.'
                    : 'Try adjusting your search or filter selections.'}
                </p>
                {hasMatFilters && (
                  <button
                    type="button"
                    onClick={resetMaterialFilters}
                    className="rounded-lg border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                  >
                    Show All Materials
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredMaterials.map((m) => {
                  const isHighlighted = targetMaterialId === String(m._id);
                  const previewCount = Math.min(m.previewPages || 2, m.totalPages || 1);
                  return (
                    <article
                      key={m._id}
                      ref={(el) => {
                        if (el) materialCardRefs.current.set(String(m._id), el);
                        else materialCardRefs.current.delete(String(m._id));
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

                      {m.thumbnailUrl && (
                        <div className="aspect-[16/9] w-full overflow-hidden bg-navy-deep border-b border-line">
                          <img
                            src={m.thumbnailUrl}
                            alt={m.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}

                      <div className="p-5 flex-1 flex flex-col">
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

                        <h3 className="mt-3 font-display text-lg font-bold text-navy leading-snug">
                          {m.title}
                        </h3>

                        <p className="mt-1 text-xs font-medium text-slate-500">
                          {m.level || 'All Levels'}
                          {m.totalPages ? ` • ${m.totalPages} pages` : ''}
                          {m.createdAt ? ` • ${formatDate(m.createdAt)}` : ''}
                        </p>

                        {m.linkedToCourse && m.course ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSectionView('all');
                              setSelectedBoard('All');
                              setSearchQuery(m.course.title || '');
                              catalogueRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            }}
                            className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-gold/30 bg-parchment/70 px-2.5 py-1.5 text-[11px] font-semibold text-navy hover:border-gold transition-colors w-fit max-w-full text-left"
                          >
                            <Link2 className="h-3.5 w-3.5 text-gold shrink-0" />
                            <span className="truncate">Included in: {m.course.title}</span>
                          </button>
                        ) : (
                          <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-paper border border-line px-2.5 py-1 text-[11px] font-medium text-slate-600 w-fit">
                            <Layers className="h-3.5 w-3.5 text-gold shrink-0" />
                            Standalone Study Material
                          </span>
                        )}

                        <p className="mt-3 text-xs sm:text-sm text-slate-600 line-clamp-3 flex-1">
                          {m.description ||
                            'Curated English study material prepared by The Concept Academy.'}
                        </p>

                        <div className="mt-5 pt-4 border-t border-line flex flex-wrap gap-2">
                          {m.isFree || m.hasAccess ? (
                            <button
                              type="button"
                              onClick={() => openMaterialReader(m)}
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
                                onClick={() => openMaterialReader(m)}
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
          </div>
        </section>
      )}

      {/* ============ 5b. VIDEO COURSES & CHAPTERS ============ */}
      {(sectionView === 'all' || sectionView === 'videos') && (
        <section
          ref={videosRef}
          id="video-courses"
          className="bg-paper py-12 sm:py-16 border-b border-line scroll-mt-20"
        >
          <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold inline-flex items-center gap-1.5">
                  <Film className="h-3.5 w-3.5" /> On-Site Protected Lectures
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
                  Video Courses &amp; Chapters
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-2xl">
                  Watch chapter-wise video courses and standalone lectures right inside our website.
                  Chapters with free preview enabled let you watch the first lecture free before buying.
                </p>
              </div>
            </div>

            <VideoCoursesSection
              chapters={videoCatalog.chapters}
              standaloneVideos={videoCatalog.standaloneVideos}
              loading={loadingVideos}
              user={user}
              onPlayVideo={setVideoModal}
            />
          </div>
        </section>
      )}

      {/* ============ 6. BROWSE BY BOARD TRACK ============ */}
      <section className="bg-white py-12 sm:py-16 border-b border-line">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
              Quick Filter by Board
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
              Explore by Academic Track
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
                    <span>
                      {(boardCounts[item.board] || 0) + (matBoardCounts[item.board] || 0)} items
                    </span>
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

      {/* ============ 7. HOW TO UNLOCK IN 3 STEPS ============ */}
      <section className="relative overflow-hidden bg-navy-mesh text-white py-12 sm:py-16 border-b-4 border-gold">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 h-72 w-72 rounded-full bg-gold/15 blur-3xl"
        />
        <div className="relative z-10 w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-light">
              Simple &amp; Transparent Access
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white">
              How Courses &amp; Study Materials Work
            </h2>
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

      {/* ============ 8. FAQ & CLOSING CTA ============ */}
      <section className="bg-parchment py-12 sm:py-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Common Questions
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy mb-4">
                Before You Order
              </h2>
              <div className="space-y-2.5">
                {LIBRARY_FAQS.map((item, idx) => {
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

            <div className="lg:col-span-5">
              <div className="rounded-2xl border-2 border-gold/35 bg-white p-7 sm:p-8 shadow-sm space-y-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                  Need Personal Guidance?
                </p>
                <h3 className="font-display text-2xl font-bold text-navy leading-snug">
                  Not Sure Which Book or Notes Fit Your Syllabus?
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Message the teacher with your board and class for personalised guidance — or
                  browse our classroom batches and weekly mock test schedule.
                </p>
                <div className="pt-2 flex flex-col gap-2.5">
                  <WhatsAppButton
                    size="lg"
                    label="Chat with the Teacher on WhatsApp"
                    message="Hello Sir/Ma'am, please help me pick the right course or study material from The Concept library."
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
                    Already unlocked an edition? Open Student Portal &rarr;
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
        title={readerState?.title || ''}
        metaUrl={readerState?.metaUrl}
        course={readerState?.course}
        student={user}
      />

      <VideoPlayerModal
        isOpen={Boolean(videoModal)}
        videoId={videoModal?.id}
        initialTitle={videoModal?.title || ''}
        onClose={() => setVideoModal(null)}
      />
    </>
  );
}
