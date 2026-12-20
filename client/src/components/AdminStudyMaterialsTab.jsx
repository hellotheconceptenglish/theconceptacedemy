import { useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Eye,
  FileText,
  KeyRound,
  Layers,
  Link2,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import ThemedSelect from './ThemedSelect.jsx';
import { TableSkeleton } from './Skeletons.jsx';
import { apiRequest, formatBytes, formatDate } from '../api/client.js';
import { COURSE_BOARDS } from '../config/site.js';

function LocalToggle({ checked, onChange, label, sub }) {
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

const EMPTY_FORM = {
  title: '',
  board: 'ICSE',
  level: '',
  description: '',
  linkedToCourse: false,
  courseId: '',
  isFree: true,
  feeLabel: '',
  previewPages: '',
  isPublished: true,
};

export default function AdminStudyMaterialsTab({
  courses,
  materials,
  grants,
  loading,
  onReload,
  onOpenReader,
  showToast,
}) {
  const [editingId, setEditingId] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);

  const [grantForm, setGrantForm] = useState({ email: '', materialId: '', note: '' });
  const [grantBusy, setGrantBusy] = useState(false);
  const [grantSearch, setGrantSearch] = useState('');

  const boardOptions = useMemo(
    () => COURSE_BOARDS.map((b) => ({ value: b, label: b })),
    []
  );

  const courseOptions = useMemo(
    () =>
      courses.map((c) => ({
        value: c._id,
        label: c.title,
        sub: c.level || c.board,
        badge: c.board,
      })),
    [courses]
  );

  const paidMaterialOptions = useMemo(
    () =>
      materials
        .filter((m) => !m.isFree)
        .map((m) => ({
          value: m._id,
          label: m.title,
          sub: m.linkedToCourse && m.course?.title ? `Linked: ${m.course.title}` : `Standalone • ${m.board}`,
          badge: m.feeLabel || 'Paid',
          badgeTone: 'material',
        })),
    [materials]
  );

  const filteredGrants = useMemo(() => {
    const q = grantSearch.trim().toLowerCase();
    if (!q) return grants;
    return grants.filter(
      (g) =>
        (g.email || '').toLowerCase().includes(q) ||
        (g.note || '').toLowerCase().includes(q) ||
        (g.materialId?.title || '').toLowerCase().includes(q)
    );
  }, [grants, grantSearch]);

  function resetForm() {
    setEditingId(null);
    setPdfFile(null);
    setForm(EMPTY_FORM);
  }

  function startEdit(m) {
    setEditingId(m._id);
    setPdfFile(null);
    setForm({
      title: m.title || '',
      board: m.board || 'ICSE',
      level: m.level || '',
      description: m.description || '',
      linkedToCourse: Boolean(m.linkedToCourse && m.courseId),
      courseId: m.courseId || '',
      isFree: Boolean(m.isFree),
      feeLabel: m.isFree ? '' : m.feeLabel || '',
      previewPages: m.isFree ? '' : (m.previewPages ?? ''),
      isPublished: m.isPublished !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!editingId && !pdfFile) {
      showToast('Please select a PDF file for the study material.', 'error');
      return;
    }
    if (form.linkedToCourse && !form.courseId) {
      showToast('Please select the course this study material belongs to.', 'error');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('board', form.board);
      fd.append('level', form.level);
      fd.append('description', form.description);
      fd.append('linkedToCourse', String(form.linkedToCourse));
      if (form.linkedToCourse) fd.append('courseId', form.courseId);
      fd.append('isFree', String(form.isFree));
      if (!form.isFree) {
        fd.append('feeLabel', form.feeLabel);
        if (form.previewPages !== '') fd.append('previewPages', String(form.previewPages));
      }
      fd.append('isPublished', String(form.isPublished));
      if (pdfFile) fd.append('pdf', pdfFile);

      if (editingId) {
        await apiRequest(`/materials/${editingId}`, {
          method: 'PUT',
          body: fd,
          isFormData: true,
        });
        showToast('Study material updated.');
      } else {
        await apiRequest('/materials', {
          method: 'POST',
          body: fd,
          isFormData: true,
        });
        showToast('Study material published successfully.');
      }
      resetForm();
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id, title) {
    if (!window.confirm(`Delete "${title}"? This removes the PDF and any student access grants.`)) {
      return;
    }
    try {
      await apiRequest(`/materials/${id}`, { method: 'DELETE' });
      showToast('Study material deleted.');
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleGrantSubmit(e) {
    e.preventDefault();
    if (!grantForm.materialId) {
      showToast('Please select a paid study material to grant.', 'error');
      return;
    }
    setGrantBusy(true);
    try {
      const data = await apiRequest('/materials/admin/grants', {
        method: 'POST',
        body: grantForm,
      });
      showToast(data.message || 'Access granted.');
      setGrantForm((prev) => ({ ...prev, email: '', note: '' }));
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setGrantBusy(false);
    }
  }

  async function handleRevoke(grantId, email) {
    if (!window.confirm(`Revoke study material access for ${email}?`)) return;
    try {
      const data = await apiRequest(`/materials/admin/grants/${grantId}`, { method: 'DELETE' });
      showToast(data.message || 'Access revoked.');
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Publish / Edit Study Material Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 rounded-2xl border border-line bg-white p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-navy flex items-center gap-2">
              <Upload className="h-5 w-5 text-gold" />
              {editingId ? 'Edit Study Material' : 'Publish New Study Material'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg bg-parchment px-2.5 py-1 text-xs font-medium text-slate-600"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Study Material Title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., ICSE Prepositions Solved Worksheet Pack"
              className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Board / Category
              </label>
              <ThemedSelect
                value={form.board}
                onChange={(val) => setForm({ ...form, board: val })}
                options={boardOptions}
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
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
                placeholder="e.g., Classes IX–X"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Link to Course Toggle */}
          <LocalToggle
            checked={form.linkedToCourse}
            onChange={(val) =>
              setForm((prev) => ({
                ...prev,
                linkedToCourse: val,
                courseId: val ? prev.courseId : '',
              }))
            }
            label="Link to a Specific Course"
            sub={
              form.linkedToCourse
                ? 'Will appear inside that course as an included study material (and on Study Materials page).'
                : 'Standalone study material — appears independently on the Study Materials page.'
            }
          />

          {form.linkedToCourse && (
            <div className="rounded-xl border border-gold/35 bg-parchment/50 p-4 space-y-2 animate-fade-in">
              <label className="block text-xs font-semibold text-navy">
                Select Related Course *
              </label>
              <ThemedSelect
                value={form.courseId}
                onChange={(val) => setForm({ ...form, courseId: val })}
                options={courseOptions}
                placeholder="Choose a published course..."
                variant="light"
                searchable
                searchPlaceholder="Search courses..."
                emptyText="No courses found. Publish a course first."
                icon={BookOpen}
              />
            </div>
          )}

          {/* Free vs Paid Toggle */}
          <LocalToggle
            checked={form.isFree}
            onChange={(val) =>
              setForm((prev) => ({
                ...prev,
                isFree: val,
                feeLabel: val ? '' : prev.feeLabel,
                previewPages: val ? '' : prev.previewPages,
              }))
            }
            label="Free Study Material"
            sub={
              form.isFree
                ? 'Anyone can open and read all pages for free.'
                : 'Paid material — public sees preview pages + Buy on WhatsApp button.'
            }
          />

          {!form.isFree && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-in">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fee Label (Display Only)
                </label>
                <input
                  type="text"
                  value={form.feeLabel}
                  onChange={(e) => setForm({ ...form, feeLabel: e.target.value })}
                  placeholder="e.g., ₹199"
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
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
                  placeholder="e.g., 2"
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Briefly describe what notes, worksheets, or answers are inside..."
              className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm focus:border-navy focus:bg-white focus:outline-none"
            />
          </div>

          <label className="block cursor-pointer rounded-xl border-2 border-dashed border-line hover:border-gold bg-paper p-5 text-center transition-colors">
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <FileText className="mx-auto h-7 w-7 text-gold mb-2" />
            {pdfFile ? (
              <p className="text-xs font-semibold text-navy">
                Selected: {pdfFile.name} ({formatBytes(pdfFile.size)})
              </p>
            ) : (
              <>
                <p className="text-xs font-semibold text-navy">
                  {editingId
                    ? 'Click to upload replacement PDF (optional)'
                    : 'Click to select Study Material PDF * (max 25 MB)'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Stored privately in Google Drive &amp; served cleanly in the browser reader
                </p>
              </>
            )}
          </label>

          <LocalToggle
            checked={form.isPublished}
            onChange={(val) => setForm({ ...form, isPublished: val })}
            label="Published on Website"
            sub="Visible on Study Materials page (and inside linked course if enabled)"
          />

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-soft transition-colors disabled:opacity-60"
          >
            {busy
              ? 'Uploading & Saving...'
              : editingId
                ? 'Save Study Material Changes'
                : 'Publish Study Material'}
          </button>
        </form>

        {/* Grant Access to Paid Study Material */}
        <form
          onSubmit={handleGrantSubmit}
          className="xl:col-span-5 h-fit rounded-2xl bg-navy-mesh text-white p-6 sm:p-7 shadow-xl border-2 border-gold/50 space-y-5 xl:sticky xl:top-24"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold text-white shadow">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-light">
                Manual Material Unlock
              </p>
              <h2 className="font-display text-xl font-bold text-white">
                Grant Paid Material Access
              </h2>
              <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                Free materials open automatically for everyone. Use this panel to unlock{' '}
                <strong>paid</strong> study materials for a student&apos;s Email ID.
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
              Select Paid Study Material *
            </label>
            <ThemedSelect
              value={grantForm.materialId}
              onChange={(val) => setGrantForm({ ...grantForm, materialId: val })}
              options={paidMaterialOptions}
              placeholder="Choose a paid study material..."
              variant="dark"
              searchable
              searchPlaceholder="Search paid materials..."
              emptyText="No paid study materials published yet."
              icon={Layers}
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
              placeholder="e.g., UPI / cash received"
              className="w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-gold-light focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={grantBusy || paidMaterialOptions.length === 0}
            className="w-full rounded-xl bg-emerald-wa px-4 py-3 text-sm font-semibold text-white hover:bg-[#146340] transition-colors disabled:opacity-60"
          >
            {grantBusy ? 'Granting Access...' : 'Grant Material Access'}
          </button>
        </form>
      </div>

      {/* Published Study Materials Grid */}
      <div className="space-y-4">
        <h2 className="font-display text-lg font-bold text-navy">
          Published Study Materials ({materials.length})
        </h2>
        {loading ? (
          <TableSkeleton rows={3} cols={4} />
        ) : materials.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-slate-500">
            No study materials uploaded yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {materials.map((m) => (
              <article
                key={m._id}
                className="rounded-2xl border border-line bg-white p-5 shadow-sm flex flex-col justify-between gap-3 card-lift"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-parchment px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                      {m.board}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        m.isFree
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border border-amber-200 text-gold'
                      }`}
                    >
                      {m.isFree ? (
                        <>
                          <Sparkles className="h-3 w-3" />
                          Free
                        </>
                      ) : (
                        m.feeLabel || 'Paid'
                      )}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold text-navy leading-snug">
                    {m.title}
                  </h3>

                  {m.linkedToCourse && m.course ? (
                    <p className="inline-flex items-center gap-1.5 rounded-lg bg-navy/5 border border-navy/10 px-2.5 py-1 text-[11px] font-medium text-navy max-w-full">
                      <Link2 className="h-3.5 w-3.5 text-gold shrink-0" />
                      <span className="truncate">Included in: {m.course.title}</span>
                    </p>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 rounded-lg bg-parchment/80 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                      <Layers className="h-3.5 w-3.5 text-gold shrink-0" />
                      <span>Standalone Material</span>
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>
                      {m.totalPages || 0} pages
                      {!m.isFree && ` • ${Math.min(m.previewPages || 2, m.totalPages || 1)}p preview`}
                    </span>
                    {!m.isFree && (
                      <span className="font-bold text-emerald-wa">
                        {m.enrolledCount || 0} granted
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    {formatBytes(m.fileSizeBytes)}
                    {!m.isPublished && ' • Draft'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReader({
                          title: m.title,
                          metaUrl: `/api/materials/${m._id}/view-meta`,
                        })
                      }
                      title="Preview PDF"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(m)}
                      title="Edit study material"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(m._id, m.title)}
                      title="Delete study material"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Paid Study Material Grants Ledger */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-navy">
            Paid Study Material Grants ({grants.length})
          </h2>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={grantSearch}
              onChange={(e) => setGrantSearch(e.target.value)}
              placeholder="Filter by email or material..."
              className="rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
            />
          </div>
        </div>

        {filteredGrants.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-slate-500">
            No paid study material grants yet.
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-white overflow-x-auto shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-parchment text-left text-[11px] uppercase tracking-wider text-slate-600 border-b border-line">
                <tr>
                  <th className="px-5 py-3">Student Email ID</th>
                  <th className="px-5 py-3">Unlocked Study Material</th>
                  <th className="px-5 py-3">Note</th>
                  <th className="px-5 py-3">Granted</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredGrants.map((g) => (
                  <tr key={g._id} className="hover:bg-parchment/30">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[10px] font-bold text-gold-light uppercase">
                          {g.email.slice(0, 2)}
                        </span>
                        <span className="font-semibold text-navy text-xs sm:text-sm">
                          {g.email}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700 font-medium">
                      {g.materialId?.title || 'Deleted material'}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">{g.note || '—'}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatDate(g.grantedAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRevoke(g._id, g.email)}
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
  );
}
