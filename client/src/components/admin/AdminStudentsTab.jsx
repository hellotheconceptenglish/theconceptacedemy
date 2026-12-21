import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  IndianRupee,
  KeyRound,
  Layers,
  Search,
  Users,
} from 'lucide-react';
import { EmptyState, StatCard, StatusBadge } from './AdminUi.jsx';
import { apiRequest, formatDate } from '../../api/client.js';

function PriceRow({ item, kind, onSaved, showToast }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(String(item.amountPaid ?? 0));
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const endpoint =
        kind === 'course'
          ? `/admin/enrollments/${item.enrollmentId}/price`
          : kind === 'video'
            ? `/admin/video-grants/${item.grantId}/price`
            : `/admin/material-grants/${item.grantId}/price`;
      const res = await apiRequest(endpoint, {
        method: 'PATCH',
        body: { amountPaid: val === '' ? null : Number(val) },
      });
      showToast(res.message || 'Price updated for this student.');
      setEditing(false);
      onSaved();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 text-xs">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {kind === 'course' ? (
            <BookOpen className="h-3.5 w-3.5 text-gold shrink-0" />
          ) : kind === 'video' ? (
            <Film className="h-3.5 w-3.5 text-gold shrink-0" />
          ) : (
            <Layers className="h-3.5 w-3.5 text-gold shrink-0" />
          )}
          <span className="font-semibold text-navy truncate">{item.title}</span>
          {item.isCustomPrice && <StatusBadge tone="gold">Custom Price</StatusBadge>}
        </div>
        <p className="text-[11px] text-slate-500 mt-0.5">
          {item.board} &bull; Listed: {item.feeLabel || `₹${item.listedPrice}`}
          {item.grantedAt && ` • Granted ${formatDate(item.grantedAt)}`}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {editing ? (
          <>
            <div className="flex items-center rounded-lg border border-navy/40 bg-paper px-2">
              <span className="text-slate-500 font-bold">₹</span>
              <input
                type="number"
                min={0}
                value={val}
                onChange={(e) => setVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') save();
                  if (e.key === 'Escape') setEditing(false);
                }}
                className="w-20 bg-transparent px-1.5 py-1 text-xs font-bold text-navy focus:outline-none"
                autoFocus
              />
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={save}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-wa px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#146340] disabled:opacity-60"
            >
              <Check className="h-3 w-3" /> Save
            </button>
            <button
              type="button"
              onClick={() => {
                setVal(String(item.amountPaid ?? 0));
                setEditing(false);
              }}
              className="rounded-lg border border-line px-2 py-1.5 text-[11px] text-slate-500 hover:bg-parchment"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <span className="font-display text-sm font-bold text-navy tabular-nums">
              ₹{Number(item.amountPaid || 0).toLocaleString('en-IN')}
            </span>
            <button
              type="button"
              onClick={() => {
                setVal(String(item.amountPaid ?? 0));
                setEditing(true);
              }}
              className="rounded-lg border border-gold/40 bg-parchment px-2.5 py-1 text-[11px] font-semibold text-navy hover:bg-amber-50"
            >
              Edit Price
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminStudentsTab({
  data,
  loading,
  onReload,
  onOpenGrant,
  showToast,
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'buyers' | 'custom' | 'unregistered'
  const [expandedEmail, setExpandedEmail] = useState(null);

  const summary = data?.summary || {};
  const students = data?.students || [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const items =
        (s.courses?.length || 0) + (s.materials?.length || 0) + (s.videos?.length || 0);
      const hasCustom =
        (s.courses || []).some((c) => c.isCustomPrice) ||
        (s.materials || []).some((m) => m.isCustomPrice) ||
        (s.videos || []).some((v) => v.isCustomPrice);
      if (filter === 'buyers' && items === 0) return false;
      if (filter === 'custom' && !hasCustom) return false;
      if (filter === 'unregistered' && s.isRegisteredAccount) return false;
      if (!q) return true;
      return (
        (s.name || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.board || '').toLowerCase().includes(q) ||
        (s.studentClass || '').toLowerCase().includes(q)
      );
    });
  }, [students, query, filter]);

  function exportCsv() {
    if (!filtered.length) return;
    const header = [
      'Name',
      'Email',
      'Phone',
      'Board',
      'Class',
      'Account Status',
      'Attendance %',
      'Test Avg %',
      'Courses Count',
      'Materials Count',
      'Total Paid (INR)',
    ];
    const lines = [
      header.join(','),
      ...filtered.map((s) =>
        [
          s.name,
          s.email,
          s.phone || '',
          s.board || '',
          s.studentClass || '',
          s.isRegisteredAccount ? 'Registered' : 'Grant Only',
          s.attendance?.percentage ?? '',
          s.tests?.avgPercent ?? '',
          s.courses?.length || 0,
          s.materials?.length || 0,
          s.totalPaid || 0,
        ]
          .map(csvEscape)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `the-concept-students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} student row(s) to CSV.`);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Revenue"
          value={`₹${Number(summary.totalRevenue || 0).toLocaleString('en-IN')}`}
          sub={`${summary.customPriceCount || 0} custom-priced deal${summary.customPriceCount === 1 ? '' : 's'}`}
          icon={IndianRupee}
          tone="hero"
        />
        <StatCard
          label="Registered Students"
          value={summary.registeredStudents || 0}
          sub={`${summary.attendanceDays || 0} attendance day${summary.attendanceDays === 1 ? '' : 's'} marked`}
          icon={Users}
          tone="emerald"
        />
        <StatCard
          label="Course Revenue"
          value={`₹${Number(summary.courseRevenue || 0).toLocaleString('en-IN')}`}
          sub={`${summary.courseGrants || 0} course grant${summary.courseGrants === 1 ? '' : 's'}`}
          icon={BookOpen}
        />
        <StatCard
          label="Materials & Videos"
          value={`₹${Number((summary.materialRevenue || 0) + (summary.videoRevenue || 0)).toLocaleString('en-IN')}`}
          sub={`${summary.materialGrants || 0} material • ${summary.videoGrants || 0} video grant${summary.videoGrants === 1 ? '' : 's'}`}
          icon={Film}
          tone="gold"
        />
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All Students' },
            { id: 'buyers', label: 'With Purchases' },
            { id: 'custom', label: 'Custom Priced' },
            { id: 'unregistered', label: 'Not Signed Up Yet' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors ${
                filter === f.id
                  ? 'bg-navy text-white border-navy'
                  : 'bg-white text-slate-600 border-line hover:border-gold/60'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, board..."
              className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={!filtered.length}
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-parchment disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => onOpenGrant()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-wa px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#146340]"
          >
            <KeyRound className="h-3.5 w-3.5" /> Grant Access
          </button>
        </div>
      </div>

      {/* Info Strip */}
      <div className="rounded-xl border border-gold/30 bg-parchment/60 px-4 py-2.5 text-xs text-slate-700 flex items-center gap-2">
        <IndianRupee className="h-4 w-4 text-gold shrink-0" />
        <span>
          Click any student row to inspect purchases and adjust their{' '}
          <strong>individual price paid</strong> without modifying listed course prices or other
          students.
        </span>
      </div>

      {/* Student Roster */}
      {loading ? (
        <p className="text-sm text-slate-500 py-8 text-center">Loading students and revenue...</p>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students match this filter"
          description="Registered students and anyone granted a course or study material appear here automatically."
          actionLabel="Grant Access"
          onAction={() => onOpenGrant()}
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((s) => {
            const open = expandedEmail === s.email;
            const totalItems =
              (s.courses?.length || 0) + (s.materials?.length || 0) + (s.videos?.length || 0);
            return (
              <div
                key={s.email}
                className="rounded-2xl border border-line bg-white overflow-hidden shadow-xs hover:border-gold/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setExpandedEmail(open ? null : s.email)}
                  className="w-full text-left px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-parchment/25 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-gold-light uppercase">
                      {(s.name || s.email).slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-sm sm:text-base font-bold text-navy truncate">
                          {s.name}
                        </p>
                        {!s.isRegisteredAccount && (
                          <StatusBadge tone="gold">Not signed up yet</StatusBadge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {s.email}
                        {s.board && ` • ${s.board}`}
                        {s.studentClass && ` • ${s.studentClass}`}
                        {s.phone && ` • ${s.phone}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 text-xs shrink-0">
                    <div className="text-center min-w-[54px]">
                      <p className="text-[10px] uppercase text-slate-400">Attend.</p>
                      <p className="font-bold text-navy tabular-nums">
                        {s.attendance?.percentage !== null ? `${s.attendance.percentage}%` : '—'}
                      </p>
                    </div>
                    <div className="text-center min-w-[60px]">
                      <p className="text-[10px] uppercase text-slate-400">Test Avg</p>
                      <p className="font-bold text-navy tabular-nums">
                        {s.tests?.avgPercent !== null
                          ? `${s.tests.avgPercent}% (${s.tests.taken})`
                          : '—'}
                      </p>
                    </div>
                    <div className="text-center min-w-[44px]">
                      <p className="text-[10px] uppercase text-slate-400">Items</p>
                      <p className="font-bold text-navy tabular-nums">{totalItems}</p>
                    </div>
                    <div className="text-right min-w-[72px]">
                      <p className="text-[10px] uppercase text-slate-400">Paid</p>
                      <p className="font-display text-base font-bold text-emerald-wa tabular-nums">
                        ₹{Number(s.totalPaid || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    {open ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {open && (
                  <div className="border-t border-line bg-paper/75 px-5 py-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-navy">
                        Purchased Books &amp; Paid Materials ({totalItems})
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenGrant(s.email)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-wa px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#146340]"
                      >
                        <KeyRound className="h-3 w-3" /> Grant Item to {s.name?.split(' ')[0] || 'Student'}
                      </button>
                    </div>

                    {totalItems === 0 ? (
                      <p className="text-xs text-slate-500">
                        No courses or paid study materials granted to {s.email} yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {s.courses.map((c) => (
                          <PriceRow
                            key={c.enrollmentId}
                            item={c}
                            kind="course"
                            onSaved={onReload}
                            showToast={showToast}
                          />
                        ))}
                        {s.materials.map((m) => (
                          <PriceRow
                            key={m.grantId}
                            item={m}
                            kind="material"
                            onSaved={onReload}
                            showToast={showToast}
                          />
                        ))}
                        {(s.videos || []).map((v) => (
                          <PriceRow
                            key={v.grantId}
                            item={v}
                            kind="video"
                            onSaved={onReload}
                            showToast={showToast}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
