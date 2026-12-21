import { WhatsAppIcon } from './SocialIcons.jsx';
import { buildCourseWhatsAppUrl, buildWhatsAppUrl } from '../config/site.js';
import { useSiteSettings } from '../context/SiteSettingsContext.jsx';

export default function WhatsAppButton({
  label = 'Buy Now on WhatsApp',
  course = null,
  student = null,
  message = null,
  className = '',
  size = 'md',
}) {
  const { settings } = useSiteSettings();
  const href = course
    ? buildCourseWhatsAppUrl({ ...course, student })
    : buildWhatsAppUrl(
        message ||
          "Hello Sir/Ma'am, I would like to enquire about classes at THE CONCEPT — Medinipur.",
        settings.whatsappNumber
      );

  const padding =
    size === 'sm' ? 'px-3.5 py-2 text-xs' : size === 'lg' ? 'px-6 py-3 text-sm' : 'px-4 py-2.5 text-sm';

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-md bg-emerald-wa font-medium text-white transition-colors hover:bg-[#16593e] ${padding} ${className}`}
    >
      <WhatsAppIcon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </a>
  );
}
