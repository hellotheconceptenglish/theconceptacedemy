import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Edit3,
  FileText,
  Plus,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import { ConfirmDialog, Drawer, EmptyState, StatusBadge, Toggle } from './AdminUi.jsx';
import { ListSkeleton } from '../Skeletons.jsx';
import { apiRequest, formatBytes, formatDate } from '../../api/client.js';

function makeEmptyForm() {
  return {
    title: '',
    board: 'ICSE / ISC',
    subject: 'English Language',
    testDate: new Date().toISOString().slice(0, 10),
    totalMarks: 50,
    description: '',
    showResultsPublicly: true,
    results: [{ studentName: '', email: '', marks: '', remarks: '' }],
  };
}

export default function AdminPdfTestsTab({
  tests,
  loading,
  onReload,
  onOpenReader,
  showToast,
  drawerSignal = 0,
}) {
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(makeEmptyForm);
  const [questionFile, setQuestionFile] = useState(null);
  const [answerFile, setAnswerFile] = useState(null);
  const [bulkMarksText, setBulkMarksText] = useState('');
  const [busy, setBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (drawerSignal > 0) {
      openNew();
    }
  }, [drawerSignal]);

  const filteredTests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tests;
    return tests.filter(
      (t) =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.board || '').toLowerCase().includes(q) ||
        (t.subject || '').toLowerCase().includes(q)
    );
  }, [tests, search]);

  const validFormRows = useMemo(
    () => form.results.filter((r) => r.studentName.trim() && r.marks !== ''),
    [form.results]
  );

  function openNew() {
    setEditingId(null);
    setQuestionFile(null);
    setAnswerFile(null);
    setBulkMarksText('');
    setForm(makeEmptyForm());
    setDrawerOpen(true);
  }

  function openEdit(t) {
    setEditingId(t._id);
    setQuestionFile(null);
    setAnswerFile(null);
    setBulkMarksText('');
    setForm({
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
    setDrawerOpen(true);
  }

  function updateRow(idx, field, val) {
    setForm((prev) => {
      const next = [...prev.results];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, results: next };
    });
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
      setForm((prev) => ({
        ...prev,
        results: [...prev.results.filter((r) => r.studentName.trim() !== ''), ...parsed],
      }));
      setBulkMarksText('');
      showToast(`Imported ${parsed.length} student row(s).`);
    } else {
      showToast('Use format: Name, Marks (or Name, Email, Marks)', 'error');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const cleanedResults = validFormRows.map((r) => ({
        studentName: r.studentName.trim(),
        email: (r.email || '').trim().toLowerCase(),
        marks: Number(r.marks),
        remarks: (r.remarks || '').trim(),
      }));
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('board', form.board);
      fd.append('subject', form.subject);
      fd.append('testDate', form.testDate);
      fd.append('totalMarks', String(form.totalMarks));
      fd.append('description', form.description);
      fd.append('showResultsPublicly', String(form.showResultsPublicly));
      fd.append('results', JSON.stringify(cleanedResults));
      if (questionFile) fd.append('questionPdf', questionFile);
      if (answerFile) fd.append('answerPdf', answerFile);

      if (editingId) {
        await apiRequest(`/tests/${editingId}`, {
          method: 'PUT',
          body: fd,
          isFormData: true,
        });
        showToast('PDF mock test updated.');
      } else {
        await apiRequest('/tests', { method: 'POST', body: fd, isFormData: true });
        showToast('PDF mock test published.');
      }
      setDrawerOpen(false);
      onReload();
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
      await apiRequest(`/tests/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Mock test removed.');
      setDeleteTarget(null);
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search PDF mock tests..."
            className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft shrink-0"
        >
          <Plus className="h-3.5 w-3.5" /> Publish PDF Mock Test
        </button>
      </div>

      {loading ? (
        <ListSkeleton rows={2} />
      ) : filteredTests.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No PDF mock tests yet"
          description="Upload question paper PDFs, answer sheets, and student marks tables."
          actionLabel="Publish First PDF Test"
          onAction={openNew}
        />
      ) : (
        <div className="space-y-4">
          {filteredTests.map((t) => {
            const isOpen = expandedId === t._id;
            return (
              <article
                key={t._id}
                className="rounded-2xl border border-line bg-white overflow-hidden shadow-xs"
              >
                <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <StatusBadge>{t.board}</StatusBadge>
                      <StatusBadge tone={t.showResultsPublicly ? 'success' : 'muted'}>
                        {t.showResultsPublicly ? 'Public Results' : 'Portal-Only'}
                      </StatusBadge>
                      <span className="text-slate-400 font-medium">{formatDate(t.testDate)}</span>
                      <span className="text-gold font-bold">Full Marks: {t.totalMarks}</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-navy">{t.title}</h3>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span>{t.stats?.participants || 0} student(s)</span>
                      {t.stats?.highest !== null && t.stats?.highest !== undefined && (
                        <span className="inline-flex items-center gap-1 text-gold font-semibold">
                          <Trophy className="h-3.5 w-3.5" /> High: {t.stats.highest}
                        </span>
                      )}
                      {t.stats?.average !== null && t.stats?.average !== undefined && (
                        <span>Avg: {t.stats.average}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {t.hasQuestionPdf && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenReader({
                            title: `${t.title} — Question Paper`,
                            metaUrl: `/api/tests/${t._id}/meta/question`,
                            pageUrlBase: `/api/tests/${t._id}/page/question`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-soft"
                      >
                        <FileText className="h-3.5 w-3.5 text-gold-light" /> Question
                      </button>
                    )}
                    {t.hasAnswerPdf && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenReader({
                            title: `${t.title} — Answer Sheet`,
                            metaUrl: `/api/tests/${t._id}/meta/answer`,
                            pageUrlBase: `/api/tests/${t._id}/page/answer`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-navy bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-parchment"
                      >
                        <FileText className="h-3.5 w-3.5 text-emerald-wa" /> Answer
                      </button>
                    )}
                    {t.results?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : t._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-parchment"
                      >
                        Marks
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-parchment hover:text-navy"
                      title="Edit test"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(t)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      title="Delete test"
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
                          <th className="px-5 py-2.5">Student</th>
                          <th className="px-5 py-2.5">Email</th>
                          <th className="px-5 py-2.5">Marks</th>
                          <th className="px-5 py-2.5">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {t.results.map((r, idx) => (
                          <tr key={`${r.studentName}-${idx}`}>
                            <td className="px-5 py-2 font-semibold">#{idx + 1}</td>
                            <td className="px-5 py-2 font-semibold text-navy">{r.studentName}</td>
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
          })}
        </div>
      )}

      {/* Create / Edit PDF Mock Test Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit PDF Mock Test' : 'Publish PDF Mock Test'}
        subtitle="Question PDF, Answer Sheet PDF & student marks ledger"
        icon={ClipboardCheck}
        size="xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-parchment"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="pdf-test-drawer-form"
              disabled={busy}
              className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft disabled:opacity-60"
            >
              {busy ? 'Publishing Test...' : editingId ? 'Save Changes' : 'Publish Mock Test'}
            </button>
          </div>
        }
      >
        <form id="pdf-test-drawer-form" onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Test Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Weekly Mock Test #05 — Prose & Grammar"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Board / Batch
              </label>
              <input
                type="text"
                value={form.board}
                onChange={(e) => setForm({ ...form, board: e.target.value })}
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm"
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
                value={form.totalMarks}
                onChange={(e) => setForm({ ...form, totalMarks: e.target.value })}
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Test Date</label>
              <input
                type="date"
                value={form.testDate}
                onChange={(e) => setForm({ ...form, testDate: e.target.value })}
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <input
            type="text"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Optional short note about syllabus or topics covered..."
            className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm"
          />

          <Toggle
            checked={form.showResultsPublicly}
            onChange={(val) => setForm({ ...form, showResultsPublicly: val })}
            label="Show Marks Publicly"
            sub="Turn ON to display this test's leaderboard on the public Tests & Results page."
          />

          {/* Dual PDF Dropzones */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-line">
            {[
              {
                label: 'Question Paper PDF',
                file: questionFile,
                setter: setQuestionFile,
                tone: 'border-navy/30 hover:bg-navy/5',
              },
              {
                label: 'Answer Sheet PDF',
                file: answerFile,
                setter: setAnswerFile,
                tone: 'border-emerald-wa/40 hover:bg-emerald-50/40',
              },
            ].map((z) => (
              <label
                key={z.label}
                className={`block cursor-pointer rounded-2xl border-2 border-dashed ${z.tone} bg-white p-4 text-center transition-colors`}
              >
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => z.setter(e.target.files?.[0] || null)}
                  className="sr-only"
                />
                <FileText className="mx-auto h-6 w-6 text-gold mb-1" />
                <p className="text-xs font-semibold text-navy">{z.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                  {z.file
                    ? `${z.file.name} (${formatBytes(z.file.size)})`
                    : editingId
                      ? 'Optional replacement'
                      : 'Click to browse PDF'}
                </p>
              </label>
            ))}
          </div>

          {/* Marks Section */}
          <div className="space-y-3 pt-2 border-t border-line">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-navy">
                Student Marks ({validFormRows.length} ready)
              </p>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    results: [...p.results, { studentName: '', email: '', marks: '', remarks: '' }],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-navy bg-white px-2.5 py-1 text-[11px] font-semibold text-navy hover:bg-parchment"
              >
                <Plus className="h-3 w-3" /> Add Row
              </button>
            </div>

            <div className="rounded-xl border border-dashed border-gold/50 bg-parchment/50 p-3 space-y-2">
              <textarea
                rows={2}
                value={bulkMarksText}
                onChange={(e) => setBulkMarksText(e.target.value)}
                placeholder="Bulk paste: Riya Sen, 46   OR   Arjun Das, arjun@gmail.com, 42, Good"
                className="w-full rounded-lg border border-line bg-white px-3 py-2 text-xs focus:border-navy focus:outline-none"
              />
              <button
                type="button"
                onClick={parseBulkMarks}
                className="rounded-lg bg-navy px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-navy-soft"
              >
                Import Pasted List
              </button>
            </div>

            <div className="space-y-2">
              {form.results.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl bg-white p-2.5 border border-line"
                >
                  <input
                    type="text"
                    placeholder="Student Name"
                    value={row.studentName}
                    onChange={(e) => updateRow(idx, 'studentName', e.target.value)}
                    className="sm:col-span-4 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={row.email}
                    onChange={(e) => updateRow(idx, 'email', e.target.value)}
                    className="sm:col-span-3 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    placeholder="Marks"
                    value={row.marks}
                    onChange={(e) => updateRow(idx, 'marks', e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Remarks"
                    value={row.remarks}
                    onChange={(e) => updateRow(idx, 'remarks', e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({ ...p, results: p.results.filter((_, i) => i !== idx) }))
                    }
                    className="sm:col-span-1 flex justify-center p-1 text-slate-400 hover:text-red-700"
                    aria-label="Remove row"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete PDF Mock Test?"
        description={`"${deleteTarget?.title || ''}" and its uploaded PDFs will be removed.`}
        confirmLabel="Delete Test"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
