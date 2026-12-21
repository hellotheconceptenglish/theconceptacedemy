import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, Save, Search, XCircle } from 'lucide-react';
import { EmptyState, StatusBadge } from './AdminUi.jsx';
import { apiRequest } from '../../api/client.js';

export default function AdminAttendanceTab({ showToast, onHistoryLoaded, onSaved }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [batchLabel, setBatchLabel] = useState('');
  const [rows, setRows] = useState([]);
  const [history, setHistory] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exists, setExists] = useState(false);
  const [newStudent, setNewStudent] = useState({ name: '', email: '' });

  const loadDate = useCallback(
    async (targetDate) => {
      setLoading(true);
      try {
        const d = await apiRequest(`/admin/attendance?date=${encodeURIComponent(targetDate)}`);
        setRows(d.rows || []);
        setBatchLabel(d.batchLabel || '');
        setHistory(d.history || []);
        setExists(Boolean(d.exists));
        onHistoryLoaded?.(d.history || []);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast, onHistoryLoaded]
  );

  useEffect(() => {
    loadDate(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows.map((r, i) => ({ r, i }));
    return rows
      .map((r, i) => ({ r, i }))
      .filter(
        ({ r }) =>
          (r.studentName || '').toLowerCase().includes(q) ||
          (r.studentEmail || '').toLowerCase().includes(q)
      );
  }, [rows, search]);

  function setAllStatus(status) {
    setRows((prev) => prev.map((r) => ({ ...r, status })));
  }

  function updateRow(idx, patch) {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  }

  function addExtraStudent() {
    const email = newStudent.email.trim().toLowerCase();
    const name = newStudent.name.trim() || email.split('@')[0];
    if (!email || !email.includes('@')) {
      showToast('Enter a valid student email.', 'error');
      return;
    }
    if (rows.some((r) => r.studentEmail === email)) {
      showToast('Student is already on this attendance sheet.', 'error');
      return;
    }
    setRows((prev) => [
      ...prev,
      { studentEmail: email, studentName: name, status: 'present', note: '' },
    ]);
    setNewStudent({ name: '', email: '' });
  }

  async function saveAttendance() {
    if (rows.length === 0) {
      showToast('No students to save attendance for.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest('/admin/attendance', {
        method: 'PUT',
        body: { date, batchLabel, records: rows },
      });
      showToast(res.message || 'Attendance saved.');
      await loadDate(date);
      onSaved?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const total = rows.length;
  const presentCount = rows.filter((r) => r.status === 'present').length;
  const lateCount = rows.filter((r) => r.status === 'late').length;
  const absentCount = rows.filter((r) => r.status === 'absent').length;
  const presentPct = total > 0 ? Math.round((presentCount / total) * 100) : 0;
  const latePct = total > 0 ? Math.round((lateCount / total) * 100) : 0;
  const absentPct = total > 0 ? Math.max(0, 100 - presentPct - latePct) : 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fade-in">
      {/* Main Roll Call Workspace */}
      <div className="xl:col-span-9 rounded-2xl border border-line bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="text-xs font-semibold text-navy mb-1 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-gold" /> Session Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-xl border border-line bg-paper px-3.5 py-2 text-sm font-semibold text-navy"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Batch Label (optional)
              </label>
              <input
                type="text"
                value={batchLabel}
                onChange={(e) => setBatchLabel(e.target.value)}
                placeholder="e.g., Sunday Grammar Batch"
                className="rounded-xl border border-line bg-paper px-3.5 py-2 text-sm"
              />
            </div>
            {exists && <StatusBadge tone="success">Saved for {date}</StatusBadge>}
          </div>

          <button
            type="button"
            disabled={saving || rows.length === 0}
            onClick={saveAttendance}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft disabled:opacity-60 shadow-xs"
          >
            <Save className="h-3.5 w-3.5 text-gold-light" />
            {saving ? 'Saving...' : 'Save Attendance'}
          </button>
        </div>

        {/* Visual Breakdown Bar & Quick Controls */}
        <div className="space-y-3">
          <div className="h-2.5 w-full rounded-full bg-parchment overflow-hidden flex">
            {total > 0 && (
              <>
                <div className="h-full bg-emerald-wa transition-all" style={{ width: `${presentPct}%` }} />
                <div className="h-full bg-gold transition-all" style={{ width: `${latePct}%` }} />
                <div className="h-full bg-red-600 transition-all" style={{ width: `${absentPct}%` }} />
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <StatusBadge tone="success">Present: {presentCount}</StatusBadge>
              <StatusBadge tone="gold">Late: {lateCount}</StatusBadge>
              <StatusBadge tone="danger">Absent: {absentCount}</StatusBadge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find student..."
                  className="w-40 rounded-lg border border-line bg-paper pl-8 pr-2.5 py-1.5 text-xs focus:border-navy focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setAllStatus('present')}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                All Present
              </button>
              <button
                type="button"
                onClick={() => setAllStatus('absent')}
                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
              >
                All Absent
              </button>
            </div>
          </div>
        </div>

        {/* Roll Call Table */}
        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">Loading roll call...</p>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No students on this sheet yet"
            description="Registered student accounts populate automatically here, or add a student manually below."
          />
        ) : (
          <div className="rounded-xl border border-line overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-parchment text-left text-[11px] uppercase tracking-wider text-slate-600 border-b border-line">
                <tr>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRows.map(({ r, i }) => (
                  <tr key={r.studentEmail} className="hover:bg-parchment/25">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy text-xs sm:text-sm">{r.studentName}</p>
                      <p className="text-[11px] text-slate-500">
                        {r.studentEmail}
                        {r.studentClass && ` • ${r.studentClass}`}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="inline-flex rounded-xl border border-line bg-paper p-0.5 gap-0.5">
                        <button
                          type="button"
                          onClick={() => updateRow(i, { status: 'present' })}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            r.status === 'present'
                              ? 'bg-emerald-wa text-white shadow-xs'
                              : 'text-slate-600 hover:bg-white'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" /> P
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRow(i, { status: 'late' })}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            r.status === 'late'
                              ? 'bg-gold text-white shadow-xs'
                              : 'text-slate-600 hover:bg-white'
                          }`}
                        >
                          <Clock className="h-3 w-3" /> L
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRow(i, { status: 'absent' })}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            r.status === 'absent'
                              ? 'bg-red-700 text-white shadow-xs'
                              : 'text-slate-600 hover:bg-white'
                          }`}
                        >
                          <XCircle className="h-3 w-3" /> A
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={r.note || ''}
                        onChange={(e) => updateRow(i, { note: e.target.value })}
                        placeholder="Optional remark..."
                        className="w-full min-w-[130px] rounded-lg border border-line bg-paper px-2.5 py-1.5 text-xs focus:border-navy focus:outline-none"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Add Extra Student Row */}
        <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-line">
          <input
            type="text"
            value={newStudent.name}
            onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
            placeholder="Extra student name..."
            className="sm:w-52 rounded-xl border border-line bg-paper px-3 py-2 text-xs"
          />
          <input
            type="email"
            value={newStudent.email}
            onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
            placeholder="student@gmail.com"
            className="flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={addExtraStudent}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-parchment"
          >
            <Plus className="h-3.5 w-3.5" /> Add Student
          </button>
        </div>
      </div>

      {/* History Sidebar */}
      <aside className="xl:col-span-3 rounded-2xl border border-line bg-white p-5 shadow-xs space-y-3 h-fit xl:sticky xl:top-20">
        <h3 className="font-display text-base font-bold text-navy">Recent Sessions</h3>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No saved dates yet.</p>
        ) : (
          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {history.map((h) => (
              <button
                key={h.date}
                type="button"
                onClick={() => setDate(h.date)}
                className={`w-full text-left rounded-xl border p-3 transition-colors ${
                  h.date === date
                    ? 'border-gold bg-parchment shadow-xs'
                    : 'border-line bg-paper hover:border-gold/50'
                }`}
              >
                <p className="font-display text-xs font-bold text-navy">{h.date}</p>
                {h.batchLabel && (
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{h.batchLabel}</p>
                )}
                <div className="mt-1.5 flex items-center gap-3 text-[11px] font-bold">
                  <span className="text-emerald-wa">P: {h.present}</span>
                  <span className="text-gold">L: {h.late}</span>
                  <span className="text-red-700">A: {h.absent}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
