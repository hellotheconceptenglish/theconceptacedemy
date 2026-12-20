import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Award, BookOpen, Calendar, CheckCircle2, ClipboardCheck, Eye, Layers, Unlock } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import CourseBookCover from '../components/CourseBookCover.jsx';
import IncludedMaterialsList from '../components/IncludedMaterialsList.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import PdfReaderModal from '../components/PdfReaderModal.jsx';
import { CardSkeletonGrid } from '../components/Skeletons.jsx';
import { ACADEMIC_PROGRAMMES, COMPETITIVE_EXAMS, SITE } from '../config/site.js';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const FILTERS = ['All', 'ICSE', 'ISC', 'CBSE', 'West Bengal Board', 'Specialised Grammar', 'Competitive Edge'];

export default function ProgrammesPage() {
  const { user } = useAuth();
  const location = useLocation();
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

  useEffect(() => {
    if (location.hash === '#competitive-edge') {
      const el = document.getElementById('competitive-edge');
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }
  }, [location.hash]);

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
        title="Academics & Competitive Edge"
        description="All ten structured English Language & Literature programmes plus THE CONCEPT – COMPETITIVE EDGE for SSC, WBCS, Banking, Railways, and Defence."
      />
      <PageHero
        breadcrumb="Academics"
        eyebrow="School Boards & Competitive Wing"
        title="Academic Programmes & Competitive Edge"
        description="Explore our complete ten-course academic structure across ICSE, ISC, CBSE, West Bengal Board, and specialised grammar — plus our dedicated competitive examination wing."
        image="/images/books-showcase.jpg"
      >
        <a
          href="#programmes-list"
          className="inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-white hover:bg-gold-bright hover:text-navy-deep transition-colors"
        >
          <BookOpen className="h-4 w-4" />
          <span>10 Programmes</span>
        </a>
        <a
          href="#competitive-edge"
          className="inline-flex items-center gap-2 rounded-lg border border-gold-light/45 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
        >
          <Award className="h-4 w-4 text-gold-light" />
          <span>Competitive Edge</span>
        </a>
      </PageHero>

      <section id="programmes-list" className="scroll-mt-24 w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-12 space-y-10 sm:space-y-12">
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

        {/* Dedicated Competitive Edge Wing (Merged) */}
        <div
          id="competitive-edge"
          className="scroll-mt-24 border-t border-line pt-12 space-y-10"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                Dedicated Competitive Wing
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
                {SITE.competitiveBrand}
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Focused English preparation for competitive examinations — built on grammatical
                accuracy, rapid reading comprehension, root-based vocabulary, and weekly performance
                analysis.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <WhatsAppButton
                size="sm"
                label="Enquire for Competitive Batch"
                message="Hello Sir/Ma'am, I would like details about THE CONCEPT – COMPETITIVE EDGE batch timings and fees."
                className="rounded-lg"
              />
              <Link
                to="/mock-tests"
                className="inline-flex items-center rounded-lg border border-navy px-4 py-2 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
              >
                Tests &amp; Results
              </Link>
            </div>
          </div>

          <div>
            <h3 className="font-display text-xl font-bold text-navy mb-5">
              Examinations Covered
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {COMPETITIVE_EXAMS.map((exam) => (
                <div
                  key={exam.name}
                  className="rounded-xl border border-line bg-white p-5 hover:border-gold/70 transition-colors card-lift"
                >
                  <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-parchment text-navy">
                    <Award className="h-4 w-4 text-gold" />
                  </div>
                  <h4 className="font-display text-base font-bold text-navy">{exam.name}</h4>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{exam.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-line shadow-lg">
              <img
                src="/images/competitive-prep.jpg"
                alt="Aspirant preparing for competitive English exams"
                loading="lazy"
                className="h-72 w-full object-cover object-[50%_20%]"
              />
            </div>
            <div className="lg:col-span-7 rounded-2xl border border-line bg-parchment p-6 sm:p-8 space-y-5">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold mb-2">
                  <Layers className="h-4 w-4" />
                  <span>Subject Coverage</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-navy">
                  Core Pillars of Competitive English
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Rather than chasing shortcuts that fail under exam twists, our curriculum builds
                  reliable accuracy across every objective and descriptive section.
                </p>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {[
                  'Error Spotting, Sentence Improvement & Concord Logic',
                  'Reading Comprehension, Cloze Tests & Para-Jumbles',
                  'Root-Word Vocabulary, Idioms, Phrasal Verbs & Synonyms',
                  'Descriptive Precis, Editorial Essays & Formal Letters',
                  'Timed Sunday Mock Tests with Official Answer Sheets',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-wa shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-gold/30 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ClipboardCheck className="h-6 w-6 text-gold shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-bold text-navy">
                  Try Free Sample Pages Before Enrolling
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  Preview our published Competitive Edge books and study materials anytime.
                </p>
              </div>
            </div>
            <Link
              to="/courses#study-materials"
              className="rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-soft transition-colors"
            >
              Browse Courses &amp; Materials
            </Link>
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
