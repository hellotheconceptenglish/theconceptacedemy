import { Helmet } from 'react-helmet-async';
import { SITE } from '../config/site.js';

export default function Seo({ title, description }) {
  const fullTitle = title
    ? `${title} | ${SITE.name}`
    : `${SITE.name} — ${SITE.subtitle}, Medinipur`;
  const desc =
    description ||
    `${SITE.name} is an English Language & Literature Academy in Medinipur, West Bengal offering ICSE, ISC, CBSE, West Bengal Board programmes and Competitive Edge coaching. ${SITE.motto}`;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
    </Helmet>
  );
}
