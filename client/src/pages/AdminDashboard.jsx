import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Eye,
  FileText,
  KeyRound,
  Layers,
  Pin,
  Plus,
  Search,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Seo from '../components/Seo.jsx';
import DashboardShell from '../components/DashboardShell.jsx';
import CourseBookCover from '../components/CourseBookCover.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import ThemedSelect from '../components/ThemedSelect.jsx';
import AdminStudyMaterialsTab from '../components/AdminStudyMaterialsTab.jsx';
import { ListSkeleton, TableSkeleton } from '../components/Skeletons.jsx';
import { apiRequest, formatBytes, formatDate } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { COURSE_BOARDS } from '../config/site.js';

const ANN_CATEGORIES = ['Notice', 'Admission', 'Exam Update', 'Schedule', 'Result', 'Holiday'];

function Toast({ message, type = 'success', onClose }) {
  if (!message) return null;
  return (
    <div
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl animate-fade-in ${
        type === 'error'
          ? 'border-red-200 bg-red-50 text-red-900'
          : 'border-emerald-200 bg-white text-emerald-900'
      }`}
    >
      <CheckCircle2
        className={`h-4 w-4 shrink-0 ${type === 'error' ? 'text-red-600' : 'text-emerald-wa'}`}
      />
      <span>{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss notification">
        <X className="h-4 w-4 text-slate-400 hover:text-slate-700" />
      </button>
    </div>
  );
}

function ToggleSwitch({ checked, onChange, label, sub }) {
  return (
    <label className="flex items-start justify-between gap-3 cursor-pointer rounded-xl border border-line bg-paper p-3">
      <div>
        <span className="block text-xs font-semibold text-navy">{label}</span>
        {sub && <span className="block text-[11px] text-slate-500 mt-0.5">{sub}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${
          checked ? 'bg-gold' : 'bg-slate-300'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Admin Modules (Announcements, Courses, Study Materials, Tests)
  const [activeTab, setActiveTab] = useState('announcements'); // 'announcements' | 'courses' | 'materials' | 'tests'
  const [toast, setToast] = useState(null);
  const [readerState, setReaderState] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // --- Feature 1: Announcements ---
  const [announcements, setAnnouncements] = useState([]);
  const [annLoading, setAnnLoading] = useState(true);
  const [annSearch, setAnnSearch] = useState('');
  const [editingAnnId, setEditingAnnId] = useState(null);
  const [annForm, setAnnForm] = useState({
    title: '',
    category: 'Notice',
    dateLabel: '',
    content: '',
    pinned: false,
  });
  const [annBusy, setAnnBusy] = useState(false);

  // --- Feature 2: Course Distribution ---
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [courseSearch, setCourseSearch] = useState('');
  const [editingCourseId, setEditingCourseId] = useState(null);
  const [courseFile, setCourseFile] = useState(null);
  const [courseForm, setCourseForm] = useState({
    title: '',
    board: 'ICSE',
    level: '',
    description: '',
    feeLabel: '',
    previewPages: '',
    isPublished: true,
  });
  const [courseBusy, setCourseBusy] = useState(false);
  const [grantForm, setGrantForm] = useState({ email: '', target: '', note: '' });
  const [grantBusy, setGrantBusy] = useState(false);

  // --- Feature 2b: Study Materials ---
  const [materials, setMaterials] = useState([]);
  const [materialGrants, setMaterialGrants] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(true);

  // --- Feature 3: Test Distribution ---
  const [tests, setTests] = useState([]);
  const [testsLoading, setTestsLoading] = useState(true);
  const [expandedTestId, setExpandedTestId] = useState(null);
  const [editingTestId, setEditingTestId] = useState(null);
  const [questionFile, setQuestionFile] = useState(null);
  const [answerFile, setAnswerFile] = useState(null);
  const [bulkMarksText, setBulkMarksText] = useState('');
  const [testForm, setTestForm] = useState({
    title: '',
    board: 'ICSE / ISC',
    subject: 'English Language',
    testDate: new Date().toISOString().slice(0, 10),
    totalMarks: 50,
    description: '',
    showResultsPublicly: true,
    results: [{ studentName: '', email: '', marks: '', remarks: '' }],
  });
  const [testBusy, setTestBusy] = useState(false);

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

  const loadCoursesAndGrants = useCallback(
    async (search = '') => {
      setCoursesLoading(true);
      try {
        const qs = search ? `?search=${encodeURIComponent(search)}` : '';
        const [cData, eData] = await Promise.all([
          apiRequest('/courses/admin/all'),
          apiRequest(`/courses/admin/enrollments${qs}`),
        ]);
        const list = cData.courses || [];
        setCourses(list);
        setEnrollments(eData.enrollments || []);
        setGrantForm((prev) =>
          !prev.target && list.length > 0 ? { ...prev, target: `course:${list[0]._id}` } : prev
        );
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setCoursesLoading(false);
      }
    },
    [showToast]
  );

  const loadMaterialsAndGrants = useCallback(async () => {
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

  const loadTests = useCallback(async () => {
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

  useEffect(() => {
    loadAnnouncements();
    loadCoursesAndGrants();
    loadMaterialsAndGrants();
    loadTests();
  }, [loadAnnouncements, loadCoursesAndGrants, loadMaterialsAndGrants, loadTests]);

  async function handleLogout() {
    await logout();
    navigate('/admin/login');
  }

  const filteredAnnouncements = useMemo(() => {
    const q = annSearch.trim().toLowerCase();
    if (!q) return announcements;
    return announcements.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }, [announcements, annSearch]);

  const validFormRows = useMemo(
    () => testForm.results.filter((r) => r.studentName.trim() && r.marks !== ''),
    [testForm.results]
  );

  // --- Feature 1 Handlers ---
  async function submitAnnouncement(e) {
    e.preventDefault();
    setAnnBusy(true);
    try {
      if (editingAnnId) {
        await apiRequest(`/announcements/${editingAnnId}`, { method: 'PUT', body: annForm });
        showToast('Announcement updated.');
      } else {
        await apiRequest('/announcements', { method: 'POST', body: annForm });
        showToast('Announcement published.');
      }
      setEditingAnnId(null);
      setAnnForm({ title: '', category: 'Notice', dateLabel: '', content: '', pinned: false });
      loadAnnouncements();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAnnBusy(false);
    }
  }

  async function togglePinAnnouncement(a) {
    try {
      await apiRequest(`/announcements/${a._id}`, {
        method: 'PUT',
        body: { pinned: !a.pinned },
      });
      showToast(a.pinned ? 'Unpinned notice.' : 'Notice pinned to top.');
      loadAnnouncements();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function startEditAnnouncement(a) {
    setEditingAnnId(a._id);
    setAnnForm({
      title: a.title,
      category: a.category,
      dateLabel: a.dateLabel || '',
      content: a.content,
      pinned: Boolean(a.pinned),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteAnnouncement(id) {
    if (!window.confirm('Delete this announcement permanently?')) return;
    try {
      await apiRequest(`/announcements/${id}`, { method: 'DELETE' });
      showToast('Announcement deleted.');
      loadAnnouncements();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // --- Feature 2 Handlers ---
  async function submitCourse(e) {
    e.preventDefault();
    if (!editingCourseId && !courseFile) {
      showToast('Please select a PDF file to publish.', 'error');
      return;
    }
    setCourseBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', courseForm.title);
      fd.append('board', courseForm.board);
      fd.append('level', courseForm.level);
      fd.append('description', courseForm.description);
      fd.append('feeLabel', courseForm.feeLabel);
      fd.append('previewPages', String(courseForm.previewPages || 3));
      fd.append('isPublished', String(courseForm.isPublished));
      if (courseFile) fd.append('pdf', courseFile);

      if (editingCourseId) {
        await apiRequest(`/courses/${editingCourseId}`, {
          method: 'PUT',
          body: fd,
          isFormData: true,
        });
        showToast('Course updated.');
      } else {
        await apiRequest('/courses', { method: 'POST', body: fd, isFormData: true });
        showToast('New course PDF published successfully.');
      }
      setEditingCourseId(null);
      setCourseFile(null);
      setCourseForm({
        title: '',
        board: 'ICSE',
        level: '',
        description: '',
        feeLabel: '',
        previewPages: '',
        isPublished: true,
      });
      loadCoursesAndGrants(courseSearch);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCourseBusy(false);
    }
  }

  function startEditCourse(c) {
    setEditingCourseId(c._id);
    setCourseFile(null);
    setCourseForm({
      title: c.title,
      board: c.board,
      level: c.level || '',
      description: c.description || '',
      feeLabel: c.feeLabel || '',
      previewPages: c.previewPages ?? '',
      isPublished: c.isPublished !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteCourse(id, title) {
    if (
      !window.confirm(
        `Delete "${title}"? This removes the PDF file and all student access grants for this course.`
      )
    )
      return;
    try {
      await apiRequest(`/courses/${id}`, { method: 'DELETE' });
      showToast('Course deleted.');
      loadCoursesAndGrants(courseSearch);
      loadMaterialsAndGrants();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  const boardSelectOptions = useMemo(
    () => COURSE_BOARDS.map((b) => ({ value: b, label: b })),
    []
  );

  const grantSelectOptions = useMemo(() => {
    const courseOpts = courses.map((c) => ({
      value: `course:${c._id}`,
      label: c.title,
      sub: `Course Book • ${c.board}`,
      badge: c.feeLabel || 'Course',
      badgeTone: 'course',
    }));
    const materialOpts = materials
      .filter((m) => !m.isFree)
      .map((m) => ({
        value: `material:${m._id}`,
        label: m.title,
        sub:
          m.linkedToCourse && m.course?.title
            ? `Study Material • Linked: ${m.course.title}`
            : `Study Material • Standalone`,
        badge: m.feeLabel || 'Paid',
        badgeTone: 'material',
      }));
    return [...courseOpts, ...materialOpts];
  }, [courses, materials]);

  async function submitGrantAccess(e) {
    e.preventDefault();
    if (!grantForm.target) {
      showToast('Please select a course or paid study material.', 'error');
      return;
    }
    setGrantBusy(true);
    try {
      const [kind, id] = grantForm.target.split(':');
      if (kind === 'material') {
        const data = await apiRequest('/materials/admin/grants', {
          method: 'POST',
          body: { email: grantForm.email, materialId: id, note: grantForm.note },
        });
        showToast(data.message || 'Study material access granted.');
        setGrantForm((prev) => ({ ...prev, email: '', note: '' }));
        loadMaterialsAndGrants();
      } else {
        const data = await apiRequest('/courses/admin/enrollments', {
          method: 'POST',
          body: { email: grantForm.email, courseId: id, note: grantForm.note },
        });
        showToast(data.message || 'Access granted.');
        setGrantForm((prev) => ({ ...prev, email: '', note: '' }));
        loadCoursesAndGrants(courseSearch);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setGrantBusy(false);
    }
  }

  async function revokeGrant(id, email) {
    if (!window.confirm(`Revoke course access for ${email}?`)) return;
    try {
      const data = await apiRequest(`/courses/admin/enrollments/${id}`, { method: 'DELETE' });
      showToast(data.message || 'Access revoked.');
      loadCoursesAndGrants(courseSearch);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // --- Feature 3 Handlers ---
  function addResultRow() {
    setTestForm((prev) => ({
      ...prev,
      results: [...prev.results, { studentName: '', email: '', marks: '', remarks: '' }],
    }));
  }

  function updateResultRow(index, field, value) {
    setTestForm((prev) => {
      const next = [...prev.results];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, results: next };
    });
  }

  function removeResultRow(index) {
    setTestForm((prev) => ({
      ...prev,
      results: prev.results.filter((_, i) => i !== index),
    }));
  }

  function parseBulkMarks() {
    const lines = bulkMarksText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;

    const parsed = [];
    for (const line of lines) {
      const parts = line.split(/[,\t]+/).map((p) => p.trim());
      if (parts.length === 2) {
        parsed.push({ studentName: parts[0], email: '', marks: parts[1], remarks: '' });
      } else if (parts.length === 3) {
        if (parts[1].includes('@')) {
          parsed.push({ studentName: parts[0], email: parts[1], marks: parts[2], remarks: '' });
        } else {
          parsed.push({ studentName: parts[0], email: '', marks: parts[1], remarks: parts[2] });
        }
      } else if (parts.length >= 4) {
        parsed.push({
          studentName: parts[0],
          email: parts[1],
          marks: parts[2],
          remarks: parts.slice(3).join(' '),
        });
      }
    }

    if (parsed.length > 0) {
      setTestForm((prev) => ({
        ...prev,
        results: [...prev.results.filter((r) => r.studentName.trim() !== ''), ...parsed],
      }));
      setBulkMarksText('');
      showToast(`Imported ${parsed.length} student row(s).`);
    } else {
      showToast('Use format: Name, Marks (or Name, Email, Marks)', 'error');
    }
  }

  async function submitTest(e) {
    e.preventDefault();
    setTestBusy(true);
    try {
      const cleanedResults = validFormRows.map((r) => ({
        studentName: r.studentName.trim(),
        email: (r.email || '').trim().toLowerCase(),
        marks: Number(r.marks),
        remarks: (r.remarks || '').trim(),
      }));

      const fd = new FormData();
      fd.append('title', testForm.title);
      fd.append('board', testForm.board);
      fd.append('subject', testForm.subject);
      fd.append('testDate', testForm.testDate);
      fd.append('totalMarks', String(testForm.totalMarks));
      fd.append('description', testForm.description);
      fd.append('showResultsPublicly', String(testForm.showResultsPublicly));
      fd.append('results', JSON.stringify(cleanedResults));
      if (questionFile) fd.append('questionPdf', questionFile);
      if (answerFile) fd.append('answerPdf', answerFile);

      if (editingTestId) {
        await apiRequest(`/tests/${editingTestId}`, {
          method: 'PUT',
          body: fd,
          isFormData: true,
        });
        showToast('Mock test updated.');
      } else {
        await apiRequest('/tests', { method: 'POST', body: fd, isFormData: true });
        showToast('Mock test published successfully.');
      }
      setEditingTestId(null);
      setQuestionFile(null);
      setAnswerFile(null);
      setTestForm({
        title: '',
        board: 'ICSE / ISC',
        subject: 'English Language',
        testDate: new Date().toISOString().slice(0, 10),
        totalMarks: 50,
        description: '',
        showResultsPublicly: true,
        results: [{ studentName: '', email: '', marks: '', remarks: '' }],
      });
      loadTests();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setTestBusy(false);
    }
  }

  function startEditTest(t) {
    setEditingTestId(t._id);
    setQuestionFile(null);
    setAnswerFile(null);
    setTestForm({
      title: t.title,
      board: t.board || '',
      subject: t.subject || '',
      testDate: t.testDate ? new Date(t.testDate).toISOString().slice(0, 10) : '',
      totalMarks: t.totalMarks || 50,
      description: t.description || '',
      showResultsPublicly: t.showResultsPublicly !== false,
      results:
        t.results?.length > 0
          ? t.results.map((r) => ({
              studentName: r.studentName,
              email: r.email || '',
              marks: String(r.marks),
              remarks: r.remarks || '',
            }))
          : [{ studentName: '', email: '', marks: '', remarks: '' }],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteTest(id, title) {
    if (!window.confirm(`Delete "${title}" and its uploaded PDFs?`)) return;
    try {
      await apiRequest(`/tests/${id}`, { method: 'DELETE' });
      showToast('Mock test removed.');
      loadTests();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  const navItems = [
    {
      id: 'announcements',
      label: 'Announcements',
      icon: Bell,
      badge: announcements.length,
      description: 'Notices & schedules',
    },
    {
      id: 'courses',
      label: 'Course Distribution',
      icon: BookOpen,
      badge: courses.length,
      description: 'PDFs & email access',
    },
    {
      id: 'materials',
      label: 'Study Materials',
      icon: Layers,
      badge: materials.length,
      description: 'Free & paid PDFs',
    },
    {
      id: 'tests',
      label: 'Test Distribution',
      icon: ClipboardCheck,
      badge: tests.length,
      description: 'Papers, keys & marks',
    },
  ];

  const headerMeta = {
    announcements: {
      title: '1. Announcements',
      subtitle: 'Publish, pin, edit, or remove notices shown across the website and Student Portal',
    },
    courses: {
      title: '2. Course Distribution',
      subtitle: 'Publish clean PDF course books and manually grant student email access',
    },
    materials: {
      title: '3. Study Materials',
      subtitle: 'Upload standalone or course-linked study materials (free or paid)',
    },
    tests: {
      title: '4. Test Distribution',
      subtitle: 'Upload question papers, answer sheets, and publish weekly student marks',
    },
  }[activeTab];

  return (
    <>
      <Seo title="Admin Control Desk" />
      <Toast message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />

      <DashboardShell
        portalLabel="Admin Control Desk"
        isAdmin
        navItems={navItems}
        activeId={activeTab}
        onSelect={setActiveTab}
        headerTitle={headerMeta.title}
        headerSubtitle={headerMeta.subtitle}
        user={user}
        onLogout={handleLogout}
      >
        {/* Top Executive KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-7">
          {[
            {
              label: 'Live Announcements',
              value: announcements.length,
              icon: Bell,
              tone: 'bg-amber-50 text-gold',
              onClick: () => setActiveTab('announcements'),
            },
            {
              label: 'Published Books',
              value: courses.length,
              icon: BookOpen,
              tone: 'bg-navy/8 text-navy',
              onClick: () => setActiveTab('courses'),
            },
            {
              label: 'Study Materials',
              value: materials.length,
              icon: Layers,
              tone: 'bg-amber-50 text-gold',
              onClick: () => setActiveTab('materials'),
            },
            {
              label: 'Access Grants',
              value: enrollments.length + materialGrants.length,
              icon: Users,
              tone: 'bg-emerald-50 text-emerald-wa',
              onClick: () => setActiveTab('courses'),
            },
            {
              label: 'Mock Tests',
              value: tests.length,
              icon: ClipboardCheck,
              tone: 'bg-rose-50 text-burgundy',
              onClick: () => setActiveTab('tests'),
            },
          ].map(({ label, value, icon: Icon, tone, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              className="text-left rounded-2xl border border-line bg-white p-4 sm:p-5 flex items-center justify-between gap-3 card-lift"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {label}
                </p>
                <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy tabular-nums">
                  {value}
                </p>
              </div>
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" />
              </div>
            </button>
          ))}
        </div>

        {/* ==================== 1. ANNOUNCEMENTS ==================== */}
        {activeTab === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
            <form
              onSubmit={submitAnnouncement}
              className="lg:col-span-5 h-fit rounded-2xl border border-line bg-white p-6 shadow-sm space-y-4 lg:sticky lg:top-24"
            >
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h2 className="font-display text-lg font-bold text-navy">
                  {editingAnnId ? 'Edit Notice' : 'Compose New Notice'}
                </h2>
                {editingAnnId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAnnId(null);
                      setAnnForm({
                        title: '',
                        category: 'Notice',
                        dateLabel: '',
                        content: '',
                        pinned: false,
                      });
                    }}
                    className="rounded-lg bg-parchment px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-navy"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ANN_CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setAnnForm({ ...annForm, category: c })}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                        annForm.category === c
                          ? 'bg-navy text-white border-navy'
                          : 'bg-paper text-slate-600 border-line hover:border-navy/40'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  placeholder="e.g., Sunday Mock Test Postponed to 10 AM"
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Display Date / Tag (optional)
                </label>
                <input
                  type="text"
                  value={annForm.dateLabel}
                  onChange={(e) => setAnnForm({ ...annForm, dateLabel: e.target.value })}
                  placeholder="e.g., 22 Dec 2026 or Urgent"
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notice Content *
                </label>
                <textarea
                  rows={5}
                  required
                  value={annForm.content}
                  onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                  placeholder="Write the full announcement details..."
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                />
              </div>

              <ToggleSwitch
                checked={annForm.pinned}
                onChange={(val) => setAnnForm({ ...annForm, pinned: val })}
                label="Pin to Top"
                sub="Keeps this notice highlighted first on Home & Notice Board"
              />

              <button
                type="submit"
                disabled={annBusy}
                className="w-full rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
              >
                {annBusy
                  ? 'Saving...'
                  : editingAnnId
                    ? 'Save Announcement'
                    : 'Publish Announcement'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-navy">
                  Published Notices ({filteredAnnouncements.length})
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={annSearch}
                    onChange={(e) => setAnnSearch(e.target.value)}
                    placeholder="Search notices..."
                    className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
                  />
                </div>
              </div>

              {annLoading ? (
                <ListSkeleton rows={3} />
              ) : filteredAnnouncements.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-slate-500">
                  No announcements found.
                </div>
              ) : (
                filteredAnnouncements.map((a) => (
                  <article
                    key={a._id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md ${
                      a.pinned ? 'border-l-4 border-l-gold border-line' : 'border-line'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="rounded-full bg-parchment px-2.5 py-0.5 font-semibold text-navy">
                          {a.category}
                        </span>
                        {a.pinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 font-bold text-amber-800">
                            <Pin className="h-3 w-3" /> Pinned
                          </span>
                        )}
                        <span className="text-slate-400">
                          {a.dateLabel || formatDate(a.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => togglePinAnnouncement(a)}
                          title={a.pinned ? 'Unpin' : 'Pin to top'}
                          className={`rounded-lg p-1.5 transition-colors ${
                            a.pinned
                              ? 'bg-amber-50 text-gold'
                              : 'text-slate-400 hover:bg-parchment hover:text-navy'
                          }`}
                        >
                          <Pin className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditAnnouncement(a)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-parchment hover:text-navy"
                          aria-label="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAnnouncement(a._id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-navy">{a.title}</h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {a.content}
                    </p>
                  </article>
                ))
              )}
            </div>
          </div>
        )}

        {/* ==================== 2. COURSE DISTRIBUTION ==================== */}
        {activeTab === 'courses' && (
          <div className="space-y-8 animate-fade-in">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Publish Course PDF Card */}
              <form
                onSubmit={submitCourse}
                className="xl:col-span-7 rounded-2xl border border-line bg-white p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h2 className="font-display text-lg font-bold text-navy flex items-center gap-2">
                    <Upload className="h-4 w-4 text-gold" />
                    <span>{editingCourseId ? 'Edit Course Book' : 'Publish New Course PDF'}</span>
                  </h2>
                  {editingCourseId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCourseId(null);
                        setCourseFile(null);
                        setCourseForm({
                          title: '',
                          board: 'ICSE',
                          level: '',
                          description: '',
                          feeLabel: '',
                          previewPages: '',
                          isPublished: true,
                        });
                      }}
                      className="rounded-lg bg-parchment px-2.5 py-1 text-xs font-medium text-slate-600"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Course / Book Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={courseForm.title}
                    onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                    placeholder="e.g., ISC Literature Companion Vol. 2"
                    className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Board / Category
                    </label>
                    <ThemedSelect
                      value={courseForm.board}
                      onChange={(val) => setCourseForm({ ...courseForm, board: val })}
                      options={boardSelectOptions}
                      placeholder="Select board..."
                      variant="light"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Class / Level
                    </label>
                    <input
                      type="text"
                      value={courseForm.level}
                      onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value })}
                      placeholder="e.g., Classes XI–XII"
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Fee Label (Display Only — No Online Payment)
                    </label>
                    <input
                      type="text"
                      value={courseForm.feeLabel}
                      onChange={(e) => setCourseForm({ ...courseForm, feeLabel: e.target.value })}
                      placeholder="e.g., ₹499"
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Free Preview Pages (First N Pages)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={courseForm.previewPages}
                      onChange={(e) =>
                        setCourseForm({ ...courseForm, previewPages: e.target.value })
                      }
                      placeholder="e.g., 3"
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={courseForm.description}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, description: e.target.value })
                    }
                    placeholder="Chapters, grammar rules, or model essays included in this edition..."
                    className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Styled PDF Upload Dropzone */}
                <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-gold/50 bg-parchment/50 p-5 text-center transition-colors hover:bg-parchment">
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setCourseFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                  <FileText className="mx-auto h-7 w-7 text-gold mb-1.5" />
                  {courseFile ? (
                    <>
                      <p className="text-xs font-bold text-emerald-wa">{courseFile.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatBytes(courseFile.size)} &bull; Click to replace
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-navy">
                        {editingCourseId
                          ? 'Click to upload replacement PDF (optional)'
                          : 'Click to select Course PDF * (max 25 MB)'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Stored privately &amp; served cleanly (preview pages only for public users)
                      </p>
                    </>
                  )}
                </label>

                <ToggleSwitch
                  checked={courseForm.isPublished}
                  onChange={(val) => setCourseForm({ ...courseForm, isPublished: val })}
                  label="Published on Website"
                  sub="Students see free preview pages + Buy Now on WhatsApp button"
                />

                <button
                  type="submit"
                  disabled={courseBusy}
                  className="w-full rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
                >
                  {courseBusy
                    ? 'Uploading & Counting Pages...'
                    : editingCourseId
                      ? 'Save Course Changes'
                      : 'Publish Course PDF'}
                </button>
              </form>

              {/* Signature Manual Access Grant Panel */}
              <form
                onSubmit={submitGrantAccess}
                className="xl:col-span-5 h-fit rounded-2xl bg-navy-mesh text-white p-6 sm:p-7 shadow-xl border-2 border-gold/50 space-y-5 xl:sticky xl:top-24"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold text-white shadow">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-light">
                      Manual Access Control
                    </p>
                    <h2 className="font-display text-xl font-bold text-white">
                      Grant Student Access
                    </h2>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                      After cash or offline confirmation, enter the student&apos;s email ID and
                      pick the book. Access unlocks immediately — even if they register later.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gold-light mb-1">
                    Student Email ID *
                  </label>
                  <input
                    type="email"
                    required
                    value={grantForm.email}
                    onChange={(e) => setGrantForm({ ...grantForm, email: e.target.value })}
                    placeholder="student@gmail.com"
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-gold-light focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gold-light mb-1">
                    Select Published Book or Paid Study Material *
                  </label>
                  <ThemedSelect
                    value={grantForm.target}
                    onChange={(val) => setGrantForm({ ...grantForm, target: val })}
                    options={grantSelectOptions}
                    placeholder="Choose a book or paid material..."
                    variant="dark"
                    searchable
                    searchPlaceholder="Search books or paid materials..."
                    emptyText="No courses or paid study materials yet."
                    icon={BookOpen}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gold-light mb-1">
                    Offline Payment Note (optional)
                  </label>
                  <input
                    type="text"
                    value={grantForm.note}
                    onChange={(e) => setGrantForm({ ...grantForm, note: e.target.value })}
                    placeholder="e.g., Cash received at centre, 18 Dec"
                    className="w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-gold-light focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={grantBusy || courses.length === 0}
                  className="w-full rounded-xl bg-emerald-wa px-4 py-3 text-sm font-semibold text-white hover:bg-[#146340] transition-colors disabled:opacity-60 shadow-lg"
                >
                  {grantBusy ? 'Activating Access...' : 'Grant Full View Access'}
                </button>
              </form>
            </div>

            {/* Published Courses Visual Card Grid */}
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-navy">
                Published Course Books ({courses.length})
              </h2>
              {coursesLoading ? (
                <TableSkeleton rows={3} cols={4} />
              ) : courses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-slate-500">
                  No courses uploaded yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {courses.map((c) => {
                    const prevCount = Math.min(c.previewPages || 3, c.totalPages || 1);
                    const pct = Math.min(100, Math.round((prevCount / (c.totalPages || 1)) * 100));
                    return (
                      <article
                        key={c._id}
                        className="rounded-2xl border border-line bg-white p-4 shadow-sm flex flex-col gap-3.5 card-lift"
                      >
                        <CourseBookCover course={c} compact />
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-emerald-wa">
                            {c.enrolledCount || 0} student{c.enrolledCount === 1 ? '' : 's'} granted
                          </span>
                          <span className="font-semibold text-gold">{c.feeLabel}</span>
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-500">
                            <span>Free preview ratio</span>
                            <span className="tabular-nums font-medium text-navy">
                              {prevCount} / {c.totalPages} pages
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-parchment overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gold"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <div className="pt-2 border-t border-line flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400">
                            {formatBytes(c.fileSizeBytes)}
                            {!c.isPublished && ' • Draft'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setReaderState({
                                  title: c.title,
                                  metaUrl: `/api/courses/${c._id}/view-meta`,
                                  pageUrlBase: `/api/courses/${c._id}/page`,
                                })
                              }
                              title="Preview protected book"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditCourse(c)}
                              title="Edit course"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCourse(c._id, c.title)}
                              title="Delete course"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Active Access Grants Ledger */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-navy">
                  Active Manual Access Grants ({enrollments.length})
                </h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadCoursesAndGrants(courseSearch);
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                      placeholder="Filter by email or note..."
                      className="rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-parchment"
                  >
                    Filter
                  </button>
                </form>
              </div>

              {enrollments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-slate-500">
                  No students granted manual access yet. Use the dark panel above after receiving
                  cash.
                </div>
              ) : (
                <div className="rounded-2xl border border-line bg-white overflow-x-auto shadow-sm">
                  <table className="w-full text-sm">
                    <thead className="bg-parchment text-left text-[11px] uppercase tracking-wider text-slate-600 border-b border-line">
                      <tr>
                        <th className="px-5 py-3">Student Email ID</th>
                        <th className="px-5 py-3">Unlocked Book</th>
                        <th className="px-5 py-3">Note</th>
                        <th className="px-5 py-3">Granted</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {enrollments.map((en) => (
                        <tr key={en._id} className="hover:bg-parchment/30">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[10px] font-bold text-gold-light uppercase">
                                {en.email.slice(0, 2)}
                              </span>
                              <span className="font-semibold text-navy text-xs sm:text-sm">
                                {en.email}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-700 font-medium">
                            {en.courseId?.title || 'Deleted course'}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-500">{en.note || '—'}</td>
                          <td className="px-5 py-3 text-xs text-slate-500">
                            {formatDate(en.grantedAt)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => revokeGrant(en._id, en.email)}
                              className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
                            >
                              Revoke
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== 3. STUDY MATERIALS ==================== */}
        {activeTab === 'materials' && (
          <AdminStudyMaterialsTab
            courses={courses}
            materials={materials}
            grants={materialGrants}
            loading={materialsLoading}
            onReload={loadMaterialsAndGrants}
            onOpenReader={setReaderState}
            showToast={showToast}
          />
        )}

        {/* ==================== 4. TEST DISTRIBUTION ==================== */}
        {activeTab === 'tests' && (
          <div className="space-y-8 animate-fade-in">
            <form
              onSubmit={submitTest}
              className="rounded-2xl border border-line bg-white p-6 sm:p-7 shadow-sm space-y-6"
            >
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-navy">
                    {editingTestId
                      ? 'Edit Mock Test & Marks'
                      : 'Publish Weekly Mock Test (PDFs + Student Marks)'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Question &amp; answer PDFs are stored privately and shown view-only to logged-in
                    students.
                  </p>
                </div>
                {editingTestId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTestId(null);
                      setQuestionFile(null);
                      setAnswerFile(null);
                    }}
                    className="rounded-lg bg-parchment px-3 py-1.5 text-xs font-medium text-slate-600"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              {/* Step 1: Metadata */}
              <div className="space-y-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                  Step 1 &bull; Test Details
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Test Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={testForm.title}
                      onChange={(e) => setTestForm({ ...testForm, title: e.target.value })}
                      placeholder="e.g., Weekly Mock Test #05 — Prose & Grammar"
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Board / Batch
                    </label>
                    <input
                      type="text"
                      value={testForm.board}
                      onChange={(e) => setTestForm({ ...testForm, board: e.target.value })}
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Total Marks *
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={testForm.totalMarks}
                      onChange={(e) => setTestForm({ ...testForm, totalMarks: e.target.value })}
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={testForm.subject}
                      onChange={(e) => setTestForm({ ...testForm, subject: e.target.value })}
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2 text-sm focus:border-navy focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Test Date
                    </label>
                    <input
                      type="date"
                      value={testForm.testDate}
                      onChange={(e) => setTestForm({ ...testForm, testDate: e.target.value })}
                      className="w-full rounded-xl border border-line bg-paper px-3.5 py-2 text-sm focus:border-navy focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="w-full">
                      <ToggleSwitch
                        checked={testForm.showResultsPublicly}
                        onChange={(val) => setTestForm({ ...testForm, showResultsPublicly: val })}
                        label="Show Marks Publicly"
                      />
                    </div>
                  </div>
                </div>

                <input
                  type="text"
                  value={testForm.description}
                  onChange={(e) => setTestForm({ ...testForm, description: e.target.value })}
                  placeholder="Optional short note about syllabus or topics covered..."
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2 text-sm focus:border-navy focus:bg-white focus:outline-none"
                />
              </div>

              {/* Step 2: Dual PDF Dropzones */}
              <div className="space-y-3 border-t border-line pt-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                  Step 2 &bull; Upload Question &amp; Answer PDFs
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      label: 'Question Paper PDF',
                      file: questionFile,
                      setter: setQuestionFile,
                      accent: 'border-navy/30 hover:bg-navy/5',
                      iconColor: 'text-navy',
                    },
                    {
                      label: 'Answer Sheet PDF',
                      file: answerFile,
                      setter: setAnswerFile,
                      accent: 'border-emerald-wa/40 hover:bg-emerald-50/40',
                      iconColor: 'text-emerald-wa',
                    },
                  ].map((zone) => (
                    <label
                      key={zone.label}
                      className={`block cursor-pointer rounded-2xl border-2 border-dashed ${zone.accent} bg-paper p-5 text-center transition-colors`}
                    >
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={(e) => zone.setter(e.target.files?.[0] || null)}
                        className="sr-only"
                      />
                      <FileText className={`mx-auto h-6 w-6 mb-1.5 ${zone.iconColor}`} />
                      <p className="text-xs font-semibold text-navy">{zone.label}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {zone.file
                          ? `${zone.file.name} (${formatBytes(zone.file.size)})`
                          : editingTestId
                            ? 'Click to replace PDF (optional)'
                            : 'Click to browse PDF file'}
                      </p>
                    </label>
                  ))}
                </div>
              </div>

              {/* Step 3: Student Marks */}
              <div className="space-y-3 border-t border-line pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                      Step 3 &bull; Student Names &amp; Marks ({validFormRows.length} ready)
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Adding Email ID is optional — it highlights &ldquo;You&rdquo; on that
                      student&apos;s personal dashboard.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addResultRow}
                    className="inline-flex items-center gap-1 rounded-lg border border-navy bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-parchment"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Row</span>
                  </button>
                </div>

                {/* Bulk Paste */}
                <div className="rounded-xl border border-dashed border-gold/50 bg-parchment/50 p-3.5 space-y-2">
                  <textarea
                    rows={2}
                    value={bulkMarksText}
                    onChange={(e) => setBulkMarksText(e.target.value)}
                    placeholder="Quick bulk paste (one student per line): Riya Sen, 46   OR   Arjun Das, arjun@gmail.com, 42, Good"
                    className="w-full rounded-lg border border-line bg-white px-3 py-2 text-xs focus:border-navy focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={parseBulkMarks}
                    className="rounded-lg bg-navy px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-navy-soft"
                  >
                    Import Pasted List
                  </button>
                </div>

                <div className="space-y-2">
                  {testForm.results.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl bg-paper p-2.5 border border-line"
                    >
                      <input
                        type="text"
                        placeholder="Student Name"
                        value={row.studentName}
                        onChange={(e) => updateResultRow(idx, 'studentName', e.target.value)}
                        className="sm:col-span-4 rounded-lg border border-line bg-white px-3 py-2 text-xs focus:border-navy focus:outline-none"
                      />
                      <input
                        type="email"
                        placeholder="Email (optional)"
                        value={row.email}
                        onChange={(e) => updateResultRow(idx, 'email', e.target.value)}
                        className="sm:col-span-3 rounded-lg border border-line bg-white px-3 py-2 text-xs focus:border-navy focus:outline-none"
                      />
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        placeholder="Marks"
                        value={row.marks}
                        onChange={(e) => updateResultRow(idx, 'marks', e.target.value)}
                        className="sm:col-span-2 rounded-lg border border-line bg-white px-3 py-2 text-xs focus:border-navy focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Remarks"
                        value={row.remarks}
                        onChange={(e) => updateResultRow(idx, 'remarks', e.target.value)}
                        className="sm:col-span-2 rounded-lg border border-line bg-white px-3 py-2 text-xs focus:border-navy focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeResultRow(idx)}
                        className="sm:col-span-1 flex justify-center p-1.5 text-slate-400 hover:text-red-700"
                        aria-label="Remove row"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={testBusy}
                className="rounded-xl bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
              >
                {testBusy
                  ? 'Publishing Test...'
                  : editingTestId
                    ? 'Save Test Changes'
                    : 'Publish Mock Test'}
              </button>
            </form>

            {/* Published Tests Cards */}
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-navy">
                Published Mock Tests ({tests.length})
              </h2>
              {testsLoading ? (
                <ListSkeleton rows={2} />
              ) : tests.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-slate-500">
                  No mock tests published yet.
                </div>
              ) : (
                tests.map((t) => {
                  const isOpen = expandedTestId === t._id;
                  return (
                    <article
                      key={t._id}
                      className="rounded-2xl border border-line bg-white overflow-hidden shadow-sm"
                    >
                      <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold mb-1">
                            <span className="rounded-full bg-parchment px-2.5 py-0.5 text-navy">
                              {t.board}
                            </span>
                            <span className="text-slate-400">{formatDate(t.testDate)}</span>
                            <span className="text-gold">Full Marks: {t.totalMarks}</span>
                            <span className="rounded-full bg-emerald-50 text-emerald-800 px-2 py-0.5">
                              {t.showResultsPublicly ? 'Public Results' : 'Portal-Only'}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-bold text-navy">{t.title}</h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                            <span>{t.stats?.participants || 0} student(s)</span>
                            {t.stats?.highest !== null && (
                              <span className="inline-flex items-center gap-1 text-gold font-semibold">
                                <Trophy className="h-3.5 w-3.5" /> High: {t.stats.highest}
                              </span>
                            )}
                            {t.stats?.average !== null && <span>Avg: {t.stats.average}</span>}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {t.hasQuestionPdf && (
                            <button
                              type="button"
                              onClick={() =>
                                setReaderState({
                                  title: `${t.title} — Question Paper`,
                                  metaUrl: `/api/tests/${t._id}/meta/question`,
                                  pageUrlBase: `/api/tests/${t._id}/page/question`,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-soft"
                            >
                              <FileText className="h-3.5 w-3.5 text-gold-light" />
                              <span>Question</span>
                            </button>
                          )}
                          {t.hasAnswerPdf && (
                            <button
                              type="button"
                              onClick={() =>
                                setReaderState({
                                  title: `${t.title} — Answer Sheet`,
                                  metaUrl: `/api/tests/${t._id}/meta/answer`,
                                  pageUrlBase: `/api/tests/${t._id}/page/answer`,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-navy bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-parchment"
                            >
                              <FileText className="h-3.5 w-3.5 text-emerald-wa" />
                              <span>Answer</span>
                            </button>
                          )}
                          {t.results.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedTestId(isOpen ? null : t._id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-parchment"
                            >
                              <span>Marks</span>
                              {isOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => startEditTest(t)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-parchment hover:text-navy"
                            aria-label="Edit test"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTest(t._id, t.title)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                            aria-label="Delete test"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="border-t border-line overflow-x-auto bg-paper">
                          <table className="w-full text-xs">
                            <thead className="text-left uppercase tracking-wider text-slate-500 border-b border-line">
                              <tr>
                                <th className="px-5 py-2.5">Rank</th>
                                <th className="px-5 py-2.5">Name</th>
                                <th className="px-5 py-2.5">Email</th>
                                <th className="px-5 py-2.5">Marks</th>
                                <th className="px-5 py-2.5">Remarks</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                              {t.results.map((r, idx) => (
                                <tr key={`${r.studentName}-${idx}`}>
                                  <td className="px-5 py-2 font-semibold">#{idx + 1}</td>
                                  <td className="px-5 py-2 font-semibold text-navy">
                                    {r.studentName}
                                  </td>
                                  <td className="px-5 py-2 text-slate-500">{r.email || '—'}</td>
                                  <td className="px-5 py-2 font-bold tabular-nums text-navy">
                                    {r.marks} / {t.totalMarks}
                                  </td>
                                  <td className="px-5 py-2 text-slate-600">{r.remarks || '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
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
      />
    </>
  );
}
