import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Award, Calendar, ClipboardCheck, FileText, Lock, Trophy } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import { TableSkeleton } from '../components/Skeletons.jsx';
import { ACHIEVEMENT_HIGHLIGHTS } from '../config/site.js';
import { apiRequest, formatDate } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function MockTestsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/tests/public')
      .then((d) => setTests(d.tests || []))
      .catch(() => setTests([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (location.hash === '#achievements') {
      const el = document.getElementById('achievements');
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }
  }, [location.hash]);

  return (
    <>
      <Seo
        title="Tests & Results"
        description="Weekly mock test schedule, published student scores, mock test toppers, and academic achievements at The Concept — Medinipur."
      />
      <PageHero
        breadcrumb="Tests & Results"
        eyebrow="Regular Evaluation & Legacy"
        title="Weekly Mock Tests, Results & Achievements"
        description="Disciplined assessment is central to steady progress. Explore our weekly test structure, live toppers, published marks lists, and key institutional distinctions."
        image="/images/toppers-celebration.jpg"
      >
        <a
          href="#published-tests"
          className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-white hover:bg-gold-bright hover:text-navy-deep transition-colors"
        >
          <Trophy className="h-4 w-4" />
          <span>Published Marks</span>
        </a>
        <a
          href="#achievements"
          className="inline-flex items-center gap-2 rounded-lg border border-gold-light/45 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
        >
          <Award className="h-4 w-4 text-gold-light" />
          <span>Achievements &amp; Milestones</span>
        </a>
      </PageHero>

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-14 space-y-12">
        {/* Weekly Schedule & Structure */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: Calendar,
              title: 'Every Sunday, 9:00 AM',
              desc: 'Conducted in focused timed batches for ICSE, ISC, CBSE, WB Board, and Competitive Edge.',
            },
            {
              icon: FileText,
              title: 'Question & Answer PDFs',
              desc: 'Logged-in students can open official question papers and annotated answer sheets inside the portal reader.',
            },
            {
              icon: ClipboardCheck,
              title: 'Transparent Performance Marks',
              desc: 'Student scores, class highest, and average marks are published right after evaluation.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-xl border border-line bg-white p-5 card-lift">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-parchment text-navy">
                <Icon className="h-5 w-5 text-gold" />
              </div>
              <h2 className="font-display text-base font-bold text-navy">{title}</h2>
              <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
            </div>
          ))}
        </div>

        {/* Access Question / Answer PDF CTA */}
        <div className="rounded-xl border border-gold/40 bg-parchment p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-navy shrink-0 mt-0.5" />
            <div>
              <p className="font-display text-base font-bold text-navy">
                Need Question Paper &amp; Answer Sheet PDFs?
              </p>
              <p className="text-xs sm:text-sm text-slate-600">
                {user
                  ? 'Open your Student Dashboard to read full mock test PDFs and see your highlighted personal score.'
                  : 'Sign in with your Email ID & Password to open full mock test PDFs and see your highlighted personal score.'}
              </p>
            </div>
          </div>
          <Link
            to={user ? '/student' : '/login'}
            className="rounded-lg bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
          >
            {user ? 'Open Student Dashboard' : 'Student Login'}
          </Link>
        </div>

        {/* Published Test Results & Toppers */}
        <div id="published-tests" className="scroll-mt-24 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Live Test Scores
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
              Published Tests, Toppers &amp; Student Marks
            </h2>
          </div>

          {loading ? (
            <TableSkeleton rows={5} cols={4} />
          ) : tests.length === 0 ? (
            <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-slate-600">
              No mock test results have been published yet.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Topper Spotlight Summary Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {tests.map((test) => (
                  <article
                    key={`top-${test._id}`}
                    className="rounded-xl border border-line bg-white overflow-hidden shadow-xs"
                  >
                    <div className="bg-navy-mesh text-white px-5 py-3.5 flex items-center justify-between gap-2 border-b-2 border-gold">
                      <div>
                        <p className="text-[11px] text-gold-light font-semibold">
                          {test.board} &bull; {formatDate(test.testDate)}
                        </p>
                        <h3 className="font-display text-base font-bold leading-snug">
                          {test.title}
                        </h3>
                      </div>
                      <Trophy className="h-5 w-5 text-gold-light shrink-0" />
                    </div>
                    <div className="divide-y divide-line">
                      {test.results.length === 0 ? (
                        <p className="px-5 py-4 text-xs text-slate-500">Marks pending upload.</p>
                      ) : (
                        test.results.slice(0, 5).map((r, i) => (
                          <div
                            key={`${r.studentName}-${i}`}
                            className="px-5 py-2.5 flex items-center justify-between text-sm"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`w-6 text-xs font-bold tabular-nums ${
                                  i === 0 ? 'text-gold' : 'text-slate-400'
                                }`}
                              >
                                #{i + 1}
                              </span>
                              <span className="font-medium text-navy">{r.studentName}</span>
                            </div>
                            <span className="font-semibold tabular-nums text-navy">
                              {r.marks}{' '}
                              <span className="text-xs font-normal text-slate-400">
                                / {test.totalMarks}
                              </span>
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </article>
                ))}
              </div>

              {/* Complete Marks Tables */}
              {tests.map((test) => (
                <article
                  key={test._id}
                  className="rounded-xl border border-line bg-white overflow-hidden"
                >
                  <div className="bg-parchment/80 px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold mb-1">
                        <span className="rounded-full bg-white border border-line px-2.5 py-0.5 text-navy">
                          {test.board}
                        </span>
                        <span className="text-slate-500">{formatDate(test.testDate)}</span>
                        <span className="text-gold">Full Marks: {test.totalMarks}</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-navy">{test.title}</h3>
                      {test.description && (
                        <p className="mt-1 text-xs text-slate-600">{test.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      {test.stats?.highest !== null && (
                        <div className="text-right">
                          <span className="block text-slate-500">Highest</span>
                          <span className="font-bold text-navy">
                            {test.stats.highest} / {test.totalMarks}
                          </span>
                        </div>
                      )}
                      {test.stats?.average !== null && (
                        <div className="text-right">
                          <span className="block text-slate-500">Average</span>
                          <span className="font-bold text-navy">{test.stats.average}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {test.results.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-slate-500">
                      Marks list will be updated shortly.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-paper text-left text-xs uppercase tracking-wider text-slate-500 border-b border-line">
                          <tr>
                            <th className="px-5 py-2.5 font-semibold">Rank</th>
                            <th className="px-5 py-2.5 font-semibold">Student Name</th>
                            <th className="px-5 py-2.5 font-semibold">Marks</th>
                            <th className="px-5 py-2.5 font-semibold">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {test.results.map((r, idx) => (
                            <tr key={`${r.studentName}-${idx}`} className="hover:bg-parchment/40">
                              <td className="px-5 py-2.5 tabular-nums font-medium text-slate-600">
                                {idx === 0 ? (
                                  <span className="inline-flex items-center gap-1 text-gold font-bold">
                                    <Trophy className="h-3.5 w-3.5" /> 1
                                  </span>
                                ) : (
                                  idx + 1
                                )}
                              </td>
                              <td className="px-5 py-2.5 font-medium text-navy">{r.studentName}</td>
                              <td className="px-5 py-2.5 tabular-nums font-semibold text-navy">
                                {r.marks}{' '}
                                <span className="font-normal text-slate-400">
                                  / {test.totalMarks}
                                </span>
                              </td>
                              <td className="px-5 py-2.5 text-slate-600">{r.remarks || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Institutional Highlights & Achievements */}
        <div id="achievements" className="scroll-mt-24 border-t border-line pt-12 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Legacy of Excellence
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
              Key Milestones &amp; Distinctions
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ACHIEVEMENT_HIGHLIGHTS.map((item) => (
              <div
                key={item.year}
                className="rounded-xl border border-line bg-white p-6 card-lift border-t-4 border-t-gold"
              >
                <div className="flex items-center justify-between mb-3">
                  <Award className="h-6 w-6 text-gold" />
                  <span className="rounded-full bg-parchment px-3 py-0.5 text-xs font-bold text-navy">
                    {item.year}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-navy">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
