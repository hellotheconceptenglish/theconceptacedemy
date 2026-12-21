import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileQuestion,
  Film,
  IndianRupee,
  KeyRound,
  Layers,
  LayoutDashboard,
  Phone,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';

export default function AdminCommandPalette({
  open,
  onClose,
  onNavigate,
  onAction,
  courses = [],
  students = [],
  onlineTests = [],
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const actions = useMemo(
    () => [
      { id: 'act-grant', group: 'Quick Actions', label: 'Grant Student Access (Course / Material)', icon: KeyRound, run: () => onAction('grant') },
      { id: 'act-course', group: 'Quick Actions', label: 'Upload New Course Book PDF', icon: Plus, run: () => onAction('new-course') },
      { id: 'act-material', group: 'Quick Actions', label: 'Upload New Study Material PDF', icon: Plus, run: () => onAction('new-material') },
      { id: 'act-video', group: 'Quick Actions', label: 'Upload Video Lecture (YouTube Unlisted)', icon: Film, run: () => onAction('new-video') },
      { id: 'act-online', group: 'Quick Actions', label: 'Schedule New Online Timed Test', icon: Plus, run: () => onAction('new-online-test') },
      { id: 'act-pdf-test', group: 'Quick Actions', label: 'Publish New PDF Mock Test', icon: Plus, run: () => onAction('new-pdf-test') },
      { id: 'act-ann', group: 'Quick Actions', label: 'Compose New Announcement', icon: Plus, run: () => onAction('new-announcement') },

      { id: 'nav-overview', group: 'Go To', label: 'Overview Command Center', icon: LayoutDashboard, run: () => onNavigate('overview') },
      { id: 'nav-courses', group: 'Go To', label: 'Course Books', icon: BookOpen, run: () => onNavigate('courses') },
      { id: 'nav-materials', group: 'Go To', label: 'Study Materials', icon: Layers, run: () => onNavigate('materials') },
      { id: 'nav-videos', group: 'Go To', label: 'Video Courses', icon: Film, run: () => onNavigate('videos') },
      { id: 'nav-ann', group: 'Go To', label: 'Announcements', icon: Bell, run: () => onNavigate('announcements') },
      { id: 'nav-online', group: 'Go To', label: 'Online Timed Tests', icon: FileQuestion, run: () => onNavigate('online-tests') },
      { id: 'nav-pdf', group: 'Go To', label: 'PDF Mock Tests', icon: ClipboardCheck, run: () => onNavigate('tests') },
      { id: 'nav-students', group: 'Go To', label: 'Students & Revenue', icon: IndianRupee, run: () => onNavigate('students') },
      { id: 'nav-attendance', group: 'Go To', label: 'Attendance Sheet', icon: Calendar, run: () => onNavigate('attendance') },
      { id: 'nav-contact', group: 'Go To', label: 'Contact & Social Links', icon: Phone, run: () => onNavigate('contact') },
      { id: 'nav-settings', group: 'Go To', label: 'Admin Settings', icon: Settings, run: () => onNavigate('settings') },
    ],
    [onAction, onNavigate]
  );

  const dynamicItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matched = [];
    for (const c of courses) {
      if ((c.title || '').toLowerCase().includes(q) || (c.board || '').toLowerCase().includes(q)) {
        matched.push({
          id: `c-${c._id}`,
          group: 'Courses',
          label: c.title,
          sub: `${c.board} • ${c.feeLabel || 'Course'}`,
          icon: BookOpen,
          run: () => onNavigate('courses'),
        });
      }
    }
    for (const s of students) {
      if ((s.name || '').toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q)) {
        matched.push({
          id: `s-${s.email}`,
          group: 'Students',
          label: s.name || s.email,
          sub: s.email,
          icon: IndianRupee,
          run: () => onNavigate('students'),
        });
      }
    }
    for (const t of onlineTests) {
      if ((t.title || '').toLowerCase().includes(q)) {
        matched.push({
          id: `ot-${t._id}`,
          group: 'Online Tests',
          label: t.title,
          sub: `${t.stats?.submittedCount || 0} submitted`,
          icon: FileQuestion,
          run: () => onNavigate('online-tests'),
        });
      }
    }
    return matched.slice(0, 8);
  }, [courses, students, onlineTests, query, onNavigate]);

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q));
  }, [actions, query]);

  const allGroups = useMemo(() => {
    const map = new Map();
    for (const item of [...filteredActions, ...dynamicItems]) {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group).push(item);
    }
    return Array.from(map.entries());
  }, [filteredActions, dynamicItems]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[75] flex items-start justify-center pt-[10vh] p-4">
      <div
        className="fixed inset-0 bg-[#1B0305]/65 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick command palette"
        className="relative z-10 w-full max-w-xl rounded-2xl border border-gold/40 bg-white shadow-2xl overflow-hidden animate-modal-pop"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line bg-paper">
          <Search className="h-4 w-4 text-gold shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a tab, student, course, or action..."
            className="flex-1 bg-transparent text-sm text-navy placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-parchment hover:text-navy"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-3">
          {allGroups.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No matching pages, actions, or records.
            </p>
          ) : (
            allGroups.map(([groupName, items]) => (
              <div key={groupName}>
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  {groupName}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          item.run();
                          onClose();
                        }}
                        className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-parchment transition-colors"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy/6 text-navy">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-navy truncate">
                            {item.label}
                          </span>
                          {item.sub && (
                            <span className="block text-[11px] text-slate-500 truncate">
                              {item.sub}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2 border-t border-line bg-paper/70 flex items-center justify-between text-[10px] text-slate-500">
          <span>Click any item to jump instantly</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
