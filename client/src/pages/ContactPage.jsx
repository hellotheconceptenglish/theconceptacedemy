import { useState } from 'react';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import { SITE, buildWhatsAppUrl } from '../config/site.js';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });

  function handleSubmit(e) {
    e.preventDefault();
    const msg = [
      `Website Enquiry — THE CONCEPT Academy`,
      `Name: ${form.name}`,
      form.phone ? `Phone: ${form.phone}` : null,
      form.email ? `Email: ${form.email}` : null,
      `Message: ${form.message}`,
    ]
      .filter(Boolean)
      .join('\n');
    window.open(buildWhatsAppUrl(msg), '_blank', 'noopener,noreferrer');
  }

  return (
    <>
      <Seo
        title="Contact Us"
        description="Contact THE CONCEPT — English Language & Literature Academy in Medinipur, West Bengal. Phone, email, address, and WhatsApp enquiry."
      />
      <PageHero
        breadcrumb="Contact Us"
        eyebrow="Medinipur Centre"
        title="Get in Touch With THE CONCEPT"
        description="Reach out directly for batch schedules, manual course purchases, portal activation, or general academic enquiries."
        image="/images/hero-academy.jpg"
      />

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10">
        <div className="lg:col-span-5 space-y-4">
          {[
            {
              icon: Phone,
              label: 'Phone & WhatsApp',
              value: SITE.phoneDisplay,
              href: `tel:${SITE.phoneDisplay.replace(/\s+/g, '')}`,
            },
            {
              icon: Mail,
              label: 'Email',
              value: SITE.email,
              href: `mailto:${SITE.email}`,
            },
            {
              icon: MapPin,
              label: 'Location',
              value: SITE.address,
              href: null,
            },
            {
              icon: Clock,
              label: 'Timings',
              value: SITE.hours,
              href: null,
            },
          ].map(({ icon: Icon, label, value, href }) => (
            <div key={label} className="rounded-lg border border-line bg-white p-5 flex gap-4">
              <div className="h-10 w-10 shrink-0 rounded-md bg-parchment flex items-center justify-center text-navy">
                <Icon className="h-5 w-5 text-gold" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {label}
                </p>
                {href ? (
                  <a
                    href={href}
                    className="mt-1 block text-sm font-semibold text-navy hover:text-gold transition-colors"
                  >
                    {value}
                  </a>
                ) : (
                  <p className="mt-1 text-sm font-medium text-navy">{value}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-line bg-white p-6 sm:p-8 space-y-4 shadow-sm"
          >
            <h2 className="font-display text-xl font-bold text-navy">Quick Message</h2>
            <p className="text-xs text-slate-500">
              Send your query straight to the teacher on WhatsApp for the fastest response.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Message *
              </label>
              <textarea
                rows={4}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Write your question regarding classes, courses, or portal login..."
                className="w-full rounded-md border border-line bg-paper px-3 py-2 text-sm focus:border-navy focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-emerald-wa px-4 py-3 text-sm font-semibold text-white hover:bg-[#16593e] transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Send Message on WhatsApp</span>
            </button>
          </form>
        </div>
      </section>
    </>
  );
}
