import { Link } from 'react-router-dom';
import { Award, CheckCircle2, ClipboardCheck, Layers } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import { COMPETITIVE_EXAMS, SITE } from '../config/site.js';

export default function CompetitiveEdgePage() {
  return (
    <>
      <Seo
        title="Competitive Edge"
        description="THE CONCEPT – COMPETITIVE EDGE: focused English preparation for SSC, WBCS, Banking, Railways, and Defence examinations in Medinipur."
      />
      <PageHero
        breadcrumb="Competitive Edge"
        eyebrow="Dedicated Competitive Wing"
        title={SITE.competitiveBrand}
        description="Focused English preparation for competitive examinations — built on grammatical accuracy, rapid reading comprehension, root-based vocabulary, and weekly performance analysis."
        image="/images/competitive-prep.jpg"
      >
        <WhatsAppButton
          label="Enquire for Competitive Batch"
          message="Hello Sir/Ma'am, I would like details about THE CONCEPT – COMPETITIVE EDGE batch timings and fees."
        />
        <Link
          to="/mock-tests"
          className="inline-flex items-center rounded-md border border-slate-400/50 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10"
        >
          View Mock Test Structure
        </Link>
      </PageHero>

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-14 space-y-10 sm:space-y-12">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy mb-6">
            Examinations Covered
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {COMPETITIVE_EXAMS.map((exam) => (
              <div
                key={exam.name}
                className="rounded-lg border border-line bg-white p-5 hover:border-gold/70 transition-colors"
              >
                <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-parchment text-navy">
                  <Award className="h-4 w-4 text-gold" />
                </div>
                <h3 className="font-display text-base font-bold text-navy">{exam.name}</h3>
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
              <h2 className="font-display text-2xl font-bold text-navy">
                Four Core Pillars of Competitive English
              </h2>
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

        <div className="rounded-lg border border-navy/15 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ClipboardCheck className="h-6 w-6 text-gold shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-lg font-bold text-navy">
                Try Free Sample Pages Before Enrolling
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Preview our published Competitive Edge compendium PDF under Learning Resources.
              </p>
            </div>
          </div>
          <Link
            to="/resources"
            className="rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-soft"
          >
            Preview Resources
          </Link>
        </div>
      </section>
    </>
  );
}
