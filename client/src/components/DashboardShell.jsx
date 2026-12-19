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
  activeId,
  onSelect,
  headerTitle,
  headerSubtitle,
  headerActions = null,
  user,
  onLogout,
  children,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeId]);

  const initials = getInitials(user?.name, user?.email);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-deep text-white">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-5 border-b border-white/10">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <img
            src="/images/the-concept-logo.jpg"
            alt="THE CONCEPT Academy logo"
            className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-gold/60 shadow-sm bg-navy-deep"
          />
          <div className="min-w-0 leading-tight">
            <span className="block font-display text-sm font-bold tracking-wide text-white truncate">
              {SITE.name}
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-light truncate">
              {portalLabel}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav Links */}
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        <div>
          <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
            {isAdmin ? 'Core Modules (3)' : 'Navigation'}
          </p>
          <nav className="space-y-1">
            {navItems.map(({ id, label, icon: Icon, badge, description }) => {
              const active = activeId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelect(id);
                    setDrawerOpen(false);
                  }}
                  className={`group w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all ${
                    active
                      ? 'bg-gradient-to-r from-gold/25 to-gold/10 text-white border border-gold/40 shadow-sm'
                      : 'text-slate-300 border border-transparent hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        active
                          ? 'bg-gold text-white'
                          : 'bg-white/5 text-slate-300 group-hover:bg-white/10 group-hover:text-gold-light'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[13px] font-semibold truncate">
                        {label}
                      </span>
                      {description && (
                        <span className="block text-[10px] text-slate-400 truncate">
                          {description}
                        </span>
                      )}
                    </div>
                  </div>
                  {badge !== undefined && badge !== null && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-gold-light text-navy-deep'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Security Status Pill */}
        <div className="mx-1 rounded-xl border border-emerald-400/20 bg-emerald-950/35 p-3.5 text-[11px]">
          <div className="flex items-center gap-2 font-semibold text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Protected Portal</span>
          </div>
          <p className="mt-1 text-slate-300/90 leading-relaxed">
            {isAdmin
              ? 'All course & test PDFs are served cleanly to authorized readers only.'
              : 'Access your unlocked course books and mock test PDFs anytime.'}
          </p>
        </div>
      </div>

      {/* Bottom User Area */}
      <div className="p-3.5 border-t border-white/10 space-y-2.5 bg-black/15">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-gold-light transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Public Website</span>
        </Link>

        <div className="flex items-center gap-2.5 rounded-xl bg-white/5 border border-white/10 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-gold to-[#8a641f] text-xs font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-xs font-semibold text-white truncate">
              {user?.name || (isAdmin ? 'Administrator' : 'Student')}
            </p>
            <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/20 hover:text-red-300 transition-colors"
            aria-label="Logout"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F1EA] text-slate-800 overflow-x-clip">
      {/* Desktop Fixed Sidebar (always pinned full-height, never scrolls away) */}
      <aside className="hidden lg:block lg:fixed lg:inset-y-0 lg:left-0 lg:w-72 lg:h-screen z-30 shadow-xl">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#180204]/65 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area (offset by fixed sidebar width on desktop) */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-72">
        {/* Sticky Minimal Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-line px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden rounded-lg border border-line p-2 text-navy hover:bg-parchment"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 leading-tight">
              <h1 className="font-display text-base sm:text-lg font-bold text-navy truncate">
                {headerTitle}
              </h1>
              {headerSubtitle && (
                <p className="hidden sm:block text-[11px] text-slate-500 truncate">
                  {headerSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerActions}
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-wa" />
              {isAdmin ? 'Admin Session' : 'Verified OTP'}
            </span>
          </div>
        </header>

        {/* Scrollable Workspace Canvas */}
        <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
