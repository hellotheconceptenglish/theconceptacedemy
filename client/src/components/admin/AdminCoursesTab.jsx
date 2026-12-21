import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import CourseBookCover from '../CourseBookCover.jsx';
import ThemedSelect from '../ThemedSelect.jsx';
import { TableSkeleton } from '../Skeletons.jsx';
import {
  ConfirmDialog,
  Drawer,
  EmptyState,
  StatusBadge,
  SubTabBar,
  Toggle,
} from './AdminUi.jsx';
import { apiRequest, formatBytes, formatDate } from '../../api/client.js';
import { COURSE_BOARDS } from '../../config/site.js';

const EMPTY_FORM = {
  title: '',
  board: 'ICSE',
  level: '',
  description: '',
  feeLabel: '',
  previewPages: '',
  isPublished: true,
};

export default function AdminCoursesTab({
  courses,
  enrollments,
  loading,
  onReload,
  onOpenReader,
  onOpenGrant,
  showToast,
  drawerSignal = 0,
}) {
  const [subTab, setSubTab] = useState('library'); // 'library' | 'grants'
  const [search, setSearch] = useState('');
  const [boardFilter, setBoardFilter] = useState('All');
  const [grantSearch, setGrantSearch] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);

  const [deleteCourseTarget, setDeleteCourseTarget] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const boardOptions = useMemo(
    () => COURSE_BOARDS.map((b) => ({ value: b, label: b })),
    []
  );

  useEffect(() => {
    if (!thumbFile) return undefined;
    const url = URL.createObjectURL(thumbFile);
    setThumbPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [thumbFile]);

  useEffect(() => {
    if (drawerSignal > 0) {
      setEditingId(null);
      setPdfFile(null);
      setThumbFile(null);
      setThumbPreview('');
      setForm(EMPTY_FORM);
      setDrawerOpen(true);
    }
  }, [drawerSignal]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (boardFilter !== 'All' && c.board !== boardFilter) return false;
      if (!q) return true;
      return (
        (c.title || '').toLowerCase().includes(q) ||
        (c.board || '').toLowerCase().includes(q) ||
        (c.level || '').toLowerCase().includes(q)
      );
    });
  }, [courses, search, boardFilter]);

  const filteredGrants = useMemo(() => {
    const q = grantSearch.trim().toLowerCase();
    if (!q) return enrollments;
    return enrollments.filter(
      (e) =>
        (e.email || '').toLowerCase().includes(q) ||
        (e.note || '').toLowerCase().includes(q) ||
        (e.courseId?.title || '').toLowerCase().includes(q)
    );
  }, [enrollments, grantSearch]);

  function openNew() {
    setEditingId(null);
    setPdfFile(null);
    setThumbFile(null);
    setThumbPreview('');
    setForm(EMPTY_FORM);
    setDrawerOpen(true);
  }

  function openEdit(c) {
    setEditingId(c._id);
    setPdfFile(null);
    setThumbFile(null);
    setThumbPreview(c.thumbnailUrl || '');
    setForm({
      title: c.title || '',
      board: c.board || 'ICSE',
      level: c.level || '',
      description: c.description || '',
      feeLabel: c.feeLabel || '',
      previewPages: c.previewPages ?? '',
      isPublished: c.isPublished !== false,
    });
    setDrawerOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!editingId && !pdfFile) {
      showToast('Please select a PDF file to publish.', 'error');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('board', form.board);
      fd.append('level', form.level);
      fd.append('description', form.description);
      fd.append('feeLabel', form.feeLabel);
      fd.append('previewPages', String(form.previewPages || 3));
      fd.append('isPublished', String(form.isPublished));
      if (pdfFile) fd.append('pdf', pdfFile);
      if (thumbFile) fd.append('thumbnail', thumbFile);

      if (editingId) {
        await apiRequest(`/courses/${editingId}`, {
          method: 'PUT',
          body: fd,
          isFormData: true,
        });
        showToast('Course book updated.');
      } else {
        await apiRequest('/courses', { method: 'POST', body: fd, isFormData: true });
        showToast('New course book published.');
      }
      setDrawerOpen(false);
      setEditingId(null);
      setPdfFile(null);
      setThumbFile(null);
      setThumbPreview('');
      setForm(EMPTY_FORM);
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCourse() {
    if (!deleteCourseTarget) return;
    setConfirmBusy(true);
    try {
      await apiRequest(`/courses/${deleteCourseTarget._id}`, { method: 'DELETE' });
      showToast('Course book deleted.');
      setDeleteCourseTarget(null);
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function handleRevoke() {
    if (!revokeTarget) return;
    setConfirmBusy(true);
    try {
      const res = await apiRequest(`/courses/admin/enrollments/${revokeTarget._id}`, {
        method: 'DELETE',
      });
      showToast(res.message || 'Course access revoked.');
      setRevokeTarget(null);
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Sub-tabs & Primary Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <SubTabBar
          active={subTab}
          onChange={setSubTab}
          tabs={[
            { id: 'library', label: 'Course Library', count: courses.length },
            { id: 'grants', label: 'Active Grants', count: enrollments.length },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenGrant()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-wa px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#146340]"
          >
            <KeyRound className="h-3.5 w-3.5" /> Grant Access
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft"
          >
            <Plus className="h-3.5 w-3.5" /> Upload Course PDF
          </button>
        </div>
      </div>

      {subTab === 'library' ? (
        <>
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['All', ...COURSE_BOARDS].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBoardFilter(b)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                    boardFilter === b
                      ? 'bg-navy text-white border-navy'
                      : 'bg-white text-slate-600 border-line hover:border-gold/60'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search books..."
                className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={3} cols={4} />
          ) : filteredCourses.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No course books found"
              description="Upload your first PDF course book with free preview pages and WhatsApp purchase enquiries."
              actionLabel="Upload Course PDF"
              onAction={openNew}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredCourses.map((c) => {
                const prevCount = Math.min(c.previewPages || 3, c.totalPages || 1);
                const pct = Math.min(100, Math.round((prevCount / (c.totalPages || 1)) * 100));
                return (
                  <article
                    key={c._id}
                    className="rounded-2xl border border-line bg-white p-4 shadow-xs flex flex-col gap-3.5 card-lift"
                  >
                    <CourseBookCover course={c} compact />
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-emerald-wa">
                        {c.enrolledCount || 0} granted
                      </span>
                      <div className="flex items-center gap-1.5">
                        {!c.isPublished && <StatusBadge tone="muted">Draft</StatusBadge>}
                        <StatusBadge tone="gold">{c.feeLabel || 'No fee label'}</StatusBadge>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>Free preview pages</span>
                        <span className="tabular-nums font-semibold text-navy">
                          {prevCount} / {c.totalPages || 0}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-parchment overflow-hidden">
                        <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="pt-2.5 border-t border-line flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">
                        {formatBytes(c.fileSizeBytes)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenGrant('', `course:${c._id}`)}
                          title="Grant this book to a student"
                          className="rounded-lg p-1.5 text-emerald-wa hover:bg-emerald-50"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenReader({
                              title: c.title,
                              metaUrl: `/api/courses/${c._id}/view-meta`,
                              pageUrlBase: `/api/courses/${c._id}/page`,
                            })
                          }
                          title="Preview PDF"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          title="Edit course"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteCourseTarget(c)}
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
        </>
      ) : (
        <div className="space-y-4">
          <div className="relative sm:w-80">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={grantSearch}
              onChange={(e) => setGrantSearch(e.target.value)}
              placeholder="Filter grants by email, book, or note..."
              className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
            />
          </div>

          {filteredGrants.length === 0 ? (
            <EmptyState
              icon={KeyRound}
              title="No course grants yet"
              description="Grant a student access after confirming cash or UPI payment."
              actionLabel="Grant Student Access"
              onAction={() => onOpenGrant()}
            />
          ) : (
            <div className="rounded-2xl border border-line bg-white overflow-x-auto shadow-xs">
              <table className="w-full text-sm">
                <thead className="bg-parchment text-left text-[11px] uppercase tracking-wider text-slate-600 border-b border-line">
                  <tr>
                    <th className="px-5 py-3">Student Email ID</th>
                    <th className="px-5 py-3">Course Book</th>
                    <th className="px-5 py-3">Amount Paid</th>
                    <th className="px-5 py-3">Note</th>
                    <th className="px-5 py-3">Granted</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredGrants.map((en) => (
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
                      <td className="px-5 py-3 text-xs font-bold text-emerald-wa tabular-nums">
                        {en.amountPaid !== null && en.amountPaid !== undefined
                          ? `₹${Number(en.amountPaid).toLocaleString('en-IN')}`
                          : en.courseId?.feeLabel || 'Listed'}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">{en.note || '—'}</td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        {formatDate(en.grantedAt)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setRevokeTarget(en)}
                          className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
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
      )}

      {/* Upload / Edit Course Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Course Book' : 'Publish New Course PDF'}
        subtitle="Stored privately in Google Drive with server-trimmed public previews"
        icon={Upload}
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
              form="course-drawer-form"
              disabled={busy}
              className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft disabled:opacity-60"
            >
              {busy
                ? 'Uploading & Counting Pages...'
                : editingId
                  ? 'Save Changes'
                  : 'Publish Course PDF'}
            </button>
          </div>
        }
      >
        <form id="course-drawer-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Course / Book Title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., ISC Literature Companion Vol. 2"
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative z-30">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Board / Category
              </label>
              <ThemedSelect
                value={form.board}
                onChange={(val) => setForm({ ...form, board: val })}
                options={boardOptions}
                variant="light"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Class / Level
              </label>
              <input
                type="text"
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
                placeholder="e.g., Classes XI–XII"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fee Label (Display Only)
              </label>
              <input
                type="text"
                value={form.feeLabel}
                onChange={(e) => setForm({ ...form, feeLabel: e.target.value })}
                placeholder="e.g., ₹499"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Free Preview Pages
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={form.previewPages}
                onChange={(e) => setForm({ ...form, previewPages: e.target.value })}
                placeholder="e.g., 3"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Chapters, grammar rules, or model essays included..."
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-gold/50 bg-parchment/50 p-5 text-center transition-colors hover:bg-parchment">
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
            <FileText className="mx-auto h-7 w-7 text-gold mb-1.5" />
            {pdfFile ? (
              <>
                <p className="text-xs font-bold text-emerald-wa">{pdfFile.name}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {formatBytes(pdfFile.size)} &bull; Click to replace
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-navy">
                  {editingId
                    ? 'Click to upload replacement PDF (optional)'
                    : 'Click to select Course PDF * (max 25 MB)'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Zero watermarks • preview pages trimmed on server
                </p>
              </>
            )}
          </label>

          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-gold/45 bg-white overflow-hidden hover:border-gold hover:bg-parchment/40 transition-all">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setThumbFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
            {thumbPreview ? (
              <div className="relative aspect-[16/10] bg-navy-deep">
                <img
                  src={thumbPreview}
                  alt="Course thumbnail preview"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Click to replace cover
                </span>
              </div>
            ) : (
              <div className="p-4 text-center">
                <ImageIcon className="mx-auto h-6 w-6 text-gold mb-1" />
                <p className="text-xs font-semibold text-navy">
                  Optional Cover Thumbnail (Cloudinary, max 5 MB)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Leave empty to use the default hardcover book design
                </p>
              </div>
            )}
          </label>

          <Toggle
            checked={form.isPublished}
            onChange={(val) => setForm({ ...form, isPublished: val })}
            label="Published on Website"
            sub="Public users see preview pages + Buy on WhatsApp button"
          />
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteCourseTarget)}
        title="Delete Course Book?"
        description={`"${deleteCourseTarget?.title || ''}" and all student access grants for it will be permanently removed.`}
        confirmLabel="Delete Course"
        busy={confirmBusy}
        onCancel={() => setDeleteCourseTarget(null)}
        onConfirm={handleDeleteCourse}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke Student Access?"
        description={`Remove course access for ${revokeTarget?.email || ''}?`}
        confirmLabel="Revoke Access"
        busy={confirmBusy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={handleRevoke}
      />
    </div>
  );
}
