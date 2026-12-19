import { useEffect, useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import { TableSkeleton } from '../components/Skeletons.jsx';
import { ACHIEVEMENT_HIGHLIGHTS } from '../config/site.js';
import { apiRequest, formatDate } from '../api/client.js';

export default function ResultsPage() {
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
        title="Results & Achievements"
        description="Academic distinctions, student accomplishments, and latest weekly mock test scoreboards from THE CONCEPT — Medinipur."
      />
      <PageHero
        breadcrumb="Results & Achievements"
        eyebrow="Legacy of Excellence"
        title="Academic Results & Student Accomplishments"
        description="Consistent practice produces measurable academic outcomes across ICSE, ISC, CBSE, West Bengal Board, and competitive examinations."
        image="/images/toppers-celebration.jpg"
      />

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-12 space-y-10 sm:space-y-12">
        {/* Institutional Highlights */}
        <div>
          <h2 className="font-display text-2xl font-bold text-navy mb-6">
            Key Milestones &amp; Distinctions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ACHIEVEMENT_HIGHLIGHTS.map((item) => (
              <div key={item.year} className="rounded-lg border border-line bg-white p-6">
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

        {/* Live Published Mock Test Leaderboards */}
        <div className="border-t border-line pt-12 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Live Test Scores
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy">
              Recent Weekly Mock Test Toppers
            </h2>
          </div>

          {loading ? (
            <TableSkeleton rows={4} cols={4} />
          ) : tests.length === 0 ? (
            <div className="rounded-lg border border-line bg-white p-8 text-center text-sm text-slate-600">
              No mock test results published yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {tests.map((test) => (
                <article
                  key={test._id}
                  className="rounded-lg border border-line bg-white overflow-hidden"
                >
                  <div className="bg-navy text-white px-5 py-3.5 flex items-center justify-between gap-2">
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
                      test.results.slice(0, 6).map((r, i) => (
                        <div
                          key={`${r.studentName}-${i}`}
                          className="px-5 py-2.5 flex items-center justify-between text-sm"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-5 text-xs font-bold tabular-nums ${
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
          )}
        </div>
      </section>
    </>
  );
}
