import { useState } from 'react';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from '../components/SocialIcons.jsx';
import { buildWhatsAppUrl } from '../config/site.js';
import { useSiteSettings } from '../context/SiteSettingsContext.jsx';

export default function ContactPage() {
  const { settings } = useSiteSettings();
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
    window.open(buildWhatsAppUrl(msg, settings.whatsappNumber), '_blank', 'noopener,noreferrer');
  }

  const hasSocials = Boolean(settings.facebookUrl || settings.instagramUrl);

  return (
    <>
      <Seo
        title="Contact Us"
        description={`Contact THE CONCEPT — English Language & Literature Academy in ${settings.location}. Phone, email, address, and WhatsApp enquiry.`}
      />
      <PageHero
        breadcrumb="Contact Us"
        eyebrow={settings.location}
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
              value: settings.phoneDisplay,
              href: `tel:${settings.phoneDisplay.replace(/\s+/g, '')}`,
            },
            {
              icon: Mail,
              label: 'Email',
              value: settings.email,
              href: `mailto:${settings.email}`,
            },
            {
              icon: MapPin,
              label: 'Location',
              value: settings.address,
              href: null,
            },
            {
              icon: Clock,
              label: 'Timings',
              value: settings.hours,
              href: null,
            },
          ].map(({ icon: Icon, label, value, href }) => (
            <div key={label} className="rounded-lg border border-line bg-white p-5 flex gap-4">
              <div className="h-10 w-10 shrink-0 rounded-md bg-parchment flex items-center justify-center text-navy">
                <Icon className="h-5 w-5 text-gold" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {label}
                </p>
                {href ? (
                  <a
                    href={href}
                    className="mt-1 block text-sm font-semibold text-navy hover:text-gold transition-colors break-all"
                  >
                    {value}
                  </a>
                ) : (
                  <p className="mt-1 text-sm font-medium text-navy">{value}</p>
                )}
              </div>
            </div>
          ))}

          {hasSocials && (
            <div className="rounded-lg border border-line bg-white p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Connect With Us
              </p>
              <div className="flex flex-wrap gap-3">
                {settings.facebookUrl && (
                  <a
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#1877F2] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                  >
                    <FacebookIcon className="h-4 w-4" />
                    <span>Facebook</span>
                  </a>
                )}
                {settings.instagramUrl && (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                  >
                    <InstagramIcon className="h-4 w-4" />
                    <span>Instagram</span>
                  </a>
                )}
              </div>
            </div>
          )}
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
              <WhatsAppIcon className="h-4 w-4" />
              <span>Send Message on WhatsApp</span>
            </button>
          </form>
        </div>
      </section>
    </>
  );
}
