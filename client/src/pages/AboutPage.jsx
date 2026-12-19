import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Compass, Layers, Target } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';
import { SITE } from '../config/site.js';

export default function AboutPage() {
  return (
    <>
      <Seo
        title="About Us"
        description="Learn about THE CONCEPT — English Language & Literature Academy in Medinipur, West Bengal, our educational philosophy, and teaching methodology."
      />
      <PageHero
        breadcrumb="About Us"
        eyebrow="Institutional Identity"
        title="Dedicated to the Craft & Discipline of English"
        description="THE CONCEPT is an academic institution based in Medinipur, West Bengal, committed to building lasting mastery in English Language and Literature."
        image="/images/mentor-teaching.jpg"
      />

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-14 space-y-10 sm:space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-5 text-[15px] leading-relaxed text-slate-700">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-navy">
              Who We Are
            </h2>
            <p>
              <strong>THE CONCEPT — English Language &amp; Literature Academy</strong> is an
              academic institution based in <strong>Medinipur, West Bengal</strong>, dedicated
              exclusively to the structured teaching of English Language and Literature.
            </p>
            <p>
              Our educational philosophy is rooted in conceptual clarity, systematic instruction,
              and disciplined practice. We believe that effective learning requires far more than
              memorisation; it demands understanding, analytical thinking, and the ability to apply
              knowledge confidently in examinations and beyond.
            </p>
            <p>
              We offer structured academic programmes for <strong>ICSE, ISC, CBSE, and West Bengal Board</strong>{' '}
              students, alongside specialised grammar courses and exercise-based learning
              programmes. Through <strong>{SITE.competitiveBrand}</strong>, we also provide focused
              English preparation for competitive examinations, supported by regular mock tests and
              performance analysis.
            </p>
            <p>
              Our objective is to create a learning environment where knowledge is developed
              systematically, skills are strengthened through practice, and academic progress is
              pursued with purpose.
            </p>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="overflow-hidden rounded-2xl border border-line shadow-lg">
              <img
                src="/images/mentor-teaching.jpg"
                alt="English mentor guiding students at THE CONCEPT"
                loading="lazy"
                className="h-60 w-full object-cover object-[50%_20%]"
              />
            </div>
            <div className="rounded-2xl border-2 border-gold/50 bg-white p-7 space-y-4">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-navy text-gold-light">
              <BookOpen className="h-5 w-5" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-widest text-gold">
              Official Motto
            </p>
            <blockquote className="font-display text-2xl font-bold text-navy leading-snug">
              &ldquo;{SITE.motto}&rdquo;
            </blockquote>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every batch combines traditional literary rigour with crisp, exam-oriented evaluation
              sheets and accessible study PDFs.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                to="/programmes"
                className="rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
              >
                View 10 Programmes
              </Link>
              <WhatsAppButton
                size="sm"
                label="Speak With Us"
                message="Hello Sir/Ma'am, I would like to know more about THE CONCEPT Academy."
              />
            </div>
            </div>
          </div>
        </div>

        {/* Teaching Methodology */}
        <div className="border-t border-line pt-12">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              How We Teach
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-navy">
              Our Four-Step Teaching Methodology
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                icon: Compass,
                step: '01',
                title: 'Concept First, Rules Second',
                desc: 'Grammar structures and literary texts are introduced from first principles so students understand why a form works, not merely what to copy.',
              },
              {
                icon: Layers,
                step: '02',
                title: 'Layered Textual & Analytical Reading',
                desc: 'Prose, poetry, and drama are unpacked for theme, diction, tone, and examiner expectations with crisp quotation banks.',
              },
              {
                icon: CheckCircle2,
                step: '03',
                title: 'Exercise-Based Reinforcement',
                desc: 'Every chapter is followed by structured drills, transformation worksheets, and targeted writing assignments reviewed closely.',
              },
              {
                icon: Target,
                step: '04',
                title: 'Weekly Mock Tests & Feedback',
                desc: 'Regular Sunday tests simulate real board and competitive conditions, followed by official answer sheets and published marks analysis.',
              },
            ].map(({ icon: Icon, step, title, desc }) => (
              <div key={step} className="rounded-lg border border-line bg-white p-6 flex gap-4">
                <div className="shrink-0 flex flex-col items-center">
                  <span className="font-display text-sm font-bold text-gold">{step}</span>
                  <div className="mt-2 h-10 w-10 rounded-md bg-parchment flex items-center justify-center text-navy">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-navy">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
