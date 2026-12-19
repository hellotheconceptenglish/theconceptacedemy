import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../config/site.js';

export default function FloatingWhatsApp() {
  const href = buildWhatsAppUrl(
    "Hello Sir/Ma'am, I saw THE CONCEPT website and would like to enquire about batch admissions / course access."
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp for admissions and course enquiries"
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 group flex h-12 w-12 sm:h-auto sm:w-auto items-center justify-center sm:gap-2.5 rounded-full bg-emerald-wa sm:px-4 sm:py-3 text-white shadow-xl shadow-emerald-950/35 border border-white/25 transition-all hover:bg-[#146340] hover:scale-[1.03]"
    >
      <span className="hidden sm:flex relative h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-200 opacity-75 animate-ping" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" />
      </span>
      <MessageCircle className="h-5 w-5 shrink-0" />
      <span className="hidden sm:inline text-xs font-semibold tracking-wide">
        Enquire Now
      </span>
    </a>
  );
}
