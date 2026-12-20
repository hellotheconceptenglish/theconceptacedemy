import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Unlock, XCircle } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import CourseBookCover from '../components/CourseBookCover.jsx';
import IncludedMaterialsList from '../components/IncludedMaterialsList.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import { CardSkeletonGrid } from '../components/Skeletons.jsx';
import { COURSE_BOARDS, PRACTICE_MCQS } from '../config/site.js';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ResourcesPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [boardFilter, setBoardFilter] = useState('All');
  const [readerState, setReaderState] = useState(null);
  const [answers, setAnswers] = useState({});

  useEffect(() => {
    setLoading(true);
    const query = boardFilter === 'All' ? '' : `?board=${encodeURIComponent(boardFilter)}`;
    apiRequest(`/courses${query}`)
      .then((d) => setCourses(d.courses || []))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, [boardFilter, user]);

  return (
    <>
      <Seo
        title="Learning Resources"
        description="Grammar exercises, literature study PDFs with free page previews, worksheets, and interactive MCQs at THE CONCEPT."
      />
      <PageHero
        breadcrumb="Learning Resources"
        eyebrow="PDFs, Worksheets & Practice"
        title="Study Materials & Free Sample Previews"
        description="Browse published grammar books, literature companions, and competitive modules. Preview the opening pages free — and unlock complete view-only editions directly through the teacher on WhatsApp."
        image="/images/books-showcase.jpg"
      />

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-12 space-y-10 sm:space-y-14">
        {/* Published Course PDFs */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <h2 className="font-display text-2xl font-bold text-navy">
              Published Course PDFs
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {['All', ...COURSE_BOARDS].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBoardFilter(b)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                    boardFilter === b
                      ? 'bg-navy text-white border-navy'
                      : 'bg-white text-slate-700 border-line hover:border-navy/40'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <CardSkeletonGrid count={3} />
          ) : courses.length === 0 ? (
            <div className="rounded-lg border border-line bg-white p-8 text-center text-sm text-slate-600">
              No PDF study resources found for this category yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {courses.map((course) => (
                <article
                  key={course._id}
                  className="flex flex-col rounded-2xl border border-line bg-white p-5 card-lift"
                >
                  <CourseBookCover course={course} compact />
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      {course.level || 'All Levels'}
                    </span>
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-gold">
                      {course.feeLabel}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-navy leading-snug">
                    {course.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 line-clamp-3 flex-1">
                    {course.description}
                  </p>
                  <IncludedMaterialsList materials={course.studyMaterials} compact />

                  <div className="mt-5 pt-4 border-t border-line flex flex-wrap gap-2">
                    {course.hasAccess ? (
                      <button
                        type="button"
                        onClick={() =>
                          setReaderState({
                            course,
                            metaUrl: `/api/courses/${course._id}/view-meta`,
                            pageUrlBase: `/api/courses/${course._id}/page`,
                          })
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-navy px-3 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
                      >
                        <Unlock className="h-3.5 w-3.5 text-gold-light" />
                        <span>Read Full PDF</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setReaderState({
                              course,
                              metaUrl: `/api/courses/${course._id}/view-meta`,
                              pageUrlBase: `/api/courses/${course._id}/page`,
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-navy px-3 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview ({Math.min(course.previewPages, course.totalPages)}p)</span>
                        </button>
                        <WhatsAppButton
                          size="sm"
                          label="Buy Now"
                          course={course}
                          student={user}
                          className="flex-1"
                        />
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Interactive Grammar & Vocabulary Practice MCQs */}
        <div className="border-t border-line pt-12">
          <div className="max-w-2xl mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Quick Self-Check
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy">
              Grammar &amp; Vocabulary Practice MCQs
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Select an answer below to receive instant conceptual feedback.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {PRACTICE_MCQS.map((q, idx) => {
              const chosen = answers[q.id];
              const isAnswered = chosen !== undefined;
              const isCorrect = chosen === q.answerIndex;
              return (
                <article
                  key={q.id}
                  className="rounded-lg border border-line bg-white p-5 space-y-3"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="rounded-full bg-parchment px-2.5 py-0.5 text-navy">
                      {q.topic}
                    </span>
                    <span className="text-slate-400">Q{idx + 1}</span>
                  </div>
                  <p className="font-medium text-sm text-navy leading-relaxed">{q.question}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      let style =
                        'border-line bg-paper text-slate-700 hover:border-navy/40';
                      if (isAnswered) {
                        if (optIdx === q.answerIndex) {
                          style = 'border-emerald-wa bg-emerald-50 text-emerald-900 font-semibold';
                        } else if (optIdx === chosen) {
                          style = 'border-red-300 bg-red-50 text-red-900';
                        } else {
                          style = 'border-line bg-paper/60 text-slate-400';
                        }
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={`rounded-md border px-3 py-2 text-left text-xs transition-colors ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <div
                      className={`flex items-start gap-2 rounded-md p-3 text-xs ${
                        isCorrect
                          ? 'bg-emerald-50 text-emerald-900'
                          : 'bg-amber-50 text-amber-900'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-wa" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                      )}
                      <span>{q.explanation}</span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <PdfReaderModal
        isOpen={Boolean(readerState)}
        onClose={() => setReaderState(null)}
        title={readerState?.course?.title || ''}
        metaUrl={readerState?.metaUrl}
        pageUrlBase={readerState?.pageUrlBase}
        course={readerState?.course}
        student={user}
      />
    </>
  );
}
