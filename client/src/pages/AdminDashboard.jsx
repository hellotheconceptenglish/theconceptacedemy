import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileQuestion,
  Film,
  IndianRupee,
  KeyRound,
  Layers,
  LayoutDashboard,
  Phone,
  RefreshCw,
  Search,
  Settings,
} from 'lucide-react';
import Seo from '../components/Seo.jsx';
import DashboardShell from '../components/DashboardShell.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import VideoPlayerModal from '../components/VideoPlayerModal.jsx';
import { Toast } from '../components/admin/AdminUi.jsx';
import AdminCommandPalette from '../components/admin/AdminCommandPalette.jsx';
import AdminGrantDrawer from '../components/admin/AdminGrantDrawer.jsx';
import AdminOverviewTab from '../components/admin/AdminOverviewTab.jsx';
import AdminAnnouncementsTab from '../components/admin/AdminAnnouncementsTab.jsx';
import AdminCoursesTab from '../components/admin/AdminCoursesTab.jsx';
import AdminMaterialsTab from '../components/admin/AdminMaterialsTab.jsx';
import AdminVideosTab from '../components/admin/AdminVideosTab.jsx';
import AdminPdfTestsTab from '../components/admin/AdminPdfTestsTab.jsx';
import AdminOnlineTestsTab from '../components/admin/AdminOnlineTestsTab.jsx';
import AdminStudentsTab from '../components/admin/AdminStudentsTab.jsx';
import AdminAttendanceTab from '../components/admin/AdminAttendanceTab.jsx';
import AdminContactTab from '../components/admin/AdminContactTab.jsx';
import AdminSettingsTab from '../components/admin/AdminSettingsTab.jsx';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview');
  const [toast, setToast] = useState(null);
  const [readerState, setReaderState] = useState(null);
  const [videoModal, setVideoModal] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Shared Grant Drawer state
  const [grantDrawer, setGrantDrawer] = useState({
    open: false,
    email: '',
    target: '',
  });

  // Trigger signals so Quick Actions / Command Palette open target drawer or builder directly
  const [signals, setSignals] = useState({
    course: 0,
    material: 0,
    video: 0,
    announcement: 0,
    pdfTest: 0,
    onlineTest: 0,
  });

  // Core data stores
  const [announcements, setAnnouncements] = useState([]);
  const [annLoading, setAnnLoading] = useState(true);

  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);

  const [materials, setMaterials] = useState([]);
  const [materialGrants, setMaterialGrants] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(true);

  const [videoData, setVideoData] = useState({ chapters: [], videos: [], grants: [], config: {} });
  const [videosLoading, setVideosLoading] = useState(true);

  const [tests, setTests] = useState([]);
  const [testsLoading, setTestsLoading] = useState(true);

  const [onlineTests, setOnlineTests] = useState([]);
  const [onlineTestsLoading, setOnlineTestsLoading] = useState(true);

  const [studentsRevenue, setStudentsRevenue] = useState(null);
  const [studentsLoading, setStudentsLoading] = useState(true);

  const [attendanceHistory, setAttendanceHistory] = useState([]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadAnnouncements = useCallback(async () => {
    setAnnLoading(true);
    try {
      const d = await apiRequest('/announcements?limit=100');
      setAnnouncements(d.announcements || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAnnLoading(false);
    }
  }, [showToast]);

  const loadCourses = useCallback(async () => {
    setCoursesLoading(true);
    try {
      const [cData, eData] = await Promise.all([
        apiRequest('/courses/admin/all'),
        apiRequest('/courses/admin/enrollments'),
      ]);
      setCourses(cData.courses || []);
      setEnrollments(eData.enrollments || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCoursesLoading(false);
    }
  }, [showToast]);

  const loadMaterials = useCallback(async () => {
    setMaterialsLoading(true);
    try {
      const [mData, gData] = await Promise.all([
        apiRequest('/materials/admin/all'),
        apiRequest('/materials/admin/grants'),
      ]);
      setMaterials(mData.materials || []);
      setMaterialGrants(gData.grants || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setMaterialsLoading(false);
    }
  }, [showToast]);

  const loadVideos = useCallback(async () => {
    setVideosLoading(true);
    try {
      const d = await apiRequest('/videos/admin/overview');
      setVideoData({
        chapters: d.chapters || [],
        videos: d.videos || [],
        grants: d.grants || [],
        config: d.config || {},
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setVideosLoading(false);
    }
  }, [showToast]);

  const loadPdfTests = useCallback(async () => {
    setTestsLoading(true);
    try {
      const d = await apiRequest('/tests');
      setTests(d.tests || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setTestsLoading(false);
    }
  }, [showToast]);

  const loadOnlineTests = useCallback(async () => {
    setOnlineTestsLoading(true);
    try {
      const d = await apiRequest('/online-tests/admin/all');
      setOnlineTests(d.tests || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setOnlineTestsLoading(false);
    }
  }, [showToast]);

  const loadStudentsRevenue = useCallback(async () => {
    setStudentsLoading(true);
    try {
      const d = await apiRequest('/admin/students-revenue');
      setStudentsRevenue(d);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setStudentsLoading(false);
    }
  }, [showToast]);

  const loadAttendanceHistory = useCallback(async () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const d = await apiRequest(`/admin/attendance?date=${encodeURIComponent(today)}`);
      setAttendanceHistory(d.history || []);
    } catch {
      // ignore non-critical overview pulse error
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      loadAnnouncements(),
      loadCourses(),
      loadMaterials(),
      loadVideos(),
      loadPdfTests(),
      loadOnlineTests(),
      loadStudentsRevenue(),
      loadAttendanceHistory(),
    ]);
    setRefreshing(false);
  }, [
    loadAnnouncements,
    loadCourses,
    loadMaterials,
    loadVideos,
    loadPdfTests,
    loadOnlineTests,
    loadStudentsRevenue,
    loadAttendanceHistory,
  ]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openGrant = useCallback((email = '', target = '') => {
    setGrantDrawer({ open: true, email, target });
  }, []);

  const handleQuickAction = useCallback(
    (action) => {
      if (action === 'grant') {
        openGrant();
        return;
      }
      if (action === 'new-course') {
        setActiveTab('courses');
        setSignals((s) => ({ ...s, course: s.course + 1 }));
        return;
      }
      if (action === 'new-material') {
        setActiveTab('materials');
        setSignals((s) => ({ ...s, material: s.material + 1 }));
        return;
      }
      if (action === 'new-video') {
        setActiveTab('videos');
        setSignals((s) => ({ ...s, video: s.video + 1 }));
        return;
      }
      if (action === 'new-announcement') {
        setActiveTab('announcements');
        setSignals((s) => ({ ...s, announcement: s.announcement + 1 }));
        return;
      }
      if (action === 'new-pdf-test') {
        setActiveTab('tests');
        setSignals((s) => ({ ...s, pdfTest: s.pdfTest + 1 }));
        return;
      }
      if (action === 'new-online-test') {
        setActiveTab('online-tests');
        setSignals((s) => ({ ...s, onlineTest: s.onlineTest + 1 }));
      }
    },
    [openGrant]
  );

  async function handleLogout() {
    await logout();
    navigate('/admin/login');
  }

  const pendingReviews = useMemo(
    () => onlineTests.reduce((sum, t) => sum + Number(t.stats?.pendingReviewCount || 0), 0),
    [onlineTests]
  );
  const liveTestsCount = useMemo(
    () => onlineTests.filter((t) => t.phase === 'live').length,
    [onlineTests]
  );
  const knownStudents = useMemo(
    () => (studentsRevenue?.students || []).filter((s) => s.isRegisteredAccount),
    [studentsRevenue]
  );

  const navGroups = useMemo(
    () => [
      {
        label: 'Command',
        items: [
          {
            id: 'overview',
            label: 'Overview',
            icon: LayoutDashboard,
            description: 'Metrics & activity',
          },
        ],
      },
      {
        label: 'Content & Library',
        items: [
          {
            id: 'courses',
            label: 'Course Books',
            icon: BookOpen,
            badge: courses.length || undefined,
          },
          {
            id: 'materials',
            label: 'Study Materials',
            icon: Layers,
            badge: materials.length || undefined,
          },
          {
            id: 'videos',
            label: 'Video Courses',
            icon: Film,
            badge: videoData.videos.length || undefined,
          },
          {
            id: 'announcements',
            label: 'Announcements',
            icon: Bell,
            badge: announcements.length || undefined,
          },
        ],
      },
      {
        label: 'Assessments',
        items: [
          {
            id: 'online-tests',
            label: 'Online Timed Tests',
            icon: FileQuestion,
            badge: pendingReviews > 0 ? pendingReviews : liveTestsCount > 0 ? 'LIVE' : onlineTests.length || undefined,
            badgeTone: pendingReviews > 0 ? 'alert' : liveTestsCount > 0 ? 'live' : undefined,
          },
          {
            id: 'tests',
            label: 'PDF Mock Tests',
            icon: ClipboardCheck,
            badge: tests.length || undefined,
          },
        ],
      },
      {
        label: 'Students & Finance',
        items: [
          {
            id: 'students',
            label: 'Students & Revenue',
            icon: IndianRupee,
            badge: studentsRevenue?.summary?.registeredStudents || undefined,
          },
          {
            id: 'attendance',
            label: 'Attendance',
            icon: Calendar,
          },
        ],
      },
      {
        label: 'System',
        items: [
          {
            id: 'contact',
            label: 'Contact & Social',
            icon: Phone,
          },
          {
            id: 'settings',
            label: 'Settings',
            icon: Settings,
          },
        ],
      },
    ],
    [
      courses.length,
      materials.length,
      videoData.videos.length,
      announcements.length,
      onlineTests.length,
      tests.length,
      pendingReviews,
      liveTestsCount,
      studentsRevenue,
    ]
  );

  const headerMeta = {
    overview: {
      title: 'Command Center',
      subtitle: 'Live overview of revenue, students, tests, and academy content',
    },
    courses: {
      title: 'Course Books',
      subtitle: 'Manage PDF course books, preview limits, and active student grants',
    },
    materials: {
      title: 'Study Materials',
      subtitle: 'Manage standalone and course-linked study materials (default paid)',
    },
    videos: {
      title: 'Video Courses',
      subtitle: 'Paid chapters, 1st-video free previews & direct YouTube Unlisted uploads',
    },
    announcements: {
      title: 'Announcements',
      subtitle: 'Publish, pin, and organize notices shown across the academy',
    },
    'online-tests': {
      title: 'Online Timed Tests',
      subtitle: 'Schedule timed exams, review short answers, and publish marks',
    },
    tests: {
      title: 'PDF Mock Tests',
      subtitle: 'Publish question papers, answer sheets, and student marks tables',
    },
    students: {
      title: 'Students & Revenue',
      subtitle: 'Track enrollments, custom per-student pricing, attendance & exports',
    },
    attendance: {
      title: 'Attendance Sheet',
      subtitle: 'Mark daily sessions and review recent attendance history',
    },
    contact: {
      title: 'Contact & Social Links',
      subtitle: 'Edit phone, WhatsApp, email, address, timings, Facebook & Instagram',
    },
    settings: {
      title: 'Admin Settings',
      subtitle: 'Update your Admin ID, display name, or password',
    },
  }[activeTab];

  const sidebarExtra = (
    <div className="rounded-xl border border-gold/30 bg-gradient-to-br from-gold/15 to-transparent px-3 py-2 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-gold-light/85">
          Total Revenue
        </p>
        <p className="font-display text-base font-bold text-white tabular-nums leading-tight">
          ₹{Number(studentsRevenue?.summary?.totalRevenue || 0).toLocaleString('en-IN')}
        </p>
      </div>
      <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-gold-light">
        {enrollments.length + materialGrants.length + (videoData.grants?.length || 0)} grants
      </span>
    </div>
  );

  const headerActions = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-medium text-slate-500 hover:border-gold/60 hover:text-navy transition-colors"
      >
        <Search className="h-3.5 w-3.5 text-gold" />
        <span className="hidden md:inline">Quick search...</span>
        <kbd className="hidden lg:inline rounded bg-parchment px-1.5 py-0.5 font-mono text-[10px] font-semibold text-navy">
          Ctrl+K
        </kbd>
      </button>

      <button
        type="button"
        onClick={refreshAll}
        disabled={refreshing}
        title="Refresh all data"
        className="rounded-xl border border-line bg-white p-2 text-navy hover:bg-parchment transition-colors disabled:opacity-60"
        aria-label="Refresh dashboard"
      >
        <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
      </button>

      <button
        type="button"
        onClick={() => openGrant()}
        className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-emerald-wa px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#146340] shadow-xs transition-colors"
      >
        <KeyRound className="h-3.5 w-3.5" />
        <span>Grant Access</span>
      </button>
    </div>
  );

  return (
    <>
      <Seo title="Admin Command Center" />
      <Toast message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />

      <DashboardShell
        portalLabel="Admin Panel"
        isAdmin
        navGroups={navGroups}
        activeId={activeTab}
        onSelect={setActiveTab}
        headerTitle={headerMeta.title}
        headerSubtitle={headerMeta.subtitle}
        headerActions={headerActions}
        sidebarExtra={sidebarExtra}
        user={user}
        onLogout={handleLogout}
      >
        {activeTab === 'overview' && (
          <AdminOverviewTab
            user={user}
            announcements={announcements}
            courses={courses}
            materials={materials}
            enrollments={enrollments}
            materialGrants={materialGrants}
            tests={tests}
            onlineTests={onlineTests}
            studentsRevenue={studentsRevenue}
            attendanceHistory={attendanceHistory}
            onNavigate={setActiveTab}
            onQuickAction={handleQuickAction}
          />
        )}

        {activeTab === 'announcements' && (
          <AdminAnnouncementsTab
            announcements={announcements}
            loading={annLoading}
            onReload={loadAnnouncements}
            showToast={showToast}
            drawerSignal={signals.announcement}
          />
        )}

        {activeTab === 'courses' && (
          <AdminCoursesTab
            courses={courses}
            enrollments={enrollments}
            loading={coursesLoading}
            onReload={() => {
              loadCourses();
              loadMaterials();
              loadStudentsRevenue();
            }}
            onOpenReader={setReaderState}
            onOpenGrant={openGrant}
            showToast={showToast}
            drawerSignal={signals.course}
          />
        )}

        {activeTab === 'materials' && (
          <AdminMaterialsTab
            courses={courses}
            materials={materials}
            grants={materialGrants}
            loading={materialsLoading}
            onReload={() => {
              loadMaterials();
              loadStudentsRevenue();
            }}
            onOpenReader={setReaderState}
            onOpenGrant={openGrant}
            showToast={showToast}
            drawerSignal={signals.material}
          />
        )}

        {activeTab === 'videos' && (
          <AdminVideosTab
            chapters={videoData.chapters}
            videos={videoData.videos}
            grants={videoData.grants}
            config={videoData.config}
            loading={videosLoading}
            onReload={() => {
              loadVideos();
              loadStudentsRevenue();
            }}
            onOpenGrant={openGrant}
            onPlayVideo={setVideoModal}
            showToast={showToast}
            drawerSignal={signals.video}
          />
        )}

        {activeTab === 'online-tests' && (
          <AdminOnlineTestsTab
            tests={onlineTests}
            loading={onlineTestsLoading}
            knownStudents={knownStudents}
            onReload={() => {
              loadOnlineTests();
              loadStudentsRevenue();
            }}
            showToast={showToast}
            builderSignal={signals.onlineTest}
          />
        )}

        {activeTab === 'tests' && (
          <AdminPdfTestsTab
            tests={tests}
            loading={testsLoading}
            onReload={loadPdfTests}
            onOpenReader={setReaderState}
            showToast={showToast}
            drawerSignal={signals.pdfTest}
          />
        )}

        {activeTab === 'students' && (
          <AdminStudentsTab
            data={studentsRevenue}
            loading={studentsLoading}
            onReload={loadStudentsRevenue}
            onOpenGrant={openGrant}
            showToast={showToast}
          />
        )}

        {activeTab === 'attendance' && (
          <AdminAttendanceTab
            showToast={showToast}
            onHistoryLoaded={setAttendanceHistory}
            onSaved={loadStudentsRevenue}
          />
        )}

        {activeTab === 'contact' && <AdminContactTab showToast={showToast} />}

        {activeTab === 'settings' && <AdminSettingsTab showToast={showToast} />}
      </DashboardShell>

      <AdminGrantDrawer
        open={grantDrawer.open}
        onClose={() => setGrantDrawer({ open: false, email: '', target: '' })}
        courses={courses}
        materials={materials}
        videoChapters={videoData.chapters}
        videos={videoData.videos}
        students={studentsRevenue?.students || []}
        initialEmail={grantDrawer.email}
        initialTarget={grantDrawer.target}
        onGranted={() => {
          loadCourses();
          loadMaterials();
          loadVideos();
          loadStudentsRevenue();
        }}
        showToast={showToast}
      />

      <VideoPlayerModal
        isOpen={Boolean(videoModal)}
        videoId={videoModal?.id}
        initialTitle={videoModal?.title || ''}
        onClose={() => setVideoModal(null)}
      />

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveTab}
        onAction={handleQuickAction}
        courses={courses}
        students={studentsRevenue?.students || []}
        onlineTests={onlineTests}
      />

      <PdfReaderModal
        isOpen={Boolean(readerState)}
        onClose={() => setReaderState(null)}
        title={readerState?.title || ''}
        metaUrl={readerState?.metaUrl}
        pageUrlBase={readerState?.pageUrlBase}
      />
    </>
  );
}
