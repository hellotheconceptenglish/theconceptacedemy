import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Link2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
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
  linkedToCourse: false,
  courseId: '',
  isFree: false,
  feeLabel: '',
  previewPages: '',
  isPublished: true,
};

export default function AdminMaterialsTab({
  courses,
  materials,
  grants,
  loading,
  onReload,
  onOpenReader,
  onOpenGrant,
  showToast,
  drawerSignal = 0,
}) {
  const [subTab, setSubTab] = useState('library'); // 'library' | 'grants'
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'paid' | 'free' | 'linked'
  const [search, setSearch] = useState('');
  const [grantSearch, setGrantSearch] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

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

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (typeFilter === 'paid' && m.isFree) return false;
      if (typeFilter === 'free' && !m.isFree) return false;
      if (typeFilter === 'linked' && !m.linkedToCourse) return false;
      if (!q) return true;
      return (
        (m.title || '').toLowerCase().includes(q) ||
        (m.board || '').toLowerCase().includes(q) ||
        (m.course?.title || '').toLowerCase().includes(q)
      );
    });
  }, [materials, search, typeFilter]);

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

  function openNew() {
    setEditingId(null);
    setPdfFile(null);
    setThumbFile(null);
    setThumbPreview('');
    setForm(EMPTY_FORM);
    setDrawerOpen(true);
  }

  function openEdit(m) {
    setEditingId(m._id);
    setPdfFile(null);
    setThumbFile(null);
    setThumbPreview(m.thumbnailUrl || '');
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
    setDrawerOpen(true);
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
      if (thumbFile) fd.append('thumbnail', thumbFile);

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
        showToast('Study material published.');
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

  async function confirmDelete() {
    if (!deleteTarget) return;
    setConfirmBusy(true);
    try {
      await apiRequest(`/materials/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Study material deleted.');
      setDeleteTarget(null);
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function confirmRevoke() {
    if (!revokeTarget) return;
    setConfirmBusy(true);
    try {
      const res = await apiRequest(`/materials/admin/grants/${revokeTarget._id}`, {
        method: 'DELETE',
      });
      showToast(res.message || 'Access revoked.');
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
      {/* Sub-tabs & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <SubTabBar
          active={subTab}
          onChange={setSubTab}
          tabs={[
            { id: 'library', label: 'Materials Library', count: materials.length },
            { id: 'grants', label: 'Paid Grants', count: grants.length },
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
            <Plus className="h-3.5 w-3.5" /> Upload Material
          </button>
        </div>
      </div>

      {subTab === 'library' ? (
        <>
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'paid', label: 'Paid' },
                { id: 'free', label: 'Free' },
                { id: 'linked', label: 'Course-Linked' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                    typeFilter === f.id
                      ? 'bg-navy text-white border-navy'
                      : 'bg-white text-slate-600 border-line hover:border-gold/60'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search study materials..."
                className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={3} cols={4} />
          ) : filteredMaterials.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No study materials found"
              description="Upload standalone or course-linked PDF study materials. New materials default to Paid."
              actionLabel="Upload Study Material"
              onAction={openNew}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredMaterials.map((m) => (
                <article
                  key={m._id}
                  className="rounded-2xl border border-line bg-white p-5 shadow-xs flex flex-col justify-between gap-3 card-lift"
                >
                  <div className="space-y-2.5">
                    {m.thumbnailUrl && (
                      <div className="-mx-5 -mt-5 mb-3 aspect-[16/9] overflow-hidden bg-navy-deep border-b border-line">
                        <img
                          src={m.thumbnailUrl}
                          alt={m.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge>{m.board}</StatusBadge>
                      <div className="flex items-center gap-1.5">
                        {!m.isPublished && <StatusBadge tone="muted">Draft</StatusBadge>}
                        {m.isFree ? (
                          <StatusBadge tone="success">
                            <Sparkles className="h-3 w-3" /> Free
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="gold">{m.feeLabel || 'Paid'}</StatusBadge>
                        )}
                      </div>
                    </div>

                    <h3 className="font-display text-base font-bold text-navy leading-snug">
                      {m.title}
                    </h3>

                    {m.linkedToCourse && m.course ? (
                      <p className="inline-flex items-center gap-1.5 rounded-lg bg-navy/5 border border-navy/10 px-2.5 py-1 text-[11px] font-medium text-navy max-w-full">
                        <Link2 className="h-3.5 w-3.5 text-gold shrink-0" />
                        <span className="truncate">Linked: {m.course.title}</span>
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
                    </span>
                    <div className="flex items-center gap-1">
                      {!m.isFree && (
                        <button
                          type="button"
                          onClick={() => onOpenGrant('', `material:${m._id}`)}
                          title="Grant paid access to a student"
                          className="rounded-lg p-1.5 text-emerald-wa hover:bg-emerald-50"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                      )}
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
                        onClick={() => openEdit(m)}
                        title="Edit material"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(m)}
                        title="Delete material"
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
        </>
      ) : (
        <div className="space-y-4">
          <div className="relative sm:w-80">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={grantSearch}
              onChange={(e) => setGrantSearch(e.target.value)}
              placeholder="Filter by email, material, or note..."
              className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
            />
          </div>

          {filteredGrants.length === 0 ? (
            <EmptyState
              icon={KeyRound}
              title="No paid material grants yet"
              description="Unlock any paid study material for a student by email ID."
              actionLabel="Grant Access"
              onAction={() => onOpenGrant()}
            />
          ) : (
            <div className="rounded-2xl border border-line bg-white overflow-x-auto shadow-xs">
              <table className="w-full text-sm">
                <thead className="bg-parchment text-left text-[11px] uppercase tracking-wider text-slate-600 border-b border-line">
                  <tr>
                    <th className="px-5 py-3">Student Email ID</th>
                    <th className="px-5 py-3">Study Material</th>
                    <th className="px-5 py-3">Amount Paid</th>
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
                      <td className="px-5 py-3 text-xs font-bold text-emerald-wa tabular-nums">
                        {g.amountPaid !== null && g.amountPaid !== undefined
                          ? `₹${Number(g.amountPaid).toLocaleString('en-IN')}`
                          : g.materialId?.feeLabel || 'Listed'}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">{g.note || '—'}</td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        {formatDate(g.grantedAt)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setRevokeTarget(g)}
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

      {/* Upload / Edit Material Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Study Material' : 'Publish Study Material'}
        subtitle="Standalone or linked to a course • defaults to Paid"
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
              form="material-drawer-form"
              disabled={busy}
              className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft disabled:opacity-60"
            >
              {busy
                ? 'Uploading & Saving...'
                : editingId
                  ? 'Save Changes'
                  : 'Publish Material'}
            </button>
          </div>
        }
      >
        <form id="material-drawer-form" onSubmit={handleSubmit} className="space-y-4">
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
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative z-40">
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
                placeholder="e.g., Classes IX–X"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
              />
            </div>
          </div>

          <Toggle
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
                ? 'Appears inside that course as included study material.'
                : 'Standalone — listed independently on the Courses & Materials page.'
            }
          />

          {form.linkedToCourse && (
            <div className="relative z-30 rounded-xl border border-gold/35 bg-parchment/50 p-4 space-y-2">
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

          <Toggle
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
                : 'Paid (default) — preview pages + Buy on WhatsApp button.'
            }
          />

          {!form.isFree && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fee Label (Display Only)
                </label>
                <input
                  type="text"
                  value={form.feeLabel}
                  onChange={(e) => setForm({ ...form, feeLabel: e.target.value })}
                  placeholder="e.g., ₹199"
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
                  placeholder="e.g., 2"
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Briefly describe what notes, worksheets, or answers are inside..."
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-gold/50 bg-parchment/50 p-5 text-center transition-colors hover:bg-parchment">
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <FileText className="mx-auto h-7 w-7 text-gold mb-1.5" />
            {pdfFile ? (
              <p className="text-xs font-bold text-emerald-wa">
                {pdfFile.name} ({formatBytes(pdfFile.size)})
              </p>
            ) : (
              <>
                <p className="text-xs font-semibold text-navy">
                  {editingId
                    ? 'Click to upload replacement PDF (optional)'
                    : 'Click to select Study Material PDF * (max 25 MB)'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Stored privately in Google Drive &amp; served cleanly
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
              <div className="relative aspect-[16/9] bg-navy-deep">
                <img
                  src={thumbPreview}
                  alt="Study material thumbnail preview"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Click to replace thumbnail
                </span>
              </div>
            ) : (
              <div className="p-4 text-center">
                <ImageIcon className="mx-auto h-6 w-6 text-gold mb-1" />
                <p className="text-xs font-semibold text-navy">
                  Optional Thumbnail Image (Cloudinary, max 5 MB)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Shown on Study Material cards across the website &amp; Student Portal
                </p>
              </div>
            )}
          </label>

          <Toggle
            checked={form.isPublished}
            onChange={(val) => setForm({ ...form, isPublished: val })}
            label="Published on Website"
            sub="Visible on Courses & Study Materials page"
          />
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Study Material?"
        description={`"${deleteTarget?.title || ''}" and any student grants for it will be permanently removed.`}
        confirmLabel="Delete Material"
        busy={confirmBusy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke Material Access?"
        description={`Remove access for ${revokeTarget?.email || ''}?`}
        confirmLabel="Revoke Access"
        busy={confirmBusy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={confirmRevoke}
      />
    </div>
  );
}
