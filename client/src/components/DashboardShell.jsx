import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SITE } from '../config/site.js';

function getInitials(name, email) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export default function DashboardShell({
  portalLabel = 'Student Workspace',
  isAdmin = false,
  navItems = [],
  navGroups = null,
  activeId,
  onSelect,
  headerTitle,
  headerSubtitle,
  headerActions = null,
  sidebarExtra = null,
  user,
  onLogout,
  children,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeId]);

  const initials = getInitials(user?.name, user?.email);

  const groupsToRender =
    navGroups && navGroups.length > 0
      ? navGroups
      : [{ label: isAdmin ? 'Core Modules' : 'Navigation', items: navItems }];

  const sidebarContent = (
    <div
      className="flex h-full flex-col text-white"
      style={{
        background:
          'radial-gradient(circle at 12% 4%, rgba(223, 185, 105, 0.14) 0%, transparent 38%), linear-gradient(180deg, #2B0407 0%, #1C0204 100%)',
      }}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-white/10 shrink-0">
        <Link to="/" className="flex items-center gap-2.5 min-w-0 group">
          <img
            src="/images/the-concept-logo.jpg"
            alt="THE CONCEPT Academy logo"
            className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-gold/65 shadow-md bg-navy-deep transition-transform group-hover:scale-105"
          />
          <div className="min-w-0 leading-tight">
            <span className="block font-display text-[13px] font-bold tracking-wide text-white truncate">
              {SITE.name}
            </span>
            <span className="block text-[9.5px] font-semibold uppercase tracking-[0.15em] text-gold-light/90 truncate mt-0.5">
              {portalLabel}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Grouped Navigation (slim dark custom scrollbar) */}
      <div className="flex-1 overflow-y-auto concept-scroll-dark px-2.5 py-3 space-y-3.5">
        {groupsToRender.map((group) => (
          <div key={group.label}>
            <p className="px-2.5 mb-1 text-[9.5px] font-bold uppercase tracking-[0.18em] text-gold-light/45">
              {group.label}
            </p>
            <nav className="space-y-0.5">
              {group.items.map(
                ({ id, label, icon: Icon, badge, badgeTone, description }) => {
                  const active = activeId === id;
                  const badgeClass =
                    badgeTone === 'alert'
                      ? 'bg-rose-500 text-white'
                      : badgeTone === 'live'
                        ? 'bg-emerald-500 text-white'
                        : active
                          ? 'bg-gold-light text-navy-deep'
                          : 'bg-white/10 text-slate-200/80';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onSelect(id);
                        setDrawerOpen(false);
                      }}
                      className={`group relative w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition-all ${
                        active
                          ? 'bg-gradient-to-r from-gold/22 via-gold/10 to-transparent text-white ring-1 ring-gold/35 shadow-sm'
                          : 'text-slate-300/90 hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-gold-bright"
                        />
                      )}
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            active
                              ? 'bg-gold text-white shadow-xs'
                              : 'bg-white/6 text-slate-300 group-hover:bg-white/12 group-hover:text-gold-light'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-[12.5px] font-semibold truncate">
                            {label}
                          </span>
                          {description && (
                            <span className="block text-[9.5px] text-slate-400/90 truncate">
                              {description}
                            </span>
                          )}
                        </div>
                      </div>
                      {badge !== undefined && badge !== null && badge !== 0 && (
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none ${badgeClass}`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                }
              )}
            </nav>
          </div>
        ))}
      </div>

      {/* Bottom User & Revenue Area (always cleanly visible, never cut off) */}
      <div className="shrink-0 p-2.5 border-t border-white/10 space-y-2 bg-black/25">
        {sidebarExtra ? (
          <div>{sidebarExtra}</div>
        ) : (
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/35 p-2.5 text-[10.5px]">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Protected Portal</span>
            </div>
            <p className="mt-0.5 text-slate-300/85 leading-snug">
              {isAdmin
                ? 'Authorized readers only.'
                : 'Access unlocked books & mock tests anytime.'}
            </p>
          </div>
        )}

        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-300/90 hover:bg-white/6 hover:text-gold-light transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Public Website</span>
        </Link>

        <div className="flex items-center gap-2 rounded-xl bg-white/6 border border-white/10 p-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-gold-bright to-[#8a641f] text-[11px] font-bold text-navy-deep shadow-xs">
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[11.5px] font-semibold text-white truncate">
              {user?.name || (isAdmin ? 'Administrator' : 'Student')}
            </p>
            <p className="text-[9.5px] text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300 transition-colors"
            aria-label="Logout"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F2EA] text-slate-800 overflow-x-clip">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:fixed lg:inset-y-0 lg:left-0 lg:w-68 lg:h-screen z-30 shadow-2xl border-r border-gold/15">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#180204]/70 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-68">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-paper/92 backdrop-blur-md border-b border-line px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden rounded-lg border border-line bg-white p-2 text-navy hover:bg-parchment"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 leading-tight">
              <h1 className="font-display text-base sm:text-lg font-bold text-navy truncate">
                {headerTitle}
              </h1>
              {headerSubtitle && (
                <p className="hidden sm:block text-[11px] text-slate-500 truncate mt-0.5">
                  {headerSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            {!isAdmin && (
              <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-wa" />
                Verified Account
              </span>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
