import { useState } from 'react';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import { ACADEMIC_PROGRAMMES, SITE, buildWhatsAppUrl } from '../config/site.js';
import { useSiteSettings } from '../context/SiteSettingsContext.jsx';

export default function AdmissionsPage() {
  const { settings } = useSiteSettings();
  const [form, setForm] = useState({
    studentName: '',
    email: '',
    phone: '',
    programme: ACADEMIC_PROGRAMMES[0].title,
    message: '',
  });

  function handleSubmit(e) {
    e.preventDefault();
    const lines = [
      `Admission Enquiry — THE CONCEPT Academy`,
      ``,
      `Student Name: ${form.studentName}`,
      `Email ID: ${form.email || 'Not provided'}`,
      `Phone: ${form.phone}`,
      `Interested Programme: ${form.programme}`,
      form.message ? `Note: ${form.message}` : null,
    ].filter(Boolean);
    window.open(buildWhatsAppUrl(lines.join('\n')), '_blank', 'noopener,noreferrer');
  }

  return (
    <>
      <Seo
        title="Admissions"
        description="Admission procedure, eligibility, batch schedules, and WhatsApp enquiry for THE CONCEPT — English Language & Literature Academy, Medinipur."
      />
      <PageHero
        breadcrumb="Admissions"
        eyebrow={SITE.sessionLabel}
        title="Admission Procedure & Batch Enquiries"
        description="Admissions and fee confirmation are conducted manually at our Medinipur centre or directly with the teacher via WhatsApp. No online payment gateway is used."
        image="/images/study-group.jpg"
      />

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10">
        <div className="lg:col-span-6 space-y-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-navy mb-4">
              How Admission &amp; Access Works
            </h2>
            <ol className="space-y-4">
              {[
                {
                  title: '1. Select Your Programme or Course PDF',
                  desc: 'Explore our 10 classroom programmes or preview the first 2–3 pages of published PDFs online.',
                },
                {
                  title: '2. Submit Enquiry on WhatsApp',
                  desc: `Send your name, email ID, and desired batch/course directly to the teacher on WhatsApp (${settings.phoneDisplay}).`,
                },
                {
                  title: '3. Offline Fee Confirmation',
                  desc: 'Complete admission/fee payment manually in person at the academy or as guided by the teacher.',
                },
                {
                  title: '4. Instant Portal Activation',
                  desc: 'Give your Email ID to the teacher. Once granted in the academy portal, sign in with Email + Password to read full course PDFs and mock tests.',
                },
              ].map((step) => (
                <li
                  key={step.title}
                  className="rounded-lg border border-line bg-white p-4 flex items-start gap-3"
                >
                  <CheckCircle2 className="h-5 w-5 text-emerald-wa shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-sm text-navy">{step.title}</h3>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600">{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-lg border border-line bg-parchment p-5 text-sm text-slate-700 space-y-2">
            <h3 className="font-display text-base font-bold text-navy">Eligibility &amp; Batches</h3>
            <p>
              <strong>School Boards:</strong> Students of Classes VI–XII enrolled under ICSE, ISC,
              CBSE, WBBSE (Madhyamik), or WBCHSE (HS).
            </p>
            <p>
              <strong>Competitive Edge:</strong> College students, graduates, and aspirants
              preparing for SSC, WBCS, Banking, Railways, and Defence English papers.
            </p>
          </div>
        </div>

        {/* WhatsApp Enquiry Form */}
        <div className="lg:col-span-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-line bg-white p-6 sm:p-8 space-y-4 shadow-sm"
          >
            <h2 className="font-display text-xl font-bold text-navy">
              Send Admission Enquiry via WhatsApp
            </h2>
            <p className="text-xs text-slate-500">
              Submitting opens WhatsApp with your details pre-filled for the teacher.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Student Full Name *
              </label>
              <input
                type="text"
                required
                value={form.studentName}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                placeholder="e.g., Riya Sen"
                className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 ..."
                  className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email ID (for portal access)
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="student@gmail.com"
                  className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Programme
              </label>
              <select
                value={form.programme}
                onChange={(e) => setForm({ ...form, programme: e.target.value })}
                className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
              >
                {ACADEMIC_PROGRAMMES.map((p) => (
                  <option key={p.id} value={`${p.title} (${p.board} • ${p.level})`}>
                    {p.title} ({p.board} &bull; {p.level})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Questions / Preferred Timing
              </label>
              <textarea
                rows={3}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Class, school name, or preferred batch days..."
                className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-emerald-wa px-4 py-3 text-sm font-semibold text-white hover:bg-[#16593e] transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Continue to WhatsApp</span>
            </button>
          </form>
        </div>
      </section>
    </>
  );
}
