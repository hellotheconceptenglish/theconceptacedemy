import { useEffect, useState } from 'react';
import { Bell, Pin } from 'lucide-react';
import Seo from '../components/Seo.jsx';
import PageHero from '../components/PageHero.jsx';
import { ListSkeleton } from '../components/Skeletons.jsx';
import { apiRequest, formatDate } from '../api/client.js';

const CATEGORIES = ['All', 'Notice', 'Admission', 'Exam Update', 'Schedule', 'Result', 'Holiday'];

export default function AnnouncementsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');

  useEffect(() => {
    setLoading(true);
    const qs = category === 'All' ? '' : `?category=${encodeURIComponent(category)}`;
    apiRequest(`/announcements${qs}`)
      .then((d) => setItems(d.announcements || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [category]);

  return (
    <>
      <Seo
        title="Announcements"
        description="Official notices, examination updates, batch schedules, and academy announcements from THE CONCEPT — Medinipur."
      />
      <PageHero
        breadcrumb="Announcements"
        eyebrow="Notice Board"
        title="Notices, Exam Updates & Schedules"
        description="Stay informed with live announcements published directly by the academy administration."
        image="/images/hero-academy.jpg"
      />

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-10 sm:py-12 space-y-6">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                category === cat
                  ? 'bg-navy text-white border-navy'
                  : 'bg-white text-slate-700 border-line hover:border-navy/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <ListSkeleton rows={4} />
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-line bg-white p-10 text-center text-sm text-slate-600">
            No announcements found under &ldquo;{category}&rdquo;.
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((a) => (
              <article
                key={a._id}
                className={`rounded-lg border p-6 bg-white transition-shadow hover:shadow-sm ${
                  a.pinned ? 'border-gold/70' : 'border-line'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-parchment px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                      <Bell className="h-3 w-3 text-gold" />
                      {a.category}
                    </span>
                    {a.pinned && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500">
                    {a.dateLabel ? `${a.dateLabel} • ` : ''}
                    {formatDate(a.createdAt)}
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold text-navy">{a.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                  {a.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
