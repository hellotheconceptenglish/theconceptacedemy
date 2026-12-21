import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileQuestion,
  IndianRupee,
  KeyRound,
  Layers,
  Pin,
  Plus,
  Users,
} from 'lucide-react';
import { StatCard, StatusBadge } from './AdminUi.jsx';
import { formatDate } from '../../api/client.js';

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function AdminOverviewTab({
  user,
  announcements = [],
  courses = [],
  materials = [],
  enrollments = [],
  materialGrants = [],
  tests = [],
  onlineTests = [],
  studentsRevenue = null,
  attendanceHistory = [],
  onNavigate,
  onQuickAction,
}) {
  const summary = studentsRevenue?.summary || {};
  const totalRevenue = Number(summary.totalRevenue || 0);
  const courseRev = Number(summary.courseRevenue || 0);
  const materialRev = Number(summary.materialRevenue || 0);
  const courseShare = totalRevenue > 0 ? Math.round((courseRev / totalRevenue) * 100) : 0;
  const materialShare = totalRevenue > 0 ? 100 - courseShare : 0;

  const pendingReviews = onlineTests.reduce(
    (sum, t) => sum + Number(t.stats?.pendingReviewCount || 0),
    0
  );
  const liveTestsCount = onlineTests.filter((t) => t.phase === 'live').length;
  const upcomingTests = onlineTests
    .filter((t) => t.phase === 'upcoming' || t.phase === 'live')
    .slice(0, 4);
  const recentNotices = announcements.slice(0, 3);
  const recentGrants = [
    ...enrollments.map((e) => ({
      id: `c-${e._id}`,
      email: e.email,
      title: e.courseId?.title || 'Course book',
      kind: 'Course',
      date: e.grantedAt,
    })),
    ...materialGrants.map((g) => ({
      id: `m-${g._id}`,
      email: g.email,
      title: g.materialId?.title || 'Study material',
      kind: 'Material',
      date: g.grantedAt,
    })),
  ]
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 5);

  const recentAttendance = (attendanceHistory || []).slice(0, 7).reverse();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Executive Hero Banner */}
      <section className="rounded-3xl bg-navy-mesh text-white p-6 sm:p-8 border border-gold/35 shadow-xl relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-gold/15 blur-3xl"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-light">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold leading-tight">
              {getGreeting()}, {user?.name?.split(' ')[0] || 'Sir'}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-200/90 max-w-xl">
              {pendingReviews > 0
                ? `${pendingReviews} short-answer submission${pendingReviews === 1 ? '' : 's'} waiting for review.`
                : liveTestsCount > 0
                  ? `${liveTestsCount} online timed test${liveTestsCount === 1 ? ' is' : 's are'} live right now.`
                  : 'Everything is up to date. Manage books, tests, students, and daily attendance from here.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onQuickAction('grant')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-wa px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#146340] shadow-md transition-colors"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Grant Access
            </button>
            <button
              type="button"
              onClick={() => onQuickAction('new-online-test')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2.5 text-xs font-semibold text-navy-deep hover:bg-gold-bright shadow-md transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              New Online Test
            </button>
            <button
              type="button"
              onClick={() => onQuickAction('new-course')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
            >
              <BookOpen className="h-3.5 w-3.5 text-gold-light" />
              Upload Course
            </button>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
            >
              <Calendar className="h-3.5 w-3.5 text-gold-light" />
              Attendance
            </button>
          </div>
        </div>
      </section>

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Revenue"
          value={`₹${totalRevenue.toLocaleString('en-IN')}`}
          sub={`${summary.customPriceCount || 0} custom-priced deal${summary.customPriceCount === 1 ? '' : 's'}`}
          icon={IndianRupee}
          tone="hero"
          onClick={() => onNavigate('students')}
        />
        <StatCard
          label="Registered Students"
          value={summary.registeredStudents ?? 0}
          sub={`${enrollments.length + materialGrants.length} active access grants`}
          icon={Users}
          tone="emerald"
          onClick={() => onNavigate('students')}
        />
        <StatCard
          label="Pending Reviews"
          value={pendingReviews}
          sub={liveTestsCount > 0 ? `${liveTestsCount} test live now` : `${onlineTests.length} online tests total`}
          icon={FileQuestion}
          tone={pendingReviews > 0 ? 'alert' : 'gold'}
          onClick={() => onNavigate('online-tests')}
        />
        <StatCard
          label="Library & Notices"
          value={courses.length + materials.length}
          sub={`${courses.length} books • ${materials.length} materials • ${announcements.length} notices`}
          icon={Layers}
          onClick={() => onNavigate('courses')}
        />
      </div>

      {/* Main 2-Column Command Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Column: Revenue & Recent Access Grants */}
        <div className="xl:col-span-7 space-y-6">
          {/* Revenue Breakdown Card */}
          <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-navy">
                  Revenue Breakdown
                </h3>
                <p className="text-[11px] text-slate-500">
                  Calculated from actual per-student prices paid
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('students')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-gold"
              >
                Manage pricing <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="h-3.5 w-full rounded-full bg-parchment overflow-hidden flex">
              {totalRevenue > 0 ? (
                <>
                  <div
                    className="h-full bg-navy transition-all duration-500"
                    style={{ width: `${courseShare}%` }}
                  />
                  <div
                    className="h-full bg-gold transition-all duration-500"
                    style={{ width: `${materialShare}%` }}
                  />
                </>
              ) : (
                <div className="h-full w-full bg-parchment" />
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div className="rounded-xl border border-line bg-paper p-3.5">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                  <span className="h-2.5 w-2.5 rounded-full bg-navy" />
                  Course Books ({courseShare}%)
                </div>
                <p className="mt-1 font-display text-xl font-bold text-navy tabular-nums">
                  ₹{courseRev.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-slate-500">{summary.courseGrants || 0} grants</p>
              </div>
              <div className="rounded-xl border border-line bg-paper p-3.5">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                  <span className="h-2.5 w-2.5 rounded-full bg-gold" />
                  Paid Materials ({materialShare}%)
                </div>
                <p className="mt-1 font-display text-xl font-bold text-navy tabular-nums">
                  ₹{materialRev.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-slate-500">{summary.materialGrants || 0} grants</p>
              </div>
            </div>
          </div>

          {/* Recent Access Grants Feed */}
          <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-navy">
                Recent Access Grants
              </h3>
              <button
                type="button"
                onClick={() => onQuickAction('grant')}
                className="text-xs font-semibold text-emerald-wa hover:underline"
              >
                + Grant new
              </button>
            </div>

            {recentGrants.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No access grants recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-line">
                {recentGrants.map((g) => (
                  <div
                    key={g.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy text-[10px] font-bold text-gold-light uppercase">
                        {g.email.slice(0, 2)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-navy truncate">{g.email}</p>
                        <p className="text-[11px] text-slate-500 truncate">{g.title}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge tone={g.kind === 'Course' ? 'neutral' : 'gold'}>
                        {g.kind}
                      </StatusBadge>
                      <span className="hidden sm:inline text-[11px] text-slate-400">
                        {formatDate(g.date)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live/Upcoming Tests, Notices & Attendance Pulse */}
        <div className="xl:col-span-5 space-y-6">
          {/* Online Tests Pulse */}
          <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-navy flex items-center gap-2">
                <FileQuestion className="h-4 w-4 text-gold" />
                Live &amp; Upcoming Tests
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('online-tests')}
                className="text-xs font-semibold text-navy hover:text-gold"
              >
                View all
              </button>
            </div>

            {upcomingTests.length === 0 ? (
              <div className="rounded-xl bg-paper border border-dashed border-line p-5 text-center space-y-2">
                <p className="text-xs text-slate-500">No upcoming or active online tests.</p>
                <button
                  type="button"
                  onClick={() => onQuickAction('new-online-test')}
                  className="text-xs font-semibold text-navy underline"
                >
                  Schedule one now
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingTests.map((t) => (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => onNavigate('online-tests')}
                    className="w-full text-left rounded-xl border border-line bg-paper p-3.5 hover:border-gold/60 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <StatusBadge tone={t.phase === 'live' ? 'success' : 'gold'}>
                        {t.phase === 'live' ? 'LIVE NOW' : 'Scheduled'}
                      </StatusBadge>
                      <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-gold" />
                        {t.durationMinutes} min
                      </span>
                    </div>
                    <p className="font-semibold text-xs text-navy truncate">{t.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t.stats?.submittedCount || 0} / {t.stats?.registeredCount || 0} submitted
                      {t.stats?.pendingReviewCount > 0 && (
                        <span className="ml-1.5 text-burgundy font-bold">
                          • {t.stats.pendingReviewCount} to grade
                        </span>
                      )}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Attendance Pulse (Last 7 marked days) */}
          <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-navy flex items-center gap-2">
                <Calendar className="h-4 w-4 text-gold" />
                Attendance Pulse
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="text-xs font-semibold text-navy hover:text-gold"
              >
                Open sheet
              </button>
            </div>
            {recentAttendance.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                No attendance sessions marked yet.
              </p>
            ) : (
              <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                {recentAttendance.map((d) => {
                  const pct = d.total > 0 ? Math.round(((d.present + d.late) / d.total) * 100) : 0;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => onNavigate('attendance')}
                      title={`${d.date}: ${d.present} present, ${d.late} late, ${d.absent} absent`}
                      className="flex flex-col items-center gap-1.5 h-full justify-end group"
                    >
                      <span className="text-[10px] font-bold text-navy tabular-nums">
                        {pct}%
                      </span>
                      <div className="w-full max-w-[28px] rounded-t-lg bg-parchment h-16 flex items-end overflow-hidden">
                        <div
                          className="w-full rounded-t-lg bg-emerald-wa group-hover:bg-gold transition-colors"
                          style={{ height: `${Math.max(8, pct)}%` }}
                        />
                      </div>
                      <span className="text-[9px] text-slate-500 font-medium">
                        {d.date.slice(5)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Latest Notices */}
          <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-navy flex items-center gap-2">
                <Bell className="h-4 w-4 text-gold" />
                Latest Notices
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('announcements')}
                className="text-xs font-semibold text-navy hover:text-gold"
              >
                Manage
              </button>
            </div>
            {recentNotices.length === 0 ? (
              <p className="text-xs text-slate-500 py-2 text-center">No notices published yet.</p>
            ) : (
              <div className="space-y-2">
                {recentNotices.map((a) => (
                  <div
                    key={a._id}
                    className="flex items-start justify-between gap-2 rounded-xl bg-paper px-3 py-2.5 border border-line/80"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-navy truncate">{a.title}</p>
                      <p className="text-[10px] text-slate-500">
                        {a.category} &bull; {a.dateLabel || formatDate(a.createdAt)}
                      </p>
                    </div>
                    {a.pinned && <Pin className="h-3.5 w-3.5 text-gold shrink-0 mt-0.5" />}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Module Shortcuts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { id: 'courses', label: 'Course Books', count: courses.length, icon: BookOpen },
          { id: 'materials', label: 'Study Materials', count: materials.length, icon: Layers },
          { id: 'tests', label: 'PDF Mock Tests', count: tests.length, icon: ClipboardCheck },
          { id: 'settings', label: 'Portal Status', count: 'Active', icon: CheckCircle2 },
        ].map(({ id, label, count, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onNavigate(id)}
            className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 text-left hover:border-gold/60 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className="h-4 w-4 text-gold shrink-0" />
              <span className="text-xs font-semibold text-navy truncate">{label}</span>
            </div>
            <span className="text-xs font-bold text-slate-500 tabular-nums">{count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
