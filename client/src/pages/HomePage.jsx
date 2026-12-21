import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Film,
  GraduationCap,
  Lock,
  MessageCircle,
  Quote,
  ShieldCheck,
  Sparkles,
  Star,
  Unlock,
  Users,
} from 'lucide-react';
import Seo from '../components/Seo.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import VideoCoursesSection from '../components/VideoCoursesSection.jsx';
import VideoPlayerModal from '../components/VideoPlayerModal.jsx';
import CourseBookCover from '../components/CourseBookCover.jsx';
import { CardSkeletonGrid, ListSkeleton } from '../components/Skeletons.jsx';
import {
  ACADEMY_STATS,
  BOARD_SHOWCASE,
  COMPETITIVE_EXAMS,
  SITE,
  STUDENT_TESTIMONIALS,
  TICKER_ITEMS,
  buildWhatsAppUrl,
} from '../config/site.js';
import { apiRequest, formatDate } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSiteSettings } from '../context/SiteSettingsContext.jsx';

export default function HomePage() {
  const { user } = useAuth();
  const { settings } = useSiteSettings();
  const [announcements, setAnnouncements] = useState([]);
  const [annLoading, setAnnLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [videoCatalog, setVideoCatalog] = useState({ chapters: [], standaloneVideos: [] });
  const [videosLoading, setVideosLoading] = useState(true);
  const [readerState, setReaderState] = useState(null);
  const [videoModal, setVideoModal] = useState(null);

  useEffect(() => {
    apiRequest('/announcements?limit=4')
      .then((d) => setAnnouncements(d.announcements || []))
      .catch(() => setAnnouncements([]))
      .finally(() => setAnnLoading(false));

    apiRequest('/courses')
      .then((d) => setCourses((d.courses || []).slice(0, 3)))
      .catch(() => setCourses([]))
      .finally(() => setCoursesLoading(false));

    apiRequest('/videos/catalog')
      .then((d) =>
        setVideoCatalog({
          chapters: (d.chapters || []).slice(0, 2),
          standaloneVideos: (d.standaloneVideos || []).slice(0, 3),
        })
      )
      .catch(() => setVideoCatalog({ chapters: [], standaloneVideos: [] }))
      .finally(() => setVideosLoading(false));
  }, [user]);

  const counsellingUrl = buildWhatsAppUrl(
    "Hello Sir/Ma'am, I would like to book an admission enquiry / counselling slot for Academic Session 2026–27 at THE CONCEPT, Medinipur."
  );

  return (
    <>
      <Seo
        title="Home"
        description="THE CONCEPT — English Language & Literature Academy in Medinipur, West Bengal. Premier coaching for ICSE, ISC, CBSE, West Bengal Board & Competitive Edge."
      />

      {/* ============ 1. EDITORIAL FULL-BLEED HERO ============ */}
      <section className="relative overflow-hidden bg-navy-mesh text-white">
        {/* Background Atmospheric Photo */}
        <img
          src="/images/hero-academy.jpg"
          alt="Students studying English literature at THE CONCEPT Academy"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-22 scale-[1.01]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-navy-deep via-navy-deep/90 to-navy/65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 h-[480px] w-[480px] rounded-full bg-gold/15 blur-3xl"
        />

        <div className="relative z-10 w-full px-4 sm:px-8 lg:px-12 xl:px-16 pt-9 pb-14 sm:pt-20 sm:pb-24 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Copy & Conversion CTAs */}
            <div className="lg:col-span-7 animate-fade-in">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-gold-light/40 bg-white/10 backdrop-blur-sm px-3 py-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.08em] sm:tracking-[0.16em] text-gold-light">
                <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-gold-bright" />
                <span className="sm:hidden">Session 2026–27 &bull; Medinipur</span>
                <span className="hidden sm:inline">{SITE.sessionLabel} &bull; {settings.location}</span>
              </div>

              <h1 className="mt-4 sm:mt-6 font-display text-[2rem] sm:text-5xl lg:text-[3.4rem] font-bold leading-[1.15] sm:leading-[1.12] tracking-tight text-white">
                Master English With{' '}
                <span className="text-gold-light italic">Clarity.</span>
                <span className="block mt-1">Command Every Exam.</span>
              </h1>

              <p className="mt-4 sm:mt-5 max-w-xl text-[13.5px] sm:text-base leading-relaxed text-slate-200">
                Medinipur&apos;s dedicated academy for{' '}
                <strong className="text-white font-semibold">
                  English Language &amp; Literature
                </strong>
                . Structured batches for{' '}
                <strong className="text-white font-semibold">
                  ICSE, ISC, CBSE &amp; West Bengal Board
                </strong>
                , specialised grammar mastery, and{' '}
                <strong className="text-gold-light font-semibold">
                  {SITE.competitiveBrand}
                </strong>
                .
              </p>

              {/* Action Buttons (symmetric full-width + 2-col on mobile!) */}
              <div className="mt-6 sm:mt-8 grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
                <a
                  href={counsellingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="col-span-2 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-wa px-5 sm:px-6 py-3 sm:py-3.5 text-[13px] sm:text-sm font-semibold text-white shadow-lg shadow-emerald-950/30 transition-all hover:bg-[#146340] hover:-translate-y-0.5"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Book Batch Enquiry</span>
                </a>
                <Link
                  to="/programmes"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg bg-gold px-3 sm:px-6 py-3 sm:py-3.5 text-xs sm:text-sm font-semibold text-white shadow-lg transition-all hover:bg-[#996f22] hover:-translate-y-0.5"
                >
                  <span className="truncate">10 Programmes</span>
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                </Link>
                <Link
                  to="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg border border-white/30 bg-white/10 backdrop-blur-sm px-3 sm:px-5 py-3 sm:py-3.5 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <Lock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-gold-light" />
                  <span className="truncate">Student Portal</span>
                </Link>
              </div>

              {/* Trust Strip */}
              <div className="mt-5 sm:mt-8 flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2 text-[11px] sm:text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-gold-bright" />
                  Small focused batches
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-gold-bright" />
                  Weekly Sunday mock tests
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-gold-bright" />
                  Manual fee, no gateway
                </span>
              </div>
            </div>

            {/* Right Editorial Visual Collage */}
            <div className="lg:col-span-5 relative animate-fade-in">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Main Framed Hero Image */}
                <div className="relative overflow-hidden rounded-2xl border-2 border-gold-light/40 shadow-2xl">
                  <img
                    src="/images/hero-academy.jpg"
                    alt="Inside THE CONCEPT reading classroom"
                    className="h-[230px] sm:h-[360px] lg:h-[400px] w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/92 via-navy-deep/20 to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 flex items-center gap-3.5">
                    <img
                      src="/images/the-concept-logo.jpg"
                      alt="THE CONCEPT Academy official emblem"
                      className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-full object-cover ring-2 ring-gold-light/80 shadow-lg"
                    />
                    <div className="min-w-0">
                      <p className="font-display italic text-gold-light text-sm sm:text-base">
                        &ldquo;{SITE.motto}&rdquo;
                      </p>
                      <p className="mt-0.5 text-[11px] sm:text-xs text-slate-200 truncate">
                        {SITE.name} &bull; {SITE.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Mobile Compact Highlights Bar (replaces floating badges cleanly on phones) */}
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:hidden">
                  <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-white">
                    <Award className="h-4 w-4 text-gold-bright shrink-0" />
                    <div className="leading-tight">
                      <p className="text-[11px] font-bold">90%+ Aim</p>
                      <p className="text-[10px] text-slate-300">Board Mastery</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-white">
                    <ClipboardCheck className="h-4 w-4 text-emerald-300 shrink-0" />
                    <div className="leading-tight">
                      <p className="text-[11px] font-bold">Sun • 9 AM</p>
                      <p className="text-[10px] text-slate-300">Mock Tests</p>
                    </div>
                  </div>
                </div>

                {/* Floating Social Proof Badge — Top Left */}
                <div className="hidden sm:flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-navy shadow-xl absolute -left-8 top-6 animate-float-gentle">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-gold">
                    <Award className="h-5 w-5" />
                  </div>
                  <div className="leading-tight">
                    <p className="text-sm font-bold text-navy">90%+ Board Aim</p>
                    <p className="text-[11px] text-slate-500">Conceptual Mastery</p>
                  </div>
                </div>

                {/* Floating Live Test Badge — Bottom Right */}
                <div className="hidden sm:flex items-center gap-3 rounded-xl border border-gold/40 bg-navy-deep/95 backdrop-blur-sm px-4 py-3 text-white shadow-xl absolute -right-4 -bottom-5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-wa/25 text-emerald-300">
                    <ClipboardCheck className="h-4 w-4" />
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-gold-light">Every Sunday • 9 AM</p>
                    <p className="text-[11px] text-slate-300">Mock Tests &amp; Ranks</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ 2. PROMOTIONAL TICKER MARQUEE ============ */}
      <div className="bg-gold text-white border-y border-gold-bright/50 overflow-hidden py-2.5">
        <div className="marquee-track flex items-center gap-10 text-xs font-semibold uppercase tracking-[0.14em]">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
            <span key={i} className="inline-flex items-center gap-3 shrink-0">
              <Star className="h-3 w-3 fill-gold-light text-gold-light" />
              <span>{item}</span>
            </span>
          ))}
        </div>
      </div>

      {/* ============ 3. IMPACT STATS RIBBON ============ */}
      <section className="bg-white border-b border-line">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-7 sm:py-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 lg:gap-8">
            {ACADEMY_STATS.map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-line bg-paper p-4 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:text-left lg:border-l lg:first:border-l-0 lg:pl-6 lg:first:pl-0"
              >
                <p className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-navy">
                  {s.value}
                </p>
                <p className="mt-1 text-xs sm:text-sm font-semibold text-navy">{s.label}</p>
                <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ 4. EXPLORE BY BOARD (VISUAL ADVERTISING CARDS) ============ */}
      <section className="bg-paper bg-academy-grid py-11 sm:py-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7 sm:mb-9">
            <div className="max-w-2xl">
              <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Tailored Board Tracks
              </p>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-navy">
                Find the Right Batch for Your Board
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-600">
                Distinct syllabi demand distinct teaching. Every board follows its own grammar
                drills, textual notes, writing formats, and mock test calendar.
              </p>
            </div>
            <Link
              to="/programmes"
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy bg-white px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
            >
              <span>See All 10 Courses</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {BOARD_SHOWCASE.map((item) => (
              <Link
                key={item.board}
                to="/programmes"
                className={`group relative overflow-hidden rounded-xl bg-gradient-to-br ${item.accent} p-4 sm:p-6 text-white flex flex-col justify-between min-h-[170px] sm:min-h-[210px] card-lift`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -bottom-10 h-32 w-32 rounded-full bg-white/10 transition-transform duration-300 group-hover:scale-125"
                />
                <div>
                  <span className="inline-block rounded-full bg-white/15 px-2 sm:px-3 py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-gold-light">
                    {item.range}
                  </span>
                  <h3 className="mt-3 sm:mt-4 font-display text-base sm:text-2xl font-bold text-white leading-tight">
                    {item.board}
                  </h3>
                  <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-xs leading-relaxed text-slate-100/90 line-clamp-3">
                    {item.tagline}
                  </p>
                </div>
                <span className="mt-4 sm:mt-5 inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-gold-light group-hover:gap-2 transition-all">
                  <span>View Courses</span>
                  <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ============ 5. PHOTO BENTO — WHY STUDENTS CHOOSE US ============ */}
      <section className="bg-white border-y border-line py-11 sm:py-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
              The Academy Experience
            </p>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-navy">
              Built for Serious Learners &amp; Proud Parents
            </h2>
            <p className="mt-3 text-sm text-slate-600">
              Not a crowded coaching factory — a structured literary sanctuary in Medinipur where
              every essay is read, every grammar doubt is solved, and every week is measured.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Large Left Feature Photo */}
            <div className="lg:col-span-7 relative overflow-hidden rounded-2xl border border-line bg-navy-deep group min-h-[280px] sm:min-h-[360px]">
              <img
                src="/images/mentor-teaching.jpg"
                alt="English literature mentor teaching attentive students in classroom"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover object-[50%_20%] transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/95 via-navy-deep/35 to-transparent" />
              <div className="relative z-10 h-full flex flex-col justify-end p-6 sm:p-8 text-white">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white mb-3">
                  <GraduationCap className="h-3.5 w-3.5" />
                  Dedicated Mentorship
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-bold leading-snug">
                  Conceptual Clarity Over Blind Memorisation
                </h3>
                <p className="mt-2 text-sm text-slate-200 max-w-xl">
                  From Shakespearean tragedy to tricky sequence-of-tenses drills, every topic is
                  taught until you can apply it independently in the exam hall.
                </p>
              </div>
            </div>

            {/* Right Stacked Cards */}
            <div className="lg:col-span-5 grid grid-cols-1 gap-5">
              <div className="relative overflow-hidden rounded-2xl border border-line bg-navy-deep group min-h-[205px]">
                <img
                  src="/images/study-group.jpg"
                  alt="Students collaborating on mock test exercises"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-[50%_25%] transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/95 via-navy-deep/40 to-transparent" />
                <div className="relative z-10 h-full flex flex-col justify-end p-6 text-white">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-light">
                    <Users className="h-3.5 w-3.5" />
                    Small Interactive Batches
                  </span>
                  <h3 className="mt-1 font-display text-xl font-bold">
                    Personal Attention &amp; Evaluated Writing
                  </h3>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-line bg-navy-deep group min-h-[205px]">
                <img
                  src="/images/books-showcase.jpg"
                  alt="Curated English literature books and annotated notebooks"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/95 via-navy-deep/45 to-transparent" />
                <div className="relative z-10 h-full flex flex-col justify-end p-6 text-white">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-light">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Exclusive Study Editions
                  </span>
                  <h3 className="mt-1 font-display text-xl font-bold">
                    Protected Digital Books — Preview First 2–3 Pages Free
                  </h3>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ 6. PUBLISHED STUDY EDITIONS (3D BOOK COVERS) ============ */}
      <section className="bg-parchment border-b border-line py-11 sm:py-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Academy Library &bull; View-Only Editions
              </p>
              <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-navy">
                Preview Our Published Course Books
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Read opening sample pages instantly in your browser. Click{' '}
                <strong>Buy Now on WhatsApp</strong> to request manual access activation in your
                student portal for the complete book.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/courses"
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-navy-soft transition-colors"
              >
                <span>View All Courses</span>
                <ArrowRight className="h-4 w-4 text-gold-light" />
              </Link>
              <Link
                to="/courses#study-materials"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:text-gold transition-colors"
              >
                <span>Study Materials</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {coursesLoading ? (
            <CardSkeletonGrid count={3} />
          ) : courses.length === 0 ? (
            <div className="rounded-xl border border-line bg-white p-10 text-center text-sm text-slate-600">
              New study editions are being prepared. Check back soon!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {courses.map((course) => (
                <article
                  key={course._id}
                  className="flex flex-col rounded-2xl border border-line bg-white p-5 card-lift"
                >
                  <CourseBookCover course={course} />

                  <div className="mt-5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-500">
                      {course.level || 'All Levels'}
                    </span>
                    <span className="rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 font-bold text-gold">
                      {course.feeLabel}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-navy leading-snug">
                    {course.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 line-clamp-2 flex-1">
                    {course.description}
                  </p>

                  <div className="mt-5 pt-4 border-t border-line flex flex-wrap gap-2">
                    {course.hasAccess ? (
                      <button
                        type="button"
                        onClick={() =>
                          setReaderState({
                            course,
                            metaUrl: `/api/courses/${course._id}/view-meta`,
                            pageUrlBase: `/api/courses/${course._id}/page`,
                          })
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
                      >
                        <Unlock className="h-3.5 w-3.5 text-gold-light" />
                        <span>Read Full Book</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setReaderState({
                              course,
                              metaUrl: `/api/courses/${course._id}/view-meta`,
                              pageUrlBase: `/api/courses/${course._id}/page`,
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-navy px-3.5 py-2.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview ({Math.min(course.previewPages, course.totalPages)}p)</span>
                        </button>
                        <WhatsAppButton
                          size="sm"
                          label="Buy Now"
                          course={course}
                          student={user}
                          className="flex-1 rounded-lg"
                        />
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ============ 6b. VIDEO COURSES & LECTURES (PUBLIC SHOWCASE) ============ */}
      {(videosLoading ||
        videoCatalog.chapters.length > 0 ||
        videoCatalog.standaloneVideos.length > 0) && (
        <section className="bg-white border-b border-line py-11 sm:py-16">
          <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                  <Film className="h-3.5 w-3.5" />
                  <span>Protected On-Site Lectures</span>
                </p>
                <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-navy">
                  Video Courses &amp; Chapters
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Watch chapter-wise video courses and standalone lectures right inside the website.
                  Free preview lectures play immediately — unlock full chapters via WhatsApp.
                </p>
              </div>
              <Link
                to="/courses#video-courses"
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-navy-soft transition-colors"
              >
                <span>View All Videos</span>
                <ArrowRight className="h-4 w-4 text-gold-light" />
              </Link>
            </div>

            <VideoCoursesSection
              chapters={videoCatalog.chapters}
              standaloneVideos={videoCatalog.standaloneVideos}
              loading={videosLoading}
              user={user}
              onPlayVideo={setVideoModal}
            />
          </div>
        </section>
      )}

      {/* ============ 7. COMPETITIVE EDGE PROMOTIONAL SPOTLIGHT ============ */}
      <section className="relative overflow-hidden bg-navy-mesh text-white py-11 sm:py-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="relative overflow-hidden rounded-2xl border-2 border-gold-light/40 shadow-2xl">
                <img
                  src="/images/competitive-prep.jpg"
                  alt="Focused aspirant preparing for competitive English exams"
                  loading="lazy"
                  className="h-[320px] sm:h-[380px] w-full object-cover object-[50%_20%]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/80 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-navy-deep/90 border border-gold/40 px-3 py-1.5 text-xs font-semibold text-gold-light">
                    Timed Mock Analysis &amp; Answer Sheets
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
              <p className="inline-flex items-center gap-2 rounded-full border border-gold-light/40 bg-white/5 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-light">
                <Award className="h-3.5 w-3.5" />
                <span>Trending Wing &bull; Admissions Open</span>
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-white">
                {SITE.competitiveBrand}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-200">
                Preparing for government or banking exams? Master objective accuracy, error
                spotting, cloze tests, root vocabulary, and high-scoring descriptive précis through
                systematic classes and weekly Sunday mock rankings.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {COMPETITIVE_EXAMS.map((exam) => (
                  <span
                    key={exam.name}
                    className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    {exam.name}
                  </span>
                ))}
              </div>

              <div className="pt-3 flex flex-wrap gap-3">
                <Link
                  to="/programmes#competitive-edge"
                  className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-3 text-sm font-semibold text-white hover:bg-[#996f22] transition-colors"
                >
                  <span>Explore Competitive Wing</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <WhatsAppButton
                  size="lg"
                  label="Ask Batch Timings"
                  message="Hello Sir/Ma'am, I want details about THE CONCEPT – COMPETITIVE EDGE batch timings and fees."
                  className="rounded-lg"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ 8. STUDENT VOICES & SUCCESS CELEBRATION ============ */}
      <section className="bg-paper py-11 sm:py-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 space-y-8 sm:space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                Results &amp; Student Voices
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-navy leading-tight">
                Consistent Effort. Proud Outcomes.
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Hear from students who built real analytical confidence in English Language,
                Literature, and competitive mock examinations at our Medinipur centre.
              </p>
              <Link
                to="/mock-tests#achievements"
                className="inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-navy hover:text-gold transition-colors"
              >
                <span>View Results &amp; Mock Toppers</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-line shadow-lg">
                <img
                  src="/images/toppers-celebration.jpg"
                  alt="Smiling successful students holding books after examination results"
                  loading="lazy"
                  className="h-[260px] sm:h-[310px] w-full object-cover object-[50%_22%]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STUDENT_TESTIMONIALS.map((t) => (
              <article
                key={t.name}
                className="flex flex-col rounded-2xl border border-line bg-white p-6 card-lift"
              >
                <div className="flex items-center justify-between gap-2 mb-4">
                  <Quote className="h-7 w-7 text-gold/60" />
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold text-gold">
                    {t.badge}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-700 italic flex-1">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="mt-5 pt-4 border-t border-line">
                  <p className="font-display text-sm font-bold text-navy">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.meta}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ 9. LIVE NOTICE BOARD + ADMISSION CALLOUT ============ */}
      <section className="bg-white border-t border-line py-11 sm:py-16">
        <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Live Announcements */}
          <div className="lg:col-span-7">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                  Live Updates
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
                  Academy Notice Board
                </h2>
              </div>
              <Link
                to="/announcements"
                className="text-sm font-semibold text-navy hover:text-gold inline-flex items-center gap-1"
              >
                <span>All notices</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {annLoading ? (
              <ListSkeleton rows={3} />
            ) : announcements.length === 0 ? (
              <div className="rounded-xl border border-line bg-paper p-6 text-sm text-slate-600">
                No notices posted yet.
              </div>
            ) : (
              <div className="space-y-3.5">
                {announcements.map((a) => (
                  <article
                    key={a._id}
                    className={`rounded-xl border p-5 transition-colors hover:border-gold ${
                      a.pinned ? 'border-gold/70 bg-amber-50/40' : 'border-line bg-paper'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white border border-line px-2.5 py-0.5 font-semibold text-navy">
                        <Bell className="h-3 w-3 text-gold" />
                        {a.category}
                      </span>
                      <span className="text-slate-500">
                        {a.dateLabel || formatDate(a.createdAt)}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-navy">{a.title}</h3>
                    <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600 line-clamp-2">
                      {a.content}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* 3-Step High-Conversion Admission Box */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-navy-mesh text-white p-7 sm:p-8 border-2 border-gold/40 shadow-xl space-y-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-light">
                  Join Session 2026–27
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold leading-snug">
                  Ready to Elevate Your English Score?
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-slate-300">
                  Simple, personal admission directly with the teacher — no payment gateway, no
                  hidden charges.
                </p>
              </div>

              <ol className="space-y-4 text-sm">
                {[
                  {
                    n: '1',
                    title: 'Choose Your Batch or PDF Book',
                    desc: 'Preview opening pages free or browse our 10 board & competitive courses.',
                  },
                  {
                    n: '2',
                    title: 'Message on WhatsApp',
                    desc: `Confirm batch timing & fee manually with the academy at ${settings.phoneDisplay}.`,
                  },
                  {
                    n: '3',
                    title: 'Unlock Your Student Portal',
                    desc: 'Log in with Email + Password to read unlocked books & Sunday mock tests.',
                  },
                ].map((step) => (
                  <li key={step.n} className="flex gap-3.5 items-start">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold text-xs font-bold text-white">
                      {step.n}
                    </span>
                    <div>
                      <p className="font-semibold text-white">{step.title}</p>
                      <p className="text-xs text-slate-300 mt-0.5">{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="space-y-2.5 pt-2">
                <a
                  href={counsellingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-wa px-5 py-3 text-sm font-semibold text-white hover:bg-[#146340] transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Enquire on WhatsApp Now</span>
                </a>
                <Link
                  to="/admissions"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  <BookOpen className="h-4 w-4 text-gold-light" />
                  <span>View Admission Details &amp; Form</span>
                </Link>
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

      <VideoPlayerModal
        isOpen={Boolean(videoModal)}
        videoId={videoModal?.id}
        initialTitle={videoModal?.title || ''}
        onClose={() => setVideoModal(null)}
      />
    </>
  );
}
