import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Film, IndianRupee, KeyRound, Layers, Search, UserCheck, X } from 'lucide-react';
import ThemedSelect from '../ThemedSelect.jsx';
import { Drawer } from './AdminUi.jsx';
import { apiRequest } from '../../api/client.js';

export default function AdminGrantDrawer({
  open,
  onClose,
  courses = [],
  materials = [],
  videoChapters = [],
  videos = [],
  students = [],
  initialEmail = '',
  initialTarget = '',
  onGranted,
  showToast,
}) {
  const [query, setQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'courses' | 'videos' | 'materials'
  const [target, setTarget] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const pickerRef = useRef(null);

  const categorizedOptions = useMemo(() => {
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
    const chapterOpts = videoChapters
      .filter((c) => c.isPaid !== false)
      .map((c) => ({
        value: `vchapter:${c._id}`,
        label: c.title,
        sub: `Video Chapter • ${c.videoCount || 0} video(s)`,
        badge: c.feeLabel || 'Chapter',
        badgeTone: 'course',
      }));
    const standaloneVidOpts = videos
      .filter((v) => v.isStandalone && v.isPaid !== false)
      .map((v) => ({
        value: `video:${v._id}`,
        label: v.title,
        sub: `Standalone Video • ${v.board}`,
        badge: v.feeLabel || 'Video',
        badgeTone: 'material',
      }));
    const videoOpts = [...chapterOpts, ...standaloneVidOpts];
    return {
      all: [...courseOpts, ...videoOpts, ...materialOpts],
      courses: courseOpts,
      videos: videoOpts,
      materials: materialOpts,
    };
  }, [courses, materials, videoChapters, videos]);

  const filteredOptions = categorizedOptions[categoryFilter] || categorizedOptions.all;

  const matchedStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = students.filter((s) => {
      if (!q) return true;
      return (
        (s.name || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.board || '').toLowerCase().includes(q)
      );
    });
    return list.slice(0, 8);
  }, [students, query]);

  useEffect(() => {
    if (!open) return;
    const initEmail = (initialEmail || '').trim().toLowerCase();
    setQuery(initEmail);
    const found = initEmail
      ? students.find((s) => (s.email || '').toLowerCase() === initEmail) || null
      : null;
    setSelectedStudent(found);
    setDropdownOpen(false);
    setHighlightedIdx(0);
    const initCat = initialTarget?.startsWith('course:')
      ? 'courses'
      : initialTarget?.startsWith('material:')
        ? 'materials'
        : initialTarget?.startsWith('vchapter:') || initialTarget?.startsWith('video:')
          ? 'videos'
          : 'all';
    setCategoryFilter(initCat);
    setTarget(initialTarget || categorizedOptions[initCat]?.[0]?.value || '');
    setAmountPaid('');
    setNote('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialEmail, initialTarget]);

  function handleCategorySwitch(cat) {
    setCategoryFilter(cat);
    const nextList = categorizedOptions[cat] || [];
    if (!nextList.some((o) => o.value === target)) {
      setTarget(nextList[0]?.value || '');
    }
  }

  useEffect(() => {
    if (!dropdownOpen) return;
    const onOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [dropdownOpen]);

  function pickStudent(s) {
    setSelectedStudent(s);
    setQuery(s.email);
    setDropdownOpen(false);
    setHighlightedIdx(0);
  }

  function handleQueryKeyDown(e) {
    if (!dropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setDropdownOpen(true);
      return;
    }
    if (!dropdownOpen || matchedStudents.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((i) => (i + 1) % matchedStudents.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((i) => (i - 1 + matchedStudents.length) % matchedStudents.length);
    } else if (e.key === 'Enter' && dropdownOpen) {
      e.preventDefault();
      const picked = matchedStudents[highlightedIdx];
      if (picked) pickStudent(picked);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setDropdownOpen(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const finalEmail = (selectedStudent?.email || query).trim().toLowerCase();
    if (!finalEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(finalEmail)) {
      showToast('Please select a student from the dropdown or enter a valid email ID.', 'error');
      return;
    }
    if (!target) {
      showToast('Please select a course or paid study material.', 'error');
      return;
    }
    setBusy(true);
    try {
      const [kind, id] = target.split(':');
      const amountPayload =
        amountPaid !== '' && amountPaid !== undefined
          ? { amountPaid: Number(amountPaid) }
          : {};
      if (kind === 'material') {
        const res = await apiRequest('/materials/admin/grants', {
          method: 'POST',
          body: { email: finalEmail, materialId: id, note, ...amountPayload },
        });
        showToast(res.message || 'Paid study material access granted.');
      } else if (kind === 'vchapter') {
        const res = await apiRequest('/videos/admin/grants', {
          method: 'POST',
          body: { email: finalEmail, targetType: 'chapter', targetId: id, note, ...amountPayload },
        });
        showToast(res.message || 'Video chapter access granted.');
      } else if (kind === 'video') {
        const res = await apiRequest('/videos/admin/grants', {
          method: 'POST',
          body: { email: finalEmail, targetType: 'video', targetId: id, note, ...amountPayload },
        });
        showToast(res.message || 'Standalone video access granted.');
      } else {
        const res = await apiRequest('/courses/admin/enrollments', {
          method: 'POST',
          body: { email: finalEmail, courseId: id, note, ...amountPayload },
        });
        showToast(res.message || 'Course book access granted.');
      }
      onGranted?.();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const trimmedQuery = query.trim().toLowerCase();
  const isCustomEmail =
    trimmedQuery.includes('@') &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedQuery) &&
    !students.some((s) => (s.email || '').toLowerCase() === trimmedQuery);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Grant Student Access"
      subtitle="Search by student name or email ID to unlock materials"
      icon={KeyRound}
      size="sm"
      variant="dark"
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="admin-grant-form"
            disabled={busy || filteredOptions.length === 0}
            className="flex-1 rounded-xl bg-emerald-wa px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#146340] transition-colors disabled:opacity-60 shadow-lg"
          >
            {busy ? 'Activating Access...' : 'Grant Full View Access'}
          </button>
        </div>
      }
    >
      <form id="admin-grant-form" onSubmit={handleSubmit} className="space-y-5">
        <p className="text-xs text-slate-300 leading-relaxed">
          Start typing a student&apos;s <strong>name or email</strong> to pick from live matches, or
          enter a new email ID directly for offline students who haven&apos;t signed up yet.
        </p>

        {/* Live Student Search & Email Autocomplete */}
        <div ref={pickerRef} className={`relative ${dropdownOpen ? 'z-50' : 'z-40'}`}>
          <label className="block text-xs font-semibold text-gold-light mb-1.5">
            Student Name or Email ID *
          </label>
          <div className="relative">
            <Search className="h-4 w-4 text-gold-light/75 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              required
              autoComplete="off"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onKeyDown={handleQueryKeyDown}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedStudent(null);
                setHighlightedIdx(0);
                setDropdownOpen(true);
              }}
              placeholder="Type name or email (e.g., Riya or @gmail.com)..."
              className="w-full rounded-xl border border-white/25 bg-white/10 pl-9 pr-9 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-gold-light focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedStudent(null);
                  setDropdownOpen(true);
                }}
                aria-label="Clear student search"
                className="absolute right-2.5 top-2.5 rounded-md p-0.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {selectedStudent && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-400/35 bg-emerald-950/50 px-3 py-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <UserCheck className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                <span className="truncate text-emerald-100">
                  Selected: <strong className="text-white">{selectedStudent.name}</strong> ({selectedStudent.email})
                </span>
              </div>
            </div>
          )}

          {dropdownOpen && (
            <div className="mt-1.5 w-full rounded-xl border border-gold/45 bg-[#240305] shadow-2xl overflow-hidden max-h-60 overflow-y-auto divide-y divide-white/8">
              {matchedStudents.length > 0 ? (
                matchedStudents.map((s, idx) => {
                  const active = idx === highlightedIdx;
                  return (
                    <button
                      key={s.email}
                      type="button"
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        pickStudent(s);
                      }}
                      className={`w-full px-3.5 py-2.5 flex items-center gap-3 text-left transition-colors ${
                        active ? 'bg-gold/25 text-white' : 'text-slate-200 hover:bg-white/8'
                      }`}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold/25 border border-gold/40 text-[10px] font-bold text-gold-light uppercase">
                        {(s.name || s.email || '?').slice(0, 2)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white truncate">
                            {s.name || s.email}
                          </span>
                          {(s.board || !s.isRegisteredAccount) && (
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                                !s.isRegisteredAccount
                                  ? 'bg-amber-500/20 text-gold-light'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {!s.isRegisteredAccount ? 'Unregistered' : s.board}
                            </span>
                          )}
                        </div>
                        <span className="block text-[11px] text-slate-300/90 truncate">
                          {s.email}
                          {s.studentClass ? ` • ${s.studentClass}` : ''}
                        </span>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="px-4 py-3 text-xs text-slate-300">
                  No existing student matches &ldquo;{query.trim()}&rdquo;.
                </div>
              )}

              {isCustomEmail && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setSelectedStudent(null);
                    setQuery(trimmedQuery);
                    setDropdownOpen(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-xs text-emerald-300 hover:bg-emerald-950/60 transition-colors"
                >
                  Use new email ID: <strong className="text-white">{trimmedQuery}</strong>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="relative z-30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-semibold text-gold-light">
              Select Item to Unlock *
            </label>
            <span className="text-[10px] text-slate-400">
              {filteredOptions.length} option{filteredOptions.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Category Filter Pills */}
          <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/15 bg-black/25 p-1">
            {[
              { id: 'all', label: 'All', count: categorizedOptions.all.length },
              { id: 'courses', label: 'Courses', count: categorizedOptions.courses.length },
              { id: 'videos', label: 'Videos', count: categorizedOptions.videos.length },
              { id: 'materials', label: 'Notes', count: categorizedOptions.materials.length },
            ].map((pill) => {
              const active = categoryFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => handleCategorySwitch(pill.id)}
                  className={`flex flex-col items-center justify-center rounded-lg px-1.5 py-1.5 text-[10.5px] font-semibold transition-all ${
                    active
                      ? 'bg-gold text-navy-deep shadow-xs'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`text-[9px] tabular-nums leading-none mt-0.5 ${
                      active ? 'text-navy-deep/80 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {pill.count}
                  </span>
                </button>
              );
            })}
          </div>

          <ThemedSelect
            value={target}
            onChange={setTarget}
            options={filteredOptions}
            placeholder={
              categoryFilter === 'courses'
                ? 'Choose a course book...'
                : categoryFilter === 'videos'
                  ? 'Choose a video chapter or lecture...'
                  : categoryFilter === 'materials'
                    ? 'Choose a paid study material...'
                    : 'Choose an item to unlock...'
            }
            variant="dark"
            searchable
            searchPlaceholder={
              categoryFilter === 'courses'
                ? 'Search course books...'
                : categoryFilter === 'videos'
                  ? 'Search chapters or standalone videos...'
                  : categoryFilter === 'materials'
                    ? 'Search paid study materials...'
                    : 'Search books, materials, or videos...'
            }
            emptyText={
              categoryFilter === 'courses'
                ? 'No courses published yet.'
                : categoryFilter === 'videos'
                  ? 'No paid video chapters or standalone videos yet.'
                  : categoryFilter === 'materials'
                    ? 'No paid study materials yet.'
                    : 'No paid items published yet.'
            }
            icon={
              categoryFilter === 'courses'
                ? BookOpen
                : categoryFilter === 'materials'
                  ? Layers
                  : Film
            }
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gold-light mb-1.5">
            Custom Amount Paid ₹ (optional)
          </label>
          <div className="relative">
            <IndianRupee className="h-4 w-4 text-gold-light/70 absolute left-3 top-3" />
            <input
              type="number"
              min={0}
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              placeholder="e.g., 400 (blank = listed price)"
              className="w-full rounded-xl border border-white/20 bg-white/10 pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-gold-light focus:outline-none"
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Applies only to this student. Listed prices stay unchanged.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gold-light mb-1.5">
            Offline Payment Note (optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g., Cash received at centre, 20 Dec"
            className="w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-gold-light focus:outline-none"
          />
        </div>
      </form>
    </Drawer>
  );
}
