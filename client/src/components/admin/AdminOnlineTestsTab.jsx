import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  FileQuestion,
  Plus,
  Search,
  Send,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import ThemedSelect from '../ThemedSelect.jsx';
import { ConfirmDialog, EmptyState, StatusBadge } from './AdminUi.jsx';
import { apiRequest, formatDate } from '../../api/client.js';
import { COURSE_BOARDS } from '../../config/site.js';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function toLocalDateTimeInput(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function makeEmptyQuestion(type) {
  if (type === 'mcq') {
    return { type: 'mcq', prompt: '', marks: 1, options: ['', '', '', ''], correctIndex: 0 };
  }
  if (type === 'fill_blank') {
    return { type: 'fill_blank', prompt: '', marks: 1, correctAnswer: '' };
  }
  return { type: 'short_answer', prompt: '', marks: 5, rubricNote: '' };
}

function makeEmptyForm() {
  return {
    title: '',
    board: 'All Boards',
    subject: 'English Language & Literature',
    description: '',
    startTime: '',
    endTime: '',
    durationMinutes: 30,
    questions: [makeEmptyQuestion('mcq')],
    registeredStudents: [],
  };
}

export default function AdminOnlineTestsTab({
  tests = [],
  loading = false,
  knownStudents = [],
  onReload,
  showToast,
  builderSignal = 0,
}) {
  // viewMode: 'list' | 'builder' | 'grade'
  const [viewMode, setViewMode] = useState('list');
  const [phaseFilter, setPhaseFilter] = useState('all'); // 'all' | 'live' | 'upcoming' | 'closed' | 'needs_review'
  const [search, setSearch] = useState('');

  // Builder state
  const [editingId, setEditingId] = useState(null);
  const [editingLockedQuestions, setEditingLockedQuestions] = useState(false);
  const [form, setForm] = useState(makeEmptyForm);
  const [studentDraft, setStudentDraft] = useState({ name: '', email: '' });
  const [bulkStudentsText, setBulkStudentsText] = useState('');
  const [busy, setBusy] = useState(false);

  // Grading state
  const [gradingTestId, setGradingTestId] = useState(null);
  const [gradingData, setGradingData] = useState(null);
  const [gradingLoading, setGradingLoading] = useState(false);
  const [activeSubId, setActiveSubId] = useState(null);
  const [gradeInputs, setGradeInputs] = useState({});
  const [teacherRemarks, setTeacherRemarks] = useState('');
  const [gradeSaving, setGradeSaving] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const boardOptions = useMemo(
    () => ['All Boards', ...COURSE_BOARDS].map((b) => ({ value: b, label: b })),
    []
  );

  useEffect(() => {
    if (builderSignal > 0) {
      openNewBuilder();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [builderSignal]);

  const totalFormMarks = useMemo(
    () =>
      Math.round(form.questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) * 100) / 100,
    [form.questions]
  );

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter((t) => {
      if (phaseFilter === 'live' && t.phase !== 'live') return false;
      if (phaseFilter === 'upcoming' && t.phase !== 'upcoming') return false;
      if (phaseFilter === 'closed' && t.phase !== 'closed') return false;
      if (phaseFilter === 'needs_review' && !(t.stats?.pendingReviewCount > 0)) return false;
      if (!q) return true;
      return (
        (t.title || '').toLowerCase().includes(q) ||
        (t.board || '').toLowerCase().includes(q) ||
        (t.subject || '').toLowerCase().includes(q)
      );
    });
  }, [tests, phaseFilter, search]);

  function openNewBuilder() {
    setEditingId(null);
    setEditingLockedQuestions(false);
    setForm(makeEmptyForm());
    setStudentDraft({ name: '', email: '' });
    setBulkStudentsText('');
    setViewMode('builder');
  }

  function openEditBuilder(t) {
    setEditingId(t._id);
    const attemptCount = (t.stats?.submittedCount || 0) + (t.stats?.inProgressCount || 0);
    setEditingLockedQuestions(attemptCount > 0);
    setForm({
      title: t.title || '',
      board: t.board || 'All Boards',
      subject: t.subject || 'English Language & Literature',
      description: t.description || '',
      startTime: toLocalDateTimeInput(t.startTime),
      endTime: toLocalDateTimeInput(t.endTime),
      durationMinutes: t.durationMinutes || 30,
      questions: (t.questions || []).map((q) => ({
        type: q.type,
        prompt: q.prompt || '',
        marks: q.marks || 1,
        options: q.type === 'mcq' ? [...(q.options || ['', '', '', ''])] : ['', '', '', ''],
        correctIndex: q.correctIndex ?? 0,
        correctAnswer: q.correctAnswer || '',
        rubricNote: q.rubricNote || '',
      })),
      registeredStudents: (t.registeredStudents || []).map((s) => ({
        name: s.name,
        email: s.email,
      })),
    });
    setViewMode('builder');
  }

  function updateQuestion(idx, patch) {
    setForm((prev) => {
      const next = [...prev.questions];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, questions: next };
    });
  }

  function updateOption(qIdx, optIdx, val) {
    setForm((prev) => {
      const next = [...prev.questions];
      const opts = [...(next[qIdx].options || ['', '', '', ''])];
      opts[optIdx] = val;
      next[qIdx] = { ...next[qIdx], options: opts };
      return { ...prev, questions: next };
    });
  }

  function addStudent() {
    const email = studentDraft.email.trim().toLowerCase();
    const name = studentDraft.name.trim() || email.split('@')[0];
    if (!email || !email.includes('@')) {
      showToast('Enter a valid student email ID.', 'error');
      return;
    }
    setForm((prev) => {
      if (prev.registeredStudents.some((s) => s.email === email)) return prev;
      return { ...prev, registeredStudents: [...prev.registeredStudents, { name, email }] };
    });
    setStudentDraft({ name: '', email: '' });
  }

  function addAllKnownStudents() {
    if (!knownStudents.length) {
      showToast('No registered student accounts found yet.', 'error');
      return;
    }
    setForm((prev) => {
      const existing = new Set(prev.registeredStudents.map((s) => s.email.toLowerCase()));
      const additions = knownStudents
        .filter((s) => s.email && !existing.has(s.email.toLowerCase()))
        .map((s) => ({ name: s.name || s.email.split('@')[0], email: s.email.toLowerCase() }));
      return { ...prev, registeredStudents: [...prev.registeredStudents, ...additions] };
    });
    showToast('Added all registered students to this test.');
  }

  function parseBulkStudents() {
    const lines = bulkStudentsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const additions = [];
    for (const line of lines) {
      const parts = line.split(/[,\t|]/).map((p) => p.trim());
      const emailPart = parts.find((p) => p.includes('@'));
      if (!emailPart) continue;
      const namePart = parts.find((p) => p !== emailPart) || emailPart.split('@')[0];
      additions.push({ name: namePart, email: emailPart.toLowerCase() });
    }
    if (additions.length === 0) {
      showToast('No valid "Name, email" lines detected.', 'error');
      return;
    }
    setForm((prev) => {
      const map = new Map(prev.registeredStudents.map((s) => [s.email, s]));
      for (const a of additions) {
        if (!map.has(a.email)) map.set(a.email, a);
      }
      return { ...prev, registeredStudents: Array.from(map.values()) };
    });
    setBulkStudentsText('');
    showToast(`Added ${additions.length} student(s).`);
  }

  async function handleSubmitBuilder(e) {
    e.preventDefault();
    if (!form.startTime) {
      showToast('Please select a start date and time.', 'error');
      return;
    }
    if (form.registeredStudents.length === 0) {
      showToast('Please register at least one student.', 'error');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        startTime: new Date(form.startTime).toISOString(),
        endTime: form.endTime ? new Date(form.endTime).toISOString() : null,
        durationMinutes: Number(form.durationMinutes),
      };
      if (editingId && editingLockedQuestions) {
        delete payload.questions;
      }
      if (editingId) {
        const res = await apiRequest(`/online-tests/${editingId}`, {
          method: 'PUT',
          body: payload,
        });
        showToast(res.message || 'Online test updated.');
      } else {
        const res = await apiRequest('/online-tests', {
          method: 'POST',
          body: payload,
        });
        showToast(res.message || 'Online test scheduled.');
      }
      setViewMode('list');
      onReload?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/online-tests/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Online test deleted.');
      if (gradingTestId === deleteTarget._id) {
        setGradingTestId(null);
        setGradingData(null);
        setViewMode('list');
      }
      setDeleteTarget(null);
      onReload?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function togglePublishMarks(t) {
    try {
      const res = await apiRequest(`/online-tests/${t._id}/publish-marks`, {
        method: 'PATCH',
        body: { marksPublished: !t.marksPublished },
      });
      showToast(res.message);
      onReload?.();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  const openGrading = useCallback(
    async (testId, preserveSubId = null) => {
      setGradingTestId(testId);
      setViewMode('grade');
      setGradingLoading(true);
      setActiveSubId(preserveSubId);
      try {
        const data = await apiRequest(`/online-tests/${testId}/submissions`);
        setGradingData(data);
        const preserved = preserveSubId
          ? data.roster.find((r) => r.submission?._id === preserveSubId)?.submission
          : null;
        const target =
          preserved ||
          data.roster.find((r) => r.submission && r.submission.status !== 'in_progress')?.submission;
        if (target) {
          setActiveSubId(target._id);
          const map = {};
          for (const a of target.answers || []) {
            map[String(a.questionId)] = {
              marksAwarded: a.marksAwarded ?? '',
              feedback: a.feedback || '',
            };
          }
          setGradeInputs(map);
          setTeacherRemarks(target.teacherRemarks || '');
        }
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setGradingLoading(false);
      }
    },
    [showToast]
  );

  function selectSubmission(sub) {
    setActiveSubId(sub._id);
    const map = {};
    for (const a of sub.answers || []) {
      map[String(a.questionId)] = {
        marksAwarded: a.marksAwarded ?? '',
        feedback: a.feedback || '',
      };
    }
    setGradeInputs(map);
    setTeacherRemarks(sub.teacherRemarks || '');
  }

  async function saveEvaluation() {
    if (!activeSubId || !gradingData) return;
    setGradeSaving(true);
    try {
      const grades = gradingData.test.questions
        .filter((q) => q.type === 'short_answer')
        .map((q) => ({
          questionId: q._id,
          marksAwarded: Number(gradeInputs[String(q._id)]?.marksAwarded || 0),
          feedback: gradeInputs[String(q._id)]?.feedback || '',
        }));
      const res = await apiRequest(`/online-tests/submissions/${activeSubId}/grade`, {
        method: 'PUT',
        body: { grades, teacherRemarks },
      });
      showToast(res.message);
      await openGrading(gradingTestId, activeSubId);
      onReload?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setGradeSaving(false);
    }
  }

  const activeSubmission = useMemo(() => {
    if (!gradingData || !activeSubId) return null;
    return (gradingData.submissions || []).find((s) => s._id === activeSubId) || null;
  }, [gradingData, activeSubId]);

  // ============ DEDICATED FULL-WIDTH BUILDER VIEW ============
  if (viewMode === 'builder') {
    return (
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-parchment"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Online Tests
          </button>
          <span className="text-xs font-bold text-gold">
            {form.questions.length} question{form.questions.length === 1 ? '' : 's'} &bull;{' '}
            {totalFormMarks} total marks &bull; {form.registeredStudents.length} registered
          </span>
        </div>

        <form
          onSubmit={handleSubmitBuilder}
          className="rounded-2xl border border-line bg-white p-6 sm:p-7 shadow-sm space-y-6"
        >
          <div className="border-b border-line pb-4">
            <h2 className="font-display text-xl font-bold text-navy flex items-center gap-2">
              <FileQuestion className="h-5 w-5 text-gold" />
              {editingId ? 'Edit Online Timed Test' : 'Schedule New Online Timed Test'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              MCQ &amp; Fill-in-the-Blank auto-grade on submit. Short Answers wait for manual grading.
              Marks remain hidden until you publish them.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Test Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Sunday Weekly Test #05 — Prepositions"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>
            <div className="relative z-30">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Board</label>
              <ThemedSelect
                value={form.board}
                onChange={(val) => setForm({ ...form, board: val })}
                options={boardOptions}
                variant="light"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 rounded-2xl border border-gold/30 bg-parchment/55 p-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Start Date &amp; Time * (locked before this)
              </label>
              <input
                type="datetime-local"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                End Window (optional)
              </label>
              <input
                type="datetime-local"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Time Limit (Minutes) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={300}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Optional instructions shown before students start..."
            className="w-full rounded-xl border border-line bg-paper px-3.5 py-2 text-sm focus:border-navy focus:bg-white focus:outline-none"
          />

          {/* Questions */}
          <div className="space-y-4 border-t border-line pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-navy">
                  Questions ({form.questions.length}) &bull; {totalFormMarks} Marks
                </h3>
                <p className="text-[11px] text-slate-500">
                  {editingId && editingLockedQuestions
                    ? 'Questions are locked because students have already attempted this test. Schedule & student list remain editable.'
                    : 'Choose MCQ, Fill in the Blanks, or Short Answer.'}
                </p>
              </div>
              {!(editingId && editingLockedQuestions) && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        questions: [...p.questions, makeEmptyQuestion('mcq')],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-soft"
                  >
                    <Plus className="h-3.5 w-3.5" /> MCQ
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        questions: [...p.questions, makeEmptyQuestion('fill_blank')],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-gold px-3 py-1.5 text-xs font-semibold text-navy-deep hover:bg-gold-bright"
                  >
                    <Plus className="h-3.5 w-3.5" /> Fill in Blank
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        questions: [...p.questions, makeEmptyQuestion('short_answer')],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-navy px-3 py-1.5 text-xs font-semibold text-navy hover:bg-parchment"
                  >
                    <Plus className="h-3.5 w-3.5" /> Short Answer
                  </button>
                </div>
              )}
            </div>

            <fieldset
              disabled={Boolean(editingId && editingLockedQuestions)}
              className="space-y-4 disabled:opacity-70"
            >
              {form.questions.map((q, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-line bg-paper/75 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-bold text-gold-light">
                        Q{idx + 1}
                      </span>
                      <span className="text-xs font-bold uppercase tracking-wider text-navy">
                        {q.type === 'mcq'
                          ? 'Multiple Choice'
                          : q.type === 'fill_blank'
                            ? 'Fill in the Blank'
                            : 'Short Answer'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-semibold text-slate-600">Marks:</label>
                      <input
                        type="number"
                        min={0.5}
                        max={100}
                        step="0.5"
                        value={q.marks}
                        onChange={(e) => updateQuestion(idx, { marks: e.target.value })}
                        className="w-16 rounded-lg border border-line bg-white px-2 py-1 text-xs font-bold text-navy text-center"
                      />
                      {form.questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              questions: p.questions.filter((_, i) => i !== idx),
                            }))
                          }
                          className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          title="Remove question"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    required
                    value={q.prompt}
                    onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                    placeholder={
                      q.type === 'fill_blank'
                        ? 'e.g., Neither the captain nor his players _____ willing to lose.'
                        : 'Enter the question...'
                    }
                    className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm focus:border-navy focus:outline-none"
                  />

                  {q.type === 'mcq' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {OPTION_LETTERS.map((letter, optIdx) => {
                        const isRight = Number(q.correctIndex) === optIdx;
                        return (
                          <div
                            key={letter}
                            className={`flex items-center gap-2 rounded-lg border p-2 ${
                              isRight
                                ? 'border-emerald-wa bg-emerald-50/70'
                                : 'border-line bg-white'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => updateQuestion(idx, { correctIndex: optIdx })}
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                isRight
                                  ? 'bg-emerald-wa text-white'
                                  : 'bg-parchment text-navy hover:bg-gold/30'
                              }`}
                            >
                              {letter}
                            </button>
                            <input
                              type="text"
                              required
                              value={q.options?.[optIdx] || ''}
                              onChange={(e) => updateOption(idx, optIdx, e.target.value)}
                              placeholder={`Option ${letter}`}
                              className="w-full bg-transparent text-xs sm:text-sm focus:outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'fill_blank' && (
                    <input
                      type="text"
                      required
                      value={q.correctAnswer}
                      onChange={(e) => updateQuestion(idx, { correctAnswer: e.target.value })}
                      placeholder="Accepted answer(s), comma-separated (case-insensitive)..."
                      className="w-full rounded-lg border border-emerald-300 bg-emerald-50/50 px-3 py-2 text-sm focus:border-emerald-wa focus:outline-none"
                    />
                  )}

                  {q.type === 'short_answer' && (
                    <input
                      type="text"
                      value={q.rubricNote || ''}
                      onChange={(e) => updateQuestion(idx, { rubricNote: e.target.value })}
                      placeholder="Optional teacher rubric note (hidden from students)..."
                      className="w-full rounded-lg border border-line bg-white px-3 py-2 text-xs focus:border-navy focus:outline-none"
                    />
                  )}
                </div>
              ))}
            </fieldset>
          </div>

          {/* Registered Students */}
          <div className="space-y-3 border-t border-line pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-navy flex items-center gap-2">
                <Users className="h-4 w-4 text-gold" />
                Registered Students ({form.registeredStudents.length})
              </h3>
              <button
                type="button"
                onClick={addAllKnownStudents}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gold bg-amber-50 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-amber-100"
              >
                <UserCheck className="h-3.5 w-3.5 text-gold" />
                Add All Registered ({knownStudents.length})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={studentDraft.name}
                onChange={(e) => setStudentDraft({ ...studentDraft, name: e.target.value })}
                placeholder="Student Name"
                className="sm:col-span-4 rounded-xl border border-line bg-paper px-3 py-2 text-xs"
              />
              <input
                type="email"
                value={studentDraft.email}
                onChange={(e) => setStudentDraft({ ...studentDraft, email: e.target.value })}
                placeholder="student@gmail.com"
                className="sm:col-span-6 rounded-xl border border-line bg-paper px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={addStudent}
                className="sm:col-span-2 rounded-xl bg-navy px-3 py-2 text-xs font-semibold text-white hover:bg-navy-soft"
              >
                + Add
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                value={bulkStudentsText}
                onChange={(e) => setBulkStudentsText(e.target.value)}
                placeholder={'Bulk paste (one per line):\nRiya Sen, riya@gmail.com\nArjun Das, arjun@gmail.com'}
                className="flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={parseBulkStudents}
                className="rounded-xl border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-parchment shrink-0"
              >
                Add Bulk List
              </button>
            </div>

            {form.registeredStudents.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {form.registeredStudents.map((s) => (
                  <span
                    key={s.email}
                    className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-parchment px-3 py-1 text-[11px]"
                  >
                    <strong className="text-navy">{s.name}</strong>
                    <span className="text-slate-500">({s.email})</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          registeredStudents: p.registeredStudents.filter(
                            (x) => x.email !== s.email
                          ),
                        }))
                      }
                      className="text-slate-400 hover:text-red-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="rounded-xl border border-line bg-white px-5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-parchment"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-navy px-6 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft disabled:opacity-60"
            >
              {busy
                ? 'Saving Test...'
                : editingId
                  ? 'Save Changes'
                  : 'Schedule & Publish Test'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ============ DEDICATED SPLIT-PANE GRADING DESK ============
  if (viewMode === 'grade') {
    return (
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setViewMode('list');
              setGradingTestId(null);
              setGradingData(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-parchment"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Online Tests
          </button>
          {gradingData?.test && (
            <button
              type="button"
              onClick={() => togglePublishMarks(gradingData.test)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                gradingData.test.marksPublished
                  ? 'bg-emerald-wa text-white hover:bg-[#146340]'
                  : 'bg-gold text-navy-deep hover:bg-gold-bright'
              }`}
            >
              {gradingData.test.marksPublished ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Hide Published Marks
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" /> Publish Marks to Students
                </>
              )}
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-5">
          <div className="border-b border-line pb-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">
              Teacher Evaluation Desk
            </p>
            <h2 className="font-display text-xl font-bold text-navy mt-0.5">
              {gradingData?.test?.title || 'Loading submissions...'}
            </h2>
          </div>

          {gradingLoading ? (
            <p className="text-sm text-slate-500 py-8 text-center">Loading student submissions...</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 space-y-2 max-h-[600px] overflow-y-auto pr-1">
                {(gradingData?.roster || []).map((row) => {
                  const sub = row.submission;
                  const active = sub && sub._id === activeSubId;
                  return (
                    <button
                      key={row.email}
                      type="button"
                      disabled={!sub || sub.status === 'in_progress'}
                      onClick={() => sub && selectSubmission(sub)}
                      className={`w-full text-left rounded-xl border p-3 transition-all ${
                        active
                          ? 'border-navy bg-parchment shadow-xs'
                          : 'border-line bg-paper hover:border-gold/60'
                      } ${!sub || sub.status === 'in_progress' ? 'opacity-60 cursor-default' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-navy truncate">{row.name}</span>
                        {!sub ? (
                          <StatusBadge tone="muted">Not Started</StatusBadge>
                        ) : sub.status === 'in_progress' ? (
                          <StatusBadge tone="gold">In Progress</StatusBadge>
                        ) : sub.needsManualReview ? (
                          <StatusBadge tone="danger">Needs Review</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">
                            {sub.totalAwarded} / {sub.maxMarks}
                          </StatusBadge>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{row.email}</p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-8 space-y-4">
                {!activeSubmission ? (
                  <EmptyState
                    icon={FileQuestion}
                    title="Select a submitted student"
                    description="Pick a student from the left roster to review auto-graded answers and enter short-answer marks."
                  />
                ) : (
                  <>
                    <div className="rounded-2xl bg-navy-mesh text-white p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs text-gold-light font-semibold">
                          {activeSubmission.studentName} ({activeSubmission.studentEmail})
                        </p>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          Submitted {new Date(activeSubmission.submittedAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] uppercase tracking-wider text-gold-light">
                          Current Total
                        </p>
                        <p className="font-display text-2xl font-bold tabular-nums">
                          {activeSubmission.totalAwarded} / {activeSubmission.maxMarks}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {gradingData.test.questions.map((q, i) => {
                        const ans = (activeSubmission.answers || []).find(
                          (a) => String(a.questionId) === String(q._id)
                        );
                        return (
                          <div
                            key={q._id}
                            className="rounded-xl border border-line bg-paper/60 p-4 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-navy">
                                Q{i + 1}.{' '}
                                {q.type === 'mcq'
                                  ? 'MCQ'
                                  : q.type === 'fill_blank'
                                    ? 'Fill in Blank'
                                    : 'Short Answer'}{' '}
                                ({q.marks}m)
                              </span>
                              {q.type !== 'short_answer' ? (
                                <span
                                  className={`inline-flex items-center gap-1 font-bold ${
                                    ans?.isCorrect ? 'text-emerald-wa' : 'text-red-700'
                                  }`}
                                >
                                  {ans?.isCorrect ? (
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  ) : (
                                    <XCircle className="h-3.5 w-3.5" />
                                  )}
                                  Auto: {ans?.marksAwarded ?? 0} / {q.marks}
                                </span>
                              ) : (
                                <span className="font-semibold text-gold">Manual grading</span>
                              )}
                            </div>

                            <p className="text-sm text-navy font-medium">{q.prompt}</p>

                            {q.type === 'mcq' && (
                              <p className="text-xs text-slate-600">
                                Selected:{' '}
                                <strong>
                                  {ans?.selectedIndex !== null && ans?.selectedIndex !== undefined
                                    ? `${OPTION_LETTERS[ans.selectedIndex]}. ${q.options?.[ans.selectedIndex]}`
                                    : 'No answer'}
                                </strong>{' '}
                                &bull; Correct:{' '}
                                <strong className="text-emerald-800">
                                  {OPTION_LETTERS[q.correctIndex]}. {q.options?.[q.correctIndex]}
                                </strong>
                              </p>
                            )}

                            {q.type === 'fill_blank' && (
                              <p className="text-xs text-slate-600">
                                Wrote: <strong>{ans?.textAnswer || '(blank)'}</strong> &bull;
                                Accepted:{' '}
                                <strong className="text-emerald-800">{q.correctAnswer}</strong>
                              </p>
                            )}

                            {q.type === 'short_answer' && (
                              <div className="space-y-2 pt-1">
                                <div className="rounded-lg bg-white border border-line p-3 text-sm text-slate-700 whitespace-pre-wrap">
                                  {ans?.textAnswer || '(No answer submitted)'}
                                </div>
                                {q.rubricNote && (
                                  <p className="text-[11px] text-slate-500">
                                    Rubric: {q.rubricNote}
                                  </p>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                  <div className="sm:col-span-4">
                                    <label className="block text-[11px] font-semibold text-navy mb-0.5">
                                      Marks (0 – {q.marks})
                                    </label>
                                    <input
                                      type="number"
                                      min={0}
                                      max={q.marks}
                                      step="0.5"
                                      value={gradeInputs[String(q._id)]?.marksAwarded ?? ''}
                                      onChange={(e) =>
                                        setGradeInputs((prev) => ({
                                          ...prev,
                                          [String(q._id)]: {
                                            ...prev[String(q._id)],
                                            marksAwarded: e.target.value,
                                          },
                                        }))
                                      }
                                      className="w-full rounded-lg border border-navy/30 bg-white px-2.5 py-1.5 text-sm font-bold text-navy"
                                    />
                                  </div>
                                  <div className="sm:col-span-8">
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                      Feedback (optional)
                                    </label>
                                    <input
                                      type="text"
                                      value={gradeInputs[String(q._id)]?.feedback || ''}
                                      onChange={(e) =>
                                        setGradeInputs((prev) => ({
                                          ...prev,
                                          [String(q._id)]: {
                                            ...prev[String(q._id)],
                                            feedback: e.target.value,
                                          },
                                        }))
                                      }
                                      placeholder="Short feedback..."
                                      className="w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-2 pt-3 border-t border-line">
                      <label className="block text-xs font-semibold text-navy">
                        Overall Teacher Remarks
                      </label>
                      <input
                        type="text"
                        value={teacherRemarks}
                        onChange={(e) => setTeacherRemarks(e.target.value)}
                        placeholder="e.g., Excellent grammar accuracy; elaborate more on textual evidence."
                        className="w-full rounded-xl border border-line bg-paper px-3.5 py-2 text-sm"
                      />
                      <button
                        type="button"
                        disabled={gradeSaving}
                        onClick={saveEvaluation}
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-wa px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#146340] disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {gradeSaving ? 'Saving Evaluation...' : 'Save Evaluation'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============ CLEAN LIST VIEW ============
  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'live', label: 'Live Now' },
            { id: 'upcoming', label: 'Scheduled' },
            { id: 'needs_review', label: 'Needs Review' },
            { id: 'closed', label: 'Closed' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setPhaseFilter(f.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                phaseFilter === f.id
                  ? 'bg-navy text-white border-navy'
                  : 'bg-white text-slate-600 border-line hover:border-gold/60'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search online tests..."
              className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={openNewBuilder}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> New Online Test
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 py-8 text-center">Loading online tests...</p>
      ) : filteredTests.length === 0 ? (
        <EmptyState
          icon={FileQuestion}
          title="No online timed tests found"
          description="Create timed MCQ, Fill in the Blank, and Short Answer exams with scheduled question unlock and manual marks publishing."
          actionLabel="Schedule First Online Test"
          onAction={openNewBuilder}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredTests.map((t) => {
            const subCount = t.stats?.submittedCount || 0;
            const regCount = t.stats?.registeredCount || 0;
            const progressPct = regCount > 0 ? Math.min(100, Math.round((subCount / regCount) * 100)) : 0;
            return (
              <article
                key={t._id}
                className="rounded-2xl border border-line bg-white p-5 shadow-xs space-y-3 card-lift"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <StatusBadge
                        tone={
                          t.phase === 'live'
                            ? 'success'
                            : t.phase === 'upcoming'
                              ? 'gold'
                              : 'muted'
                        }
                      >
                        {t.phase === 'live'
                          ? 'LIVE NOW'
                          : t.phase === 'upcoming'
                            ? 'Scheduled'
                            : 'Closed'}
                      </StatusBadge>
                      <StatusBadge>{t.board}</StatusBadge>
                      {t.stats?.pendingReviewCount > 0 && (
                        <StatusBadge tone="danger">
                          {t.stats.pendingReviewCount} pending review
                        </StatusBadge>
                      )}
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-gold" />
                        {new Date(t.startTime).toLocaleString('en-IN')} ({t.durationMinutes} min)
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-navy">{t.title}</h3>
                    <p className="text-xs text-slate-500">
                      {t.stats?.questionCount || 0} questions &bull;{' '}
                      <strong className="text-navy">{t.totalMarks} marks</strong> &bull; Created{' '}
                      {formatDate(t.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openGrading(t._id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-soft"
                    >
                      <Eye className="h-3.5 w-3.5 text-gold-light" /> View &amp; Grade
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePublishMarks(t)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                        t.marksPublished
                          ? 'bg-emerald-wa text-white hover:bg-[#146340]'
                          : 'border border-gold bg-amber-50 text-navy hover:bg-amber-100'
                      }`}
                    >
                      {t.marksPublished ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" /> Published
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5 text-gold" /> Publish Marks
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditBuilder(t)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-parchment hover:text-navy"
                      title="Edit test"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(t)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"
                      title="Delete test"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Submission Progress Bar */}
                <div className="flex items-center gap-3 pt-1">
                  <div className="flex-1 h-1.5 rounded-full bg-parchment overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-wa transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600 tabular-nums shrink-0">
                    {subCount} / {regCount} submitted ({progressPct}%)
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Online Test?"
        description={`"${deleteTarget?.title || ''}" and all student submissions will be permanently deleted.`}
        confirmLabel="Delete Test"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
