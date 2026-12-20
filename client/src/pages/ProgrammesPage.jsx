import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Eye, Unlock, Calendar } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import CourseBookCover from '../components/CourseBookCover.jsx';
import IncludedMaterialsList from '../components/IncludedMaterialsList.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import { CardSkeletonGrid } from '../components/Skeletons.jsx';
import { ACADEMIC_PROGRAMMES } from '../config/site.js';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const FILTERS = ['All', 'ICSE', 'ISC', 'CBSE', 'West Bengal Board', 'Specialised Grammar', 'Competitive Edge'];

export default function ProgrammesPage() {
  const { user } = useAuth();
  const [selectedBoard, setSelectedBoard] = useState('All');
  const [pdfCourses, setPdfCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [readerState, setReaderState] = useState(null);

  useEffect(() => {
    apiRequest('/courses')
      .then((d) => setPdfCourses(d.courses || []))
      .catch(() => setPdfCourses([]))
      .finally(() => setLoading(false));
  }, [user]);

  const filteredProgrammes = useMemo(() => {
    if (selectedBoard === 'All') return ACADEMIC_PROGRAMMES;
    return ACADEMIC_PROGRAMMES.filter((p) => p.board === selectedBoard);
  }, [selectedBoard]);

  const filteredPdfCourses = useMemo(() => {
    if (selectedBoard === 'All') return pdfCourses;
    return pdfCourses.filter((c) => c.board === selectedBoard);
  }, [pdfCourses, selectedBoard]);

  return (
    <>
      <Seo
        title="Academic Programmes"
        description="All ten structured English Language & Literature programmes at THE CONCEPT — organised by ICSE, ISC, CBSE, West Bengal Board, Grammar, and Competitive Edge."
      />
      <PageHero
        breadcrumb="Academic Programmes"
        eyebrow="All Ten Structured Courses"
        title="Programmes Organised by Board & Level"
        description="Explore our complete ten-course academic structure across school boards, specialised grammar, and competitive examinations — plus published PDF study editions with free page previews."
        image="/images/books-showcase.jpg"
      />

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-12 space-y-10 sm:space-y-12">
        {/* Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((board) => (
            <button
              key={board}
              type="button"
              onClick={() => setSelectedBoard(board)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors border ${
                selectedBoard === board
                  ? 'bg-navy text-white border-navy'
                  : 'bg-white text-slate-700 border-line hover:border-navy/40'
              }`}
            >
              {board}
            </button>
          ))}
        </div>

        {/* All 10 Structured Classroom Programmes */}
        <div>
          <h2 className="font-display text-2xl font-bold text-navy mb-5">
            Classroom Programmes ({filteredProgrammes.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredProgrammes.map((prog) => (
              <article
                key={prog.id}
                className="flex flex-col rounded-lg border border-line bg-white p-6 transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-parchment px-3 py-1 text-[11px] font-semibold text-navy">
                    <BookOpen className="h-3.5 w-3.5 text-gold" />
                    {prog.board}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    Course #{String(prog.id).padStart(2, '0')} &bull; {prog.level}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold text-navy">{prog.title}</h3>
                <p className="mt-1 text-xs font-semibold text-gold">{prog.focus}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 flex-1">
                  {prog.description}
                </p>
                <div className="mt-5 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-gold" />
                    {prog.schedule}
                  </span>
                  <WhatsAppButton
                    size="sm"
                    label="Enquire on WhatsApp"
                    course={{ title: prog.title, board: prog.board, level: prog.level }}
                    student={user}
                  />
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Live Published PDF Course Editions */}
        <div className="border-t border-line pt-12">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Published Course PDFs
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy">
              Digital Study Editions &amp; Books
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
              Preview the first 2–3 pages directly online before purchasing. Full PDF access is
              granted manually by the teacher once confirmed via WhatsApp or at our centre.
            </p>
          </div>

          {loading ? (
            <CardSkeletonGrid count={3} />
          ) : filteredPdfCourses.length === 0 ? (
            <div className="rounded-lg border border-line bg-white p-8 text-center text-sm text-slate-600">
              No PDF study editions published under &ldquo;{selectedBoard}&rdquo; yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {filteredPdfCourses.map((course) => (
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
                  <h3 className="mt-2 font-display text-base font-bold text-navy leading-snug">
                    {course.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 line-clamp-3 flex-1">
                    {course.description}
                  </p>
                  <IncludedMaterialsList materials={course.studyMaterials} compact />
                  <div className="mt-4 pt-4 border-t border-line flex flex-wrap gap-2">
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
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-navy px-3 py-2 text-xs font-semibold text-white hover:bg-navy-soft"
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
