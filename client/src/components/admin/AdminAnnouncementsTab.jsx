import { useEffect, useMemo, useState } from 'react';
import { Bell, Edit3, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog, Drawer, EmptyState, StatusBadge, Toggle } from './AdminUi.jsx';
import { ListSkeleton } from '../Skeletons.jsx';
import { apiRequest, formatDate } from '../../api/client.js';

const ANN_CATEGORIES = ['Notice', 'Admission', 'Exam Update', 'Schedule', 'Result', 'Holiday'];

const EMPTY_FORM = {
  title: '',
  category: 'Notice',
  dateLabel: '',
  content: '',
  pinned: false,
};

export default function AdminAnnouncementsTab({
  announcements,
  loading,
  onReload,
  showToast,
  drawerSignal = 0,
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (drawerSignal > 0) {
      setEditingId(null);
      setForm(EMPTY_FORM);
      setDrawerOpen(true);
    }
  }, [drawerSignal]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return announcements.filter((a) => {
      if (categoryFilter !== 'All' && a.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [announcements, search, categoryFilter]);

  function openNew() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDrawerOpen(true);
  }

  function openEdit(a) {
    setEditingId(a._id);
    setForm({
      title: a.title,
      category: a.category,
      dateLabel: a.dateLabel || '',
      content: a.content,
      pinned: Boolean(a.pinned),
    });
    setDrawerOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (editingId) {
        await apiRequest(`/announcements/${editingId}`, { method: 'PUT', body: form });
        showToast('Announcement updated.');
      } else {
        await apiRequest('/announcements', { method: 'POST', body: form });
        showToast('Announcement published.');
      }
      setDrawerOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function togglePin(a) {
    try {
      await apiRequest(`/announcements/${a._id}`, {
        method: 'PUT',
        body: { pinned: !a.pinned },
      });
      showToast(a.pinned ? 'Notice unpinned.' : 'Notice pinned to top.');
      onReload();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/announcements/${deleteTarget._id}`, { method: 'DELETE' });
      showToast('Announcement deleted.');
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
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', ...ANN_CATEGORIES].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategoryFilter(c)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                categoryFilter === c
                  ? 'bg-navy text-white border-navy'
                  : 'bg-white text-slate-600 border-line hover:border-gold/60'
              }`}
            >
              {c}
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
              placeholder="Search notices..."
              className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> New Notice
          </button>
        </div>
      </div>

      {/* Notices Feed */}
      {loading ? (
        <ListSkeleton rows={3} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No announcements match"
          description="Publish notices, exam dates, or holiday updates to display across the website and Student Portal."
          actionLabel="Compose First Notice"
          onAction={openNew}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((a) => (
            <article
              key={a._id}
              className={`rounded-2xl border bg-white p-5 shadow-xs flex flex-col justify-between gap-3 transition-all hover:shadow-md ${
                a.pinned ? 'border-l-4 border-l-gold border-line' : 'border-line'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge>{a.category}</StatusBadge>
                    {a.pinned && (
                      <StatusBadge tone="gold">
                        <Pin className="h-3 w-3" /> Pinned
                      </StatusBadge>
                    )}
                    <span className="text-[11px] text-slate-400">
                      {a.dateLabel || formatDate(a.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePin(a)}
                      title={a.pinned ? 'Unpin notice' : 'Pin to top'}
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
                      onClick={() => openEdit(a)}
                      title="Edit notice"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-parchment hover:text-navy"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(a)}
                      title="Delete notice"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <h3 className="mt-2.5 font-display text-base font-bold text-navy leading-snug">
                  {a.title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line line-clamp-4">
                  {a.content}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Compose / Edit Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? 'Edit Notice' : 'Compose New Notice'}
        subtitle="Displayed on Home, Notice Board & Student Dashboard"
        icon={Bell}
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
              form="ann-drawer-form"
              disabled={busy}
              className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft disabled:opacity-60"
            >
              {busy ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Notice'}
            </button>
          </div>
        }
      >
        <form id="ann-drawer-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {ANN_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, category: c })}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                    form.category === c
                      ? 'bg-navy text-white border-navy'
                      : 'bg-white text-slate-600 border-line hover:border-navy/40'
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
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Sunday Mock Test Postponed to 10 AM"
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Display Date / Tag (optional)
            </label>
            <input
              type="text"
              value={form.dateLabel}
              onChange={(e) => setForm({ ...form, dateLabel: e.target.value })}
              placeholder="e.g., 22 Dec 2026 or Urgent"
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Notice Content *
            </label>
            <textarea
              rows={6}
              required
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write the full announcement details..."
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-navy focus:outline-none"
            />
          </div>

          <Toggle
            checked={form.pinned}
            onChange={(val) => setForm({ ...form, pinned: val })}
            label="Pin to Top"
            sub="Keeps this notice highlighted first on Home & Notice Board"
          />
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Announcement?"
        description={`"${deleteTarget?.title || ''}" will be permanently removed from the website and Student Portal.`}
        confirmLabel="Delete Notice"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
