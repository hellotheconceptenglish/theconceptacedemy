import { WhatsAppIcon } from './SocialIcons.jsx';
import { buildWhatsAppUrl } from '../config/site.js';
import { useSiteSettings } from '../context/SiteSettingsContext.jsx';

export default function FloatingWhatsApp() {
  const { settings } = useSiteSettings();
  const href = buildWhatsAppUrl(
    "Hello Sir/Ma'am, I saw THE CONCEPT website and would like to enquire about batch admissions / course access.",
    settings.whatsappNumber
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp for admissions and course enquiries"
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 group flex h-13 w-13 sm:h-auto sm:w-auto items-center justify-center sm:gap-2.5 rounded-full bg-[#25D366] sm:px-4 sm:py-3 text-white shadow-xl shadow-emerald-950/35 border border-white/25 transition-all hover:bg-[#1DAA52] hover:scale-[1.04]"
    >
      <span className="hidden sm:flex relative h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full rounded-full bg-white/80 opacity-75 animate-ping" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
      </span>
      <WhatsAppIcon className="h-6 w-6 sm:h-5 sm:w-5 shrink-0" />
      <span className="hidden sm:inline text-xs font-bold tracking-wide">
        Enquire Now
      </span>
    </a>
  );
}
