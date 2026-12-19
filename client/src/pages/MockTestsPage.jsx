import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ClipboardCheck, FileText, Lock, Trophy } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import { TableSkeleton } from '../components/Skeletons.jsx';
import { apiRequest, formatDate } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function MockTestsPage() {
  const { user } = useAuth();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/tests/public')
      .then((d) => setTests(d.tests || []))
      .catch(() => setTests([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Seo
        title="Weekly Mock Tests"
        description="Weekly mock test schedule, assessment structure, and published student scores at THE CONCEPT — Medinipur."
      />
      <PageHero
        breadcrumb="Weekly Mock Tests"
        eyebrow="Regular Evaluation"
        title="Test Schedule, Structure & Published Marks"
        description="Disciplined assessment is central to steady progress. Every published test includes the question paper, official answer sheet (view-only inside the Student Portal), and published marks."
        image="/images/study-group.jpg"
      />

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-12 space-y-10 sm:space-y-12">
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
              desc: 'Logged-in students can read and download official question papers and annotated answer sheets.',
            },
            {
              icon: ClipboardCheck,
              title: 'Transparent Performance Marks',
              desc: 'Student scores, class highest, and average marks are published right after evaluation.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-lg border border-line bg-white p-5">
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-parchment text-navy">
                <Icon className="h-4 w-4 text-gold" />
              </div>
              <h2 className="font-display text-base font-bold text-navy">{title}</h2>
              <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
            </div>
          ))}
        </div>

        {/* Access Question / Answer PDF CTA */}
        <div className="rounded-lg border border-gold/40 bg-parchment p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-navy shrink-0 mt-0.5" />
            <div>
              <p className="font-display text-base font-bold text-navy">
                Need Question Paper &amp; Answer Sheet PDFs?
              </p>
              <p className="text-xs sm:text-sm text-slate-600">
                Sign in with your Email ID &amp; OTP to open full mock test PDFs and see your
                highlighted personal score.
              </p>
            </div>
          </div>
          <Link
            to={user ? '/student' : '/login'}
            className="rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
          >
            {user ? 'Open Student Dashboard' : 'Student Login'}
          </Link>
        </div>

        {/* Published Test Results */}
        <div className="space-y-6">
          <h2 className="font-display text-2xl font-bold text-navy">
            Published Tests &amp; Student Marks
          </h2>

          {loading ? (
            <TableSkeleton rows={5} cols={4} />
          ) : tests.length === 0 ? (
            <div className="rounded-lg border border-line bg-white p-8 text-center text-sm text-slate-600">
              No mock test results have been published yet.
            </div>
          ) : (
            tests.map((test) => (
              <article
                key={test._id}
                className="rounded-lg border border-line bg-white overflow-hidden"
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
            ))
          )}
        </div>
      </section>
    </>
  );
}
