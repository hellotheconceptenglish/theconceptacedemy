import { Calendar, CheckCircle2, Clock, XCircle } from 'lucide-react';

export default function StudentAttendanceTab({ attendance, loading }) {
  const summary = attendance?.summary || { present: 0, late: 0, absent: 0, total: 0, percentage: null };
  const entries = attendance?.entries || [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-navy-mesh text-white p-5 border border-gold/35">
          <p className="text-[11px] uppercase tracking-wider text-gold-light font-semibold">
            Attendance Rate
          </p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums">
            {summary.percentage !== null ? `${summary.percentage}%` : '—'}
          </p>
          <p className="text-[11px] text-slate-300 mt-1">{summary.total} classes recorded</p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">Present</p>
          <p className="mt-1 font-display text-3xl font-bold text-emerald-wa tabular-nums">
            {summary.present}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-[11px] uppercase tracking-wider text-gold font-semibold">Late</p>
          <p className="mt-1 font-display text-3xl font-bold text-gold tabular-nums">
            {summary.late}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-[11px] uppercase tracking-wider text-red-700 font-semibold">Absent</p>
          <p className="mt-1 font-display text-3xl font-bold text-red-700 tabular-nums">
            {summary.absent}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-white overflow-hidden shadow-xs">
        <div className="px-5 py-4 bg-parchment/70 border-b border-line flex items-center gap-2">
          <Calendar className="h-4 w-4 text-gold" />
          <h3 className="font-display text-base font-bold text-navy">Attendance Record</h3>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading attendance...</p>
        ) : entries.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No attendance entries recorded for your account yet.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {entries.map((e) => (
              <div
                key={e.date}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
              >
                <div>
                  <p className="font-semibold text-navy">{e.date}</p>
                  {(e.batchLabel || e.note) && (
                    <p className="text-[11px] text-slate-500">
                      {[e.batchLabel, e.note].filter(Boolean).join(' • ')}
                    </p>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold capitalize ${
                    e.status === 'present'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : e.status === 'late'
                        ? 'bg-amber-50 border border-amber-200 text-amber-800'
                        : 'bg-red-50 border border-red-200 text-red-700'
                  }`}
                >
                  {e.status === 'present' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : e.status === 'late' ? (
                    <Clock className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {e.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
