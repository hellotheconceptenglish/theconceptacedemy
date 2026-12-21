import { useEffect, useState } from 'react';
import { Clock, Globe, Mail, MapPin, Phone, Save } from 'lucide-react';
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from '../SocialIcons.jsx';
import { apiRequest } from '../../api/client.js';
import { useSiteSettings } from '../../context/SiteSettingsContext.jsx';

export default function AdminContactTab({ showToast }) {
  const { settings, setSettings } = useSiteSettings();
  const [form, setForm] = useState({
    phoneDisplay: settings.phoneDisplay || '',
    whatsappNumber: settings.whatsappNumber || '',
    email: settings.email || '',
    location: settings.location || '',
    address: settings.address || '',
    hours: settings.hours || '',
    facebookUrl: settings.facebookUrl || '',
    instagramUrl: settings.instagramUrl || '',
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm({
      phoneDisplay: settings.phoneDisplay || '',
      whatsappNumber: settings.whatsappNumber || '',
      email: settings.email || '',
      location: settings.location || '',
      address: settings.address || '',
      hours: settings.hours || '',
      facebookUrl: settings.facebookUrl || '',
      instagramUrl: settings.instagramUrl || '',
    });
  }, [settings]);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest('/settings', {
        method: 'PUT',
        body: form,
      });
      if (res.settings) setSettings(res.settings);
      showToast(res.message || 'Contact & social settings saved.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const hasFb = Boolean(form.facebookUrl.trim());
  const hasIg = Boolean(form.instagramUrl.trim());
  const waPreviewDigits = (form.whatsappNumber || form.phoneDisplay || '').replace(/\D/g, '');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
      <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-5">
        {/* Card 1: Phone, WhatsApp & Email */}
        <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-line pb-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-gold-light">
              <Phone className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-navy">Phone, WhatsApp &amp; Email</h2>
              <p className="text-[11px] text-slate-500">
                Updates the Footer, Contact Page, Home Page, Admissions, and every WhatsApp button.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Display Phone Number *
              </label>
              <div className="relative">
                <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={form.phoneDisplay}
                  onChange={(e) => setForm({ ...form, phoneDisplay: e.target.value })}
                  placeholder="+91 97339 51297"
                  className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm text-navy transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                WhatsApp Number (digits with country code)
              </label>
              <div className="relative">
                <WhatsAppIcon className="h-4 w-4 text-emerald-wa absolute left-3 top-3" />
                <input
                  type="text"
                  value={form.whatsappNumber}
                  onChange={(e) =>
                    setForm({ ...form, whatsappNumber: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="919733951297"
                  className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm text-navy transition-all"
                />
              </div>
              <p className="mt-1 text-[10.5px] text-slate-400">
                Links to: <code>wa.me/{waPreviewDigits || '91...'}</code> (blank uses phone digits)
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Public Contact Email *
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="hello.theconcept@yahoo.com"
                className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm text-navy transition-all"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Address & Timings */}
        <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-line pb-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-gold-light">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-navy">Location, Address &amp; Timings</h2>
              <p className="text-[11px] text-slate-500">
                Short location shows in the footer; full street address shows on the Contact page.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Short Location (Footer &amp; Hero) *
            </label>
            <input
              type="text"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Medinipur, West Bengal"
              className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-navy transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Full Address (Contact Page) *
            </label>
            <textarea
              rows={2}
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Station Road, Near Midnapore College Gate, Medinipur, West Bengal 721101"
              className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-navy transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Opening Timings *
            </label>
            <div className="relative">
              <Clock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                required
                value={form.hours}
                onChange={(e) => setForm({ ...form, hours: e.target.value })}
                placeholder="Monday – Sunday: 7:00 AM – 8:30 PM (Sunday Mock Tests: 9:00 AM)"
                className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm text-navy transition-all"
              />
            </div>
          </div>
        </div>

        {/* Card 3: Social Links (Facebook & Instagram) */}
        <div className="rounded-2xl border border-line bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-line pb-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy text-gold-light">
              <Globe className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-navy">Social Media Links</h2>
              <p className="text-[11px] text-slate-500">
                Icons automatically appear in the Footer &amp; Contact page only when a link is entered. Leave blank to hide.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Facebook Page URL (optional)
              </label>
              <div className="relative">
                <FacebookIcon className="h-4 w-4 text-[#1877F2] absolute left-3 top-3" />
                <input
                  type="text"
                  value={form.facebookUrl}
                  onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                  placeholder="https://facebook.com/yourpage"
                  className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm text-navy transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Instagram Profile URL (optional)
              </label>
              <div className="relative">
                <InstagramIcon className="h-4 w-4 text-[#E4405F] absolute left-3 top-3" />
                <input
                  type="text"
                  value={form.instagramUrl}
                  onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                  placeholder="https://instagram.com/yourhandle"
                  className="w-full rounded-xl border border-line bg-paper pl-9 pr-3 py-2.5 text-sm text-navy transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy px-6 py-3 text-sm font-semibold text-white hover:bg-navy-soft shadow-sm transition-colors disabled:opacity-60"
        >
          <Save className="h-4 w-4 text-gold-light" />
          <span>{busy ? 'Saving Changes...' : 'Save Contact & Social Settings'}</span>
        </button>
      </form>

      {/* Live Footer Preview Card */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl bg-navy-deep text-slate-200 p-6 border-2 border-gold/40 shadow-lg space-y-4 lg:sticky lg:top-20">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold-light">
            Live Footer Preview
          </p>
          <ul className="space-y-2.5 text-xs">
            <li className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-gold-light shrink-0 mt-0.5" />
              <span>{form.location || 'Location'}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-gold-light shrink-0" />
              <span>{form.phoneDisplay || 'Phone'}</span>
            </li>
            <li className="flex items-center gap-2 min-w-0">
              <Mail className="h-4 w-4 text-gold-light shrink-0" />
              <span className="break-all">{form.email || 'Email'}</span>
            </li>
            <li className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-gold-light shrink-0 mt-0.5" />
              <span>{form.hours || 'Timings'}</span>
            </li>
          </ul>

          <div className="pt-3 border-t border-white/10">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-2">
              Social Icons Shown
            </p>
            {hasFb || hasIg ? (
              <div className="flex items-center gap-2.5">
                {hasFb && (
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#1877F2] text-white shadow">
                    <FacebookIcon className="h-4 w-4" />
                  </span>
                )}
                {hasIg && (
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow">
                    <InstagramIcon className="h-4 w-4" />
                  </span>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 italic">
                Hidden until Facebook or Instagram URL is added.
              </p>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
