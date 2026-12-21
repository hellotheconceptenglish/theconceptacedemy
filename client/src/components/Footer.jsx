import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';
import { FacebookIcon, InstagramIcon } from './SocialIcons.jsx';
import { SITE } from '../config/site.js';
import { useSiteSettings } from '../context/SiteSettingsContext.jsx';

export default function Footer() {
  const { settings } = useSiteSettings();
  const hasSocials = Boolean(settings.facebookUrl || settings.instagramUrl);

  return (
    <footer className="bg-navy-deep text-slate-300 border-t-4 border-gold">
      <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 pt-10 pb-24 sm:py-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4 lg:gap-8">
          {/* Identity */}
          <div className="col-span-2 lg:col-span-1 space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/images/the-concept-logo.jpg"
                alt="THE CONCEPT Academy logo"
                className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-gold/60 shadow-md bg-navy-deep"
              />
              <div>
                <p className="font-display text-base font-bold text-white tracking-wide">
                  {SITE.name}
                </p>
                <p className="text-[11px] text-gold-light">{SITE.subtitle}</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Dedicated to conceptual clarity, systematic instruction, and disciplined practice in
              English Language &amp; Literature in {settings.location}.
            </p>
            <p className="font-display italic text-xs text-gold-light">{SITE.motto}</p>

            {/* Social Media Icons (only shown if URLs are configured in Admin Panel) */}
            {hasSocials && (
              <div className="flex items-center gap-2.5 pt-2">
                {settings.facebookUrl && (
                  <a
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow THE CONCEPT on Facebook"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 border border-white/15 text-white hover:bg-[#1877F2] hover:border-[#1877F2] transition-all hover:-translate-y-0.5 shadow-sm"
                  >
                    <FacebookIcon className="h-4 w-4" />
                  </a>
                )}
                {settings.instagramUrl && (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Follow THE CONCEPT on Instagram"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 border border-white/15 text-white hover:bg-gradient-to-tr hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] hover:border-transparent transition-all hover:-translate-y-0.5 shadow-sm"
                  >
                    <InstagramIcon className="h-4 w-4" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Public Pages */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Academy
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link to="/" className="hover:text-gold-light transition-colors">Home</Link></li>
              <li><Link to="/about" className="hover:text-gold-light transition-colors">About Us</Link></li>
              <li><Link to="/programmes" className="hover:text-gold-light transition-colors">Academics &amp; Competitive</Link></li>
              <li><Link to="/courses" className="hover:text-gold-light transition-colors">Courses &amp; Study Materials</Link></li>
              <li><Link to="/admissions" className="hover:text-gold-light transition-colors">Admissions</Link></li>
            </ul>
          </div>

          {/* Resources & Portals */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Academics &amp; Portals
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link to="/mock-tests" className="hover:text-gold-light transition-colors">Tests &amp; Results</Link></li>
              <li><Link to="/announcements" className="hover:text-gold-light transition-colors">Announcements</Link></li>
              <li className="pt-1 border-t border-gold/20">
                <Link to="/login" className="text-gold-light hover:underline">Student Login</Link>
                <span className="mx-2 text-slate-600">|</span>
                <Link to="/admin/login" className="text-slate-400 hover:text-gold-light">Admin Login</Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="col-span-2 lg:col-span-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
              Contact Centre
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-gold-light shrink-0 mt-0.5" />
                <span>{settings.location}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-gold-light shrink-0" />
                <a href={`tel:${settings.phoneDisplay.replace(/\s+/g, '')}`} className="hover:text-white">
                  {settings.phoneDisplay}
                </a>
              </li>
              <li className="flex items-center gap-2 min-w-0">
                <Mail className="h-4 w-4 text-gold-light shrink-0" />
                <a href={`mailto:${settings.email}`} className="hover:text-white break-all">
                  {settings.email}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <Clock className="h-4 w-4 text-gold-light shrink-0 mt-0.5" />
                <span>{settings.hours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 sm:mt-10 pt-5 sm:pt-6 border-t border-gold/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-400">
          <p>&copy; {new Date().getFullYear()} {SITE.name} — {SITE.subtitle}. All rights reserved.</p>
          <p>Manual offline admissions &amp; course activation via WhatsApp — no online payments collected.</p>
        </div>
      </div>
    </footer>
  );
}
