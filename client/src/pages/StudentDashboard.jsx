import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  ClipboardCheck,
  Eye,
  FileQuestion,
  FileText,
  Film,
  Layers,
  LayoutDashboard,
  Link2,
  Lock,
  MessageCircle,
  Pin,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Unlock,
  User,
} from 'lucide-react';
import Seo from '../components/Seo.jsx';
import DashboardShell from '../components/DashboardShell.jsx';
import CourseBookCover from '../components/CourseBookCover.jsx';
import IncludedMaterialsList from '../components/IncludedMaterialsList.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import VideoCoursesSection from '../components/VideoCoursesSection.jsx';
import VideoPlayerModal from '../components/VideoPlayerModal.jsx';
import StudentOnlineTestsTab from '../components/StudentOnlineTestsTab.jsx';
import StudentAttendanceTab from '../components/StudentAttendanceTab.jsx';
import { CardSkeletonGrid, ListSkeleton } from '../components/Skeletons.jsx';
import { apiRequest, formatDate } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { buildWhatsAppUrl } from '../config/site.js';

export default function StudentDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState('overview'); // 'overview' | 'courses' | 'materials' | 'online-tests' | 'tests' | 'attendance' | 'announcements' | 'profile'
  const [courses, setCourses] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [videoCatalog, setVideoCatalog] = useState({ chapters: [], standaloneVideos: [] });
  const [videoModal, setVideoModal] = useState(null);
  const [onlineTests, setOnlineTests] = useState([]);
  const [attendance, setAttendance] = useState(null);
  const [tests, setTests] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [readerState, setReaderState] = useState(null);

  const [courseFilter, setCourseFilter] = useState('all'); // 'all' | 'unlocked' | 'locked'
  const [courseQuery, setCourseQuery] = useState('');
  const [annCategory, setAnnCategory] = useState('All');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cData, mData, vData, otData, attData, tData, aData] = await Promise.all([
        apiRequest('/courses'),
        apiRequest('/materials'),
        apiRequest('/videos/catalog'),
        apiRequest('/online-tests/my'),
        apiRequest('/admin/my-attendance'),
        apiRequest('/tests'),
        apiRequest('/announcements?limit=50'),
      ]);
      setCourses(cData.courses || []);
      setMaterials(mData.materials || []);
      setVideoCatalog({
        chapters: vData.chapters || [],
        standaloneVideos: vData.standaloneVideos || [],
      });
      setOnlineTests(otData.tests || []);
      setAttendance(attData || null);
      setTests(tData.tests || []);
      setAnnouncements(aData.announcements || []);
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const unlockedCourses = useMemo(() => courses.filter((c) => c.hasAccess), [courses]);
  const lockedCourses = useMemo(() => courses.filter((c) => !c.hasAccess), [courses]);

  const filteredCourses = useMemo(() => {
    const base =
      courseFilter === 'unlocked'
        ? unlockedCourses
        : courseFilter === 'locked'
          ? lockedCourses
          : courses;
    const q = courseQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.board || '').toLowerCase().includes(q) ||
        (c.level || '').toLowerCase().includes(q)
    );
  }, [courses, unlockedCourses, lockedCourses, courseFilter, courseQuery]);

  const myMatchedTests = useMemo(() => tests.filter((t) => Boolean(t.myResult)), [tests]);
  const bestPercentage = useMemo(() => {
    if (!myMatchedTests.length) return null;
    return Math.max(
      ...myMatchedTests.map((t) =>
        t.totalMarks > 0 ? Math.round((t.myResult.marks / t.totalMarks) * 100) : 0
      )
    );
  }, [myMatchedTests]);

  const filteredAnnouncements = useMemo(() => {
    if (annCategory === 'All') return announcements;
    return announcements.filter((a) => a.category === annCategory);
  }, [announcements, annCategory]);

  const publishedOnlineTests = useMemo(
    () => onlineTests.filter((t) => t.myStatus === 'published' && t.publishedResult),
    [onlineTests]
  );
  const submittedOnlineCount = useMemo(
    () => onlineTests.filter((t) => t.myStatus === 'submitted' || t.myStatus === 'published').length,
    [onlineTests]
  );
  const liveOrUpcomingTest = useMemo(
    () =>
      onlineTests.find(
        (t) =>
          t.myStatus === 'available' ||
          t.myStatus === 'in_progress' ||
          t.myStatus === 'upcoming'
      ) || null,
    [onlineTests]
  );
  const avgOnlinePercent = useMemo(() => {
    if (!publishedOnlineTests.length) return bestPercentage;
    const sum = publishedOnlineTests.reduce(
      (acc, t) => acc + (t.publishedResult.percentage || 0),
      0
    );
    return Math.round(sum / publishedOnlineTests.length);
  }, [publishedOnlineTests, bestPercentage]);

  const navItems = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      description: 'Home & overall progress',
    },
    {
      id: 'courses',
      label: 'My Library',
      icon: BookOpen,
      badge: courses.length,
      description: `${unlockedCourses.length} unlocked`,
    },
    {
      id: 'materials',
      label: 'Study Materials',
      icon: Layers,
      badge: materials.length,
      description: `${materials.filter((m) => m.hasAccess).length} accessible`,
    },
    {
      id: 'videos',
      label: 'Video Courses',
      icon: Film,
      badge: videoCatalog.chapters.length + videoCatalog.standaloneVideos.length,
      description: 'Protected video lectures',
    },
    {
      id: 'online-tests',
      label: 'Live Online Tests',
      icon: FileQuestion,
      badge: onlineTests.length,
      description: 'Timed tests & results',
    },
    {
      id: 'tests',
      label: 'PDF Mock Tests',
      icon: ClipboardCheck,
      badge: tests.length,
      description: 'Papers & marks',
    },
    {
      id: 'attendance',
      label: 'Attendance',
      icon: Calendar,
      badge:
        attendance?.summary?.percentage !== null && attendance?.summary?.percentage !== undefined
          ? `${attendance.summary.percentage}%`
          : undefined,
      description: 'Daily roll call log',
    },
    {
      id: 'announcements',
      label: 'Notices',
      icon: Bell,
      badge: announcements.length,
      description: 'Updates & schedules',
    },
    {
      id: 'profile',
      label: 'My Profile',
      icon: User,
      description: 'Account details',
    },
  ];

  const headerMeta = {
    overview: {
      title: `Welcome back, ${user?.name?.split(' ')[0] || 'Student'}`,
      subtitle: 'Your personal academic desk at THE CONCEPT',
    },
    courses: {
      title: 'My Library & Course Books',
      subtitle: 'Read unlocked editions or preview sample pages before buying via WhatsApp',
    },
    materials: {
      title: 'Study Materials',
      subtitle: 'Free and unlocked standalone or course-linked notes and worksheets',
    },
    videos: {
      title: 'Video Courses & Lectures',
      subtitle: 'Watch chapter-wise video courses & standalone lectures directly on the site',
    },
    'online-tests': {
      title: 'Live Online Timed Tests',
      subtitle: 'Attempt scheduled tests and view published marks & teacher feedback',
    },
    tests: {
      title: 'PDF Mock Tests & Performance',
      subtitle: 'View question papers, answer sheets, and published class rankings',
    },
    attendance: {
      title: 'My Attendance Record',
      subtitle: 'Track your daily class attendance and overall percentage',
    },
    announcements: {
      title: 'Academy Notice Board',
      subtitle: 'Latest exam schedules, batch notices, and updates',
    },
    profile: {
      title: 'My Student Profile',
      subtitle: 'Registered email ID for course access activation',
    },
  }[tab];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  function openCourse(course) {
    setReaderState({
      title: course.title,
      metaUrl: `/api/courses/${course._id}/view-meta`,
      pageUrlBase: `/api/courses/${course._id}/page`,
      course,
    });
  }

  const supportWhatsAppUrl = buildWhatsAppUrl(
    `Hello Sir/Ma'am, I am ${user?.name} (${user?.email}). I need assistance with my student portal at THE CONCEPT.`
  );

  return (
    <>
      <Seo title="Student Dashboard" />
      <DashboardShell
        portalLabel="Student Workspace"
        navItems={navItems}
        activeId={tab}
        onSelect={setTab}
        headerTitle={headerMeta.title}
        headerSubtitle={headerMeta.subtitle}
        user={user}
        onLogout={handleLogout}
        headerActions={
          <a
            href={supportWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-wa px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#146340] transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Message Teacher</span>
          </a>
        }
      >
        {/* ================= OVERVIEW ================= */}
        {tab === 'overview' && (
          <div className="space-y-6 animate-fade-in">
            {/* Editorial Welcome Hero Card */}
            <div className="relative overflow-hidden rounded-2xl bg-navy-mesh text-white p-6 sm:p-8 shadow-lg border border-gold/30">
              <img
                src="/images/hero-academy.jpg"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover object-center opacity-15"
              />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
                <div className="max-w-xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-gold-light/35 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-light">
                    <Sparkles className="h-3 w-3" />
                    {user?.board || 'Academic'} {user?.studentClass ? `• ${user.studentClass}` : 'Portal'}
                  </span>
                  <h2 className="mt-3 font-display text-2xl sm:text-3xl font-bold leading-tight">
                    Good to see you, {user?.name}
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
                    Access your unlocked course books, preview upcoming editions free, and review
                    Sunday mock test papers and answer sheets all in one place.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTab('courses')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#996f22] transition-colors"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Open My Library</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('tests')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                    >
                      <ClipboardCheck className="h-4 w-4 text-gold-light" />
                      <span>View Mock Tests</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-white/15 bg-black/25 backdrop-blur-sm p-4 text-xs space-y-1.5 min-w-[230px]">
                  <p className="text-[10px] uppercase tracking-wider text-gold-light font-semibold">
                    Access Email ID
                  </p>
                  <p className="font-semibold text-white break-all">{user?.email}</p>
                  <p className="text-[11px] text-slate-300 pt-1">
                    Share this email with the teacher after offline payment to unlock books.
                  </p>
                </div>
              </div>
            </div>

            {/* 4 Progress KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'Unlocked Courses',
                  value: loading ? '—' : unlockedCourses.length,
                  sub: `${materials.filter((m) => m.hasAccess).length} materials open`,
                  icon: Unlock,
                  tone: 'bg-emerald-50 text-emerald-wa',
                },
                {
                  label: 'Online Tests Done',
                  value: loading ? '—' : `${submittedOnlineCount} / ${onlineTests.length}`,
                  sub: `${publishedOnlineTests.length} marks published`,
                  icon: FileQuestion,
                  tone: 'bg-navy/8 text-navy',
                },
                {
                  label: 'Average Score',
                  value: loading ? '—' : avgOnlinePercent !== null ? `${avgOnlinePercent}%` : '—',
                  sub: publishedOnlineTests.length
                    ? `Across ${publishedOnlineTests.length} published test(s)`
                    : myMatchedTests.length
                      ? `${myMatchedTests.length} PDF test(s) matched`
                      : 'Awaiting published marks',
                  icon: Trophy,
                  tone: 'bg-amber-50 text-gold',
                },
                {
                  label: 'Attendance Rate',
                  value:
                    loading
                      ? '—'
                      : attendance?.summary?.percentage !== null && attendance?.summary?.percentage !== undefined
                        ? `${attendance.summary.percentage}%`
                        : '—',
                  sub: attendance?.summary?.total
                    ? `${attendance.summary.present + attendance.summary.late} of ${attendance.summary.total} classes`
                    : 'No attendance marked yet',
                  icon: Calendar,
                  tone: 'bg-rose-50 text-burgundy',
                },
              ].map(({ label, value, sub, icon: Icon, tone }) => (
                <div
                  key={label}
                  className="rounded-2xl border border-line bg-white p-5 flex items-start justify-between gap-3 card-lift"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500">{label}</p>
                    <p className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-navy tabular-nums">
                      {value}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">{sub}</p>
                  </div>
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              ))}
            </div>

            {/* Live / Upcoming Online Test Banner */}
            {liveOrUpcomingTest && (
              <div className="rounded-2xl border-2 border-gold bg-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-gold-light">
                    <FileQuestion className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-gold">
                      {liveOrUpcomingTest.myStatus === 'available' || liveOrUpcomingTest.myStatus === 'in_progress'
                        ? 'Live Online Test Ready'
                        : 'Upcoming Scheduled Test'}
                    </p>
                    <p className="font-display text-base font-bold text-navy">
                      {liveOrUpcomingTest.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      Starts {new Date(liveOrUpcomingTest.startTime).toLocaleString('en-IN')} &bull;{' '}
                      {liveOrUpcomingTest.durationMinutes} min &bull; {liveOrUpcomingTest.totalMarks} marks
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('online-tests')}
                  className="rounded-lg bg-emerald-wa px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#146340]"
                >
                  {liveOrUpcomingTest.myStatus === 'available' || liveOrUpcomingTest.myStatus === 'in_progress'
                    ? 'Open & Attempt Test'
                    : 'View Countdown'}
                </button>
              </div>
            )}

            {/* Bottom Split: Continue Reading + Latest Notice */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-8 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-navy">
                    {unlockedCourses.length > 0 ? 'Continue Reading' : 'Recommended Previews'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('courses')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-gold"
                  >
                    <span>See all</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {loading ? (
                  <CardSkeletonGrid count={2} cols="md:grid-cols-2" />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {(unlockedCourses.length > 0 ? unlockedCourses : courses)
                      .slice(0, 2)
                      .map((course) => (
                        <div
                          key={course._id}
                          className="rounded-2xl border border-line bg-white p-4 flex flex-col gap-3 card-lift"
                        >
                          <CourseBookCover course={course} compact />
                          <p className="text-xs text-slate-600 line-clamp-2 flex-1">
                            {course.description}
                          </p>
                          <div className="flex gap-2">
                            {course.hasAccess ? (
                              <button
                                type="button"
                                onClick={() => openCourse(course)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-white hover:bg-navy-soft"
                              >
                                <Unlock className="h-3.5 w-3.5 text-gold-light" />
                                <span>Open Full Book</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openCourse(course)}
                                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-navy px-3 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Preview</span>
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
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Latest Notices Sidebar */}
              <div className="xl:col-span-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-navy">Recent Notices</h3>
                  <button
                    type="button"
                    onClick={() => setTab('announcements')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-gold"
                  >
                    <span>All</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="rounded-2xl border border-line bg-white divide-y divide-line overflow-hidden">
                  {loading ? (
                    <div className="p-4">
                      <ListSkeleton rows={2} />
                    </div>
                  ) : announcements.length === 0 ? (
                    <p className="p-5 text-xs text-slate-500">No notices published yet.</p>
                  ) : (
                    announcements.slice(0, 3).map((a) => (
                      <div key={a._id} className="p-4 hover:bg-parchment/40 transition-colors">
                        <div className="flex items-center justify-between gap-2 text-[10px] mb-1">
                          <span className="rounded-full bg-parchment px-2 py-0.5 font-semibold text-navy">
                            {a.category}
                          </span>
                          <span className="text-slate-400">
                            {a.dateLabel || formatDate(a.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-navy leading-snug">{a.title}</p>
                        <p className="mt-1 text-[11px] text-slate-500 line-clamp-2">{a.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= MY LIBRARY ================= */}
        {tab === 'courses' && (
          <div className="space-y-6 animate-fade-in">
            {/* Search & Filter Toolbar */}
            <div className="rounded-2xl border border-line bg-white p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5 rounded-xl bg-parchment p-1">
                {[
                  { id: 'all', label: `All (${courses.length})` },
                  { id: 'unlocked', label: `Unlocked (${unlockedCourses.length})` },
                  { id: 'locked', label: `Available (${lockedCourses.length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCourseFilter(f.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                      courseFilter === f.id
                        ? 'bg-white text-navy shadow-sm'
                        : 'text-slate-600 hover:text-navy'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={courseQuery}
                  onChange={(e) => setCourseQuery(e.target.value)}
                  placeholder="Search title, board, or class..."
                  className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
                />
              </div>
            </div>

            {loading ? (
              <CardSkeletonGrid count={3} />
            ) : filteredCourses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center">
                <BookOpen className="mx-auto h-9 w-9 text-slate-300 mb-3" />
                <p className="font-display text-base font-bold text-navy">No courses match</p>
                <p className="text-xs text-slate-500 mt-1">
                  {courseFilter === 'unlocked'
                    ? `No full courses granted to ${user?.email} yet. Browse available books and message on WhatsApp to unlock.`
                    : 'Try clearing your search or switching filters.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filteredCourses.map((course) => (
                  <article
                    key={course._id}
                    className={`flex flex-col rounded-2xl border bg-white p-4 card-lift ${
                      course.hasAccess ? 'border-emerald-wa/40' : 'border-line'
                    }`}
                  >
                    <CourseBookCover course={course} compact />
                    <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          course.hasAccess
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-parchment text-slate-700'
                        }`}
                      >
                        {course.hasAccess ? (
                          <Unlock className="h-3 w-3" />
                        ) : (
                          <Lock className="h-3 w-3 text-gold" />
                        )}
                        {course.hasAccess ? 'Unlocked' : 'Preview Only'}
                      </span>
                      <span className="font-bold text-gold">{course.feeLabel}</span>
                    </div>
                    <p className="mt-2.5 text-xs text-slate-600 line-clamp-2 flex-1">
                      {course.description}
                    </p>
                    <IncludedMaterialsList materials={course.studyMaterials} compact />
                    <div className="mt-4 pt-3 border-t border-line flex flex-wrap gap-2">
                      {course.hasAccess ? (
                        <button
                          type="button"
                          onClick={() => openCourse(course)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
                        >
                          <FileText className="h-3.5 w-3.5 text-gold-light" />
                          <span>Read Full Edition ({course.totalPages}p)</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openCourse(course)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-navy px-3.5 py-2.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>
                              Preview ({Math.min(course.previewPages, course.totalPages)}p)
                            </span>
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

            <div className="rounded-xl border border-gold/40 bg-amber-50/60 px-4 py-3 text-xs text-slate-700 flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-gold shrink-0" />
              <span>
                Unlocked books open cleanly with all pages inside your browser reader.
                Preview-only books show the opening sample pages until unlocked.
              </span>
            </div>
          </div>
        )}

        {/* ================= STUDY MATERIALS ================= */}
        {tab === 'materials' && (
          <div className="space-y-6 animate-fade-in">
            {loading ? (
              <CardSkeletonGrid count={3} />
            ) : materials.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line bg-white p-12 text-center">
                <Layers className="mx-auto h-9 w-9 text-slate-300 mb-3" />
                <p className="font-display text-base font-bold text-navy">No study materials yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Free notes, worksheets, and paid study packs published by the academy will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {materials.map((m) => (
                  <article
                    key={m._id}
                    className={`flex flex-col rounded-2xl border bg-white overflow-hidden p-5 card-lift ${
                      m.hasAccess ? 'border-emerald-wa/40' : 'border-line'
                    }`}
                  >
                    {m.thumbnailUrl && (
                      <div className="-mx-5 -mt-5 mb-4 aspect-[16/9] overflow-hidden bg-navy-deep border-b border-line">
                        <img
                          src={m.thumbnailUrl}
                          alt={m.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="rounded-full bg-parchment px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                        {m.board}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          m.isFree || m.hasAccess
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-gold border border-amber-200'
                        }`}
                      >
                        {m.isFree ? (
                          <>
                            <Sparkles className="h-3 w-3" /> Free
                          </>
                        ) : m.hasAccess ? (
                          <>
                            <Unlock className="h-3 w-3" /> Unlocked
                          </>
                        ) : (
                          m.feeLabel || 'Paid'
                        )}
                      </span>
                    </div>

                    <h3 className="mt-3 font-display text-base font-bold text-navy leading-snug">
                      {m.title}
                    </h3>
                    {m.linkedToCourse && m.course && (
                      <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-navy/80">
                        <Link2 className="h-3.5 w-3.5 text-gold shrink-0" />
                        <span className="truncate">Included in: {m.course.title}</span>
                      </p>
                    )}
                    <p className="mt-2 text-xs text-slate-600 line-clamp-3 flex-1">
                      {m.description || 'Study material prepared by THE CONCEPT Academy.'}
                    </p>

                    <div className="mt-4 pt-3 border-t border-line flex flex-wrap gap-2">
                      {m.isFree || m.hasAccess ? (
                        <button
                          type="button"
                          onClick={() =>
                            setReaderState({
                              title: m.title,
                              metaUrl: `/api/materials/${m._id}/view-meta`,
                              course: {
                                title: m.title,
                                board: m.board,
                                level: m.level,
                                feeLabel: m.feeLabel,
                                totalPages: m.totalPages,
                              },
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
                        >
                          <FileText className="h-3.5 w-3.5 text-gold-light" />
                          <span>Read PDF ({m.totalPages}p)</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setReaderState({
                                title: m.title,
                                metaUrl: `/api/materials/${m._id}/view-meta`,
                                course: {
                                  title: m.title,
                                  board: m.board,
                                  level: m.level,
                                  feeLabel: m.feeLabel,
                                  totalPages: m.totalPages,
                                },
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-navy px-3.5 py-2.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Preview ({Math.min(m.previewPages || 2, m.totalPages || 1)}p)</span>
                          </button>
                          <WhatsAppButton
                            size="sm"
                            label="Buy Now"
                            course={{
                              title: `[Study Material] ${m.title}`,
                              board: m.board,
                              level: m.level,
                              feeLabel: m.feeLabel,
                            }}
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
        )}

        {/* ================= VIDEO COURSES ================= */}
        {tab === 'videos' && (
          <div className="animate-fade-in">
            <VideoCoursesSection
              chapters={videoCatalog.chapters}
              standaloneVideos={videoCatalog.standaloneVideos}
              loading={loading}
              user={user}
              onPlayVideo={setVideoModal}
            />
          </div>
        )}

        {/* ================= LIVE ONLINE TIMED TESTS ================= */}
        {tab === 'online-tests' && (
          <StudentOnlineTestsTab
            tests={onlineTests}
            loading={loading}
            userEmail={user?.email || ''}
            onRefresh={loadAll}
          />
        )}

        {/* ================= ATTENDANCE ================= */}
        {tab === 'attendance' && (
          <StudentAttendanceTab attendance={attendance} loading={loading} />
        )}

        {/* ================= MOCK TESTS ================= */}
        {tab === 'tests' && (
          <div className="space-y-6 animate-fade-in">
            {loading ? (
              <ListSkeleton rows={3} />
            ) : tests.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-12 text-center text-sm text-slate-500">
                No weekly mock tests published yet.
              </div>
            ) : (
              tests.map((test) => {
                const myPct =
                  test.myResult && test.totalMarks > 0
                    ? Math.round((test.myResult.marks / test.totalMarks) * 100)
                    : null;
                return (
                  <article
                    key={test._id}
                    className="rounded-2xl border border-line bg-white overflow-hidden shadow-sm"
                  >
                    <div className="bg-gradient-to-r from-navy-deep to-navy px-5 sm:px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1.5">
                          <span className="rounded-full bg-gold/25 border border-gold-light/40 px-2.5 py-0.5 font-semibold text-gold-light">
                            {test.board}
                          </span>
                          <span className="text-slate-300">{formatDate(test.testDate)}</span>
                          <span className="text-slate-300">&bull; Full Marks: {test.totalMarks}</span>
                        </div>
                        <h3 className="font-display text-lg sm:text-xl font-bold">{test.title}</h3>
                        {test.description && (
                          <p className="mt-1 text-xs text-slate-300">{test.description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {test.hasQuestionPdf && (
                          <button
                            type="button"
                            onClick={() =>
                              setReaderState({
                                title: `${test.title} — Question Paper`,
                                metaUrl: `/api/tests/${test._id}/meta/question`,
                                pageUrlBase: `/api/tests/${test._id}/page/question`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#996f22] transition-colors"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>View Question Paper</span>
                          </button>
                        )}
                        {test.hasAnswerPdf && (
                          <button
                            type="button"
                            onClick={() =>
                              setReaderState({
                                title: `${test.title} — Answer Sheet`,
                                metaUrl: `/api/tests/${test._id}/meta/answer`,
                                pageUrlBase: `/api/tests/${test._id}/page/answer`,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                          >
                            <FileText className="h-3.5 w-3.5 text-gold-light" />
                            <span>View Answer Sheet</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick Test Metrics Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-line bg-paper border-b border-line text-xs">
                      <div className="p-3.5">
                        <span className="text-slate-500 block">Participants</span>
                        <span className="font-bold text-navy text-sm tabular-nums">
                          {test.stats?.participants || 0}
                        </span>
                      </div>
                      <div className="p-3.5">
                        <span className="text-slate-500 block">Highest Score</span>
                        <span className="font-bold text-navy text-sm tabular-nums">
                          {test.stats?.highest !== null
                            ? `${test.stats.highest} / ${test.totalMarks}`
                            : '—'}
                        </span>
                      </div>
                      <div className="p-3.5">
                        <span className="text-slate-500 block">Class Average</span>
                        <span className="font-bold text-navy text-sm tabular-nums">
                          {test.stats?.average ?? '—'}
                        </span>
                      </div>
                      <div className={`p-3.5 ${test.myResult ? 'bg-emerald-50' : ''}`}>
                        <span className="text-slate-500 block">Your Score</span>
                        <span
                          className={`font-bold text-sm tabular-nums ${
                            test.myResult ? 'text-emerald-wa' : 'text-slate-400'
                          }`}
                        >
                          {test.myResult
                            ? `${test.myResult.marks} / ${test.totalMarks} (${myPct}%)`
                            : 'Not matched'}
                        </span>
                      </div>
                    </div>

                    {test.results.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-white text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-line">
                            <tr>
                              <th className="px-5 py-3">Rank</th>
                              <th className="px-5 py-3">Student</th>
                              <th className="px-5 py-3 w-52">Score</th>
                              <th className="px-5 py-3">Remarks</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {test.results.map((r, i) => {
                              const pct =
                                test.totalMarks > 0
                                  ? Math.min(100, Math.round((r.marks / test.totalMarks) * 100))
                                  : 0;
                              const isMe =
                                test.myResult &&
                                r.studentName.toLowerCase() ===
                                  test.myResult.studentName.toLowerCase() &&
                                r.marks === test.myResult.marks;
                              return (
                                <tr
                                  key={`${r.studentName}-${i}`}
                                  className={isMe ? 'bg-emerald-50/70' : 'hover:bg-parchment/30'}
                                >
                                  <td className="px-5 py-3 tabular-nums font-semibold">
                                    {i === 0 ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900">
                                        <Trophy className="h-3 w-3 text-gold" /> 1st
                                      </span>
                                    ) : (
                                      <span className="text-slate-500">#{i + 1}</span>
                                    )}
                                  </td>
                                  <td className="px-5 py-3 font-semibold text-navy">
                                    {r.studentName}
                                    {isMe && (
                                      <span className="ml-2 rounded-full bg-emerald-wa px-2 py-0.5 text-[10px] font-bold text-white">
                                        You
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-5 py-3">
                                    <div className="flex items-center gap-2.5">
                                      <div className="flex-1 h-2 rounded-full bg-parchment overflow-hidden">
                                        <div
                                          className={`h-full rounded-full ${
                                            isMe
                                              ? 'bg-emerald-wa'
                                              : i === 0
                                                ? 'bg-gold'
                                                : 'bg-navy'
                                          }`}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                      <span className="text-xs font-bold tabular-nums text-navy w-16 text-right">
                                        {r.marks}/{test.totalMarks}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-5 py-3 text-xs text-slate-600">
                                    {r.remarks || '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* ================= ANNOUNCEMENTS ================= */}
        {tab === 'announcements' && (
          <div className="space-y-5 animate-fade-in">
            <div className="flex flex-wrap gap-2">
              {['All', 'Notice', 'Admission', 'Exam Update', 'Schedule', 'Result', 'Holiday'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAnnCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                      annCategory === cat
                        ? 'bg-navy text-white border-navy'
                        : 'bg-white text-slate-700 border-line hover:border-navy/40'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            {loading ? (
              <ListSkeleton rows={4} />
            ) : filteredAnnouncements.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-10 text-center text-sm text-slate-500">
                No announcements found.
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredAnnouncements.map((a) => (
                  <article
                    key={a._id}
                    className={`rounded-2xl border bg-white p-5 sm:p-6 shadow-sm ${
                      a.pinned ? 'border-l-4 border-l-gold border-line' : 'border-line'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-parchment px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                          {a.category}
                        </span>
                        {a.pinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <Pin className="h-3 w-3" /> Pinned
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400">
                        {a.dateLabel ? `${a.dateLabel} • ` : ''}
                        {formatDate(a.createdAt)}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-navy">{a.title}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {a.content}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= PROFILE ================= */}
        {tab === 'profile' && (
          <div className="max-w-3xl space-y-6 animate-fade-in">
            <div className="rounded-2xl border border-line bg-white overflow-hidden shadow-sm">
              <div className="h-24 bg-navy-mesh relative border-b-2 border-gold" />
              <div className="px-6 sm:px-8 pb-8 -mt-10 relative">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                  <div className="flex items-end gap-4">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-gold to-[#86611c] text-2xl font-bold text-white border-4 border-white shadow-lg">
                      {(user?.name || 'S').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="pb-1">
                      <h2 className="font-display text-xl font-bold text-navy">{user?.name}</h2>
                      <p className="text-xs text-slate-500">{user?.email}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                    Email Verified Student
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  {[
                    { label: 'Board / Track', value: user?.board || 'Not specified' },
                    { label: 'Class / Level', value: user?.studentClass || 'Not specified' },
                    { label: 'Phone Number', value: user?.phone || 'Not provided' },
                    {
                      label: 'Unlocked Course Books',
                      value: `${unlockedCourses.length} of ${courses.length} unlocked`,
                    },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl bg-paper p-4 border border-line">
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {item.label}
                      </dt>
                      <dd className="mt-1 font-semibold text-navy">{item.value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-6 rounded-xl border border-gold/40 bg-parchment p-5 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-slate-700 max-w-md leading-relaxed">
                    Want to unlock another book or confirm offline fee status? Share your
                    registered email (<strong>{user?.email}</strong>) directly on WhatsApp.
                  </p>
                  <WhatsAppButton
                    size="sm"
                    label="WhatsApp Teacher"
                    message={`Hello Sir/Ma'am, I am ${user?.name} (${user?.email}). I have a question regarding my course access / fee status at THE CONCEPT.`}
                    className="rounded-lg"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </DashboardShell>

      <PdfReaderModal
        isOpen={Boolean(readerState)}
        onClose={() => setReaderState(null)}
        title={readerState?.title || ''}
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
