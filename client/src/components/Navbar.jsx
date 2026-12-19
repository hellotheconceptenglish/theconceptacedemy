import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Menu, X, User, ShieldCheck } from 'lucide-react';
import { SITE } from '../config/site.js';
import { useAuth } from '../context/AuthContext.jsx';

const ACADEMICS_LINKS = [
  { to: '/programmes', label: 'Academic Programmes' },
  { to: '/competitive-edge', label: 'Competitive Edge' },
  { to: '/resources', label: 'Learning Resources' },
];

const ASSESSMENTS_LINKS = [
  { to: '/mock-tests', label: 'Weekly Mock Tests' },
  { to: '/results', label: 'Results & Achievements' },
];

function DropdownGroup({ label, items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();
  const active = items.some((item) => location.pathname === item.to);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1 px-2 xl:px-2.5 py-2 text-sm font-medium whitespace-nowrap rounded-md transition-colors ${
          active ? 'text-navy bg-parchment' : 'text-slate-700 hover:text-navy hover:bg-parchment/70'
        }`}
        aria-expanded={open}
      >
        <span>{label}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-1 w-56 rounded-lg border border-line bg-white py-1.5 shadow-lg z-40">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `block px-4 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-parchment font-semibold text-navy'
                    : 'text-slate-700 hover:bg-parchment/60 hover:text-navy'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const navClass = ({ isActive }) =>
    `px-2 xl:px-2.5 py-2 text-sm font-medium rounded-md whitespace-nowrap transition-colors ${
      isActive ? 'text-navy bg-parchment' : 'text-slate-700 hover:text-navy hover:bg-parchment/70'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur-sm">
      {/* Promotional Admission Top Bar */}
      <div className="bg-navy-deep text-slate-200 text-[10.5px] sm:text-[11px] py-1.5 px-4 sm:px-8 lg:px-12 xl:px-16 border-b border-gold/25">
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex shrink-0 items-center rounded bg-gold px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
              Open
            </span>
            <span className="sm:hidden truncate font-medium text-gold-light">
              Session 2026–27
            </span>
            <span className="hidden sm:inline italic tracking-wide text-gold-light truncate">
              {SITE.sessionLabel} &bull; {SITE.motto}
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-slate-300">{SITE.location}</span>
            <a
              href={`tel:${SITE.phoneDisplay.replace(/\s+/g, '')}`}
              className="font-semibold text-white hover:text-gold-light transition-colors whitespace-nowrap"
            >
              {SITE.phoneDisplay}
            </a>
          </div>
        </div>
      </div>

      {/* Main Nav */}
      <nav aria-label="Main navigation" className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src="/images/the-concept-logo.jpg"
              alt="THE CONCEPT Academy logo"
              className="h-10 w-10 rounded-full object-cover ring-2 ring-gold/65 shadow-sm bg-navy-deep"
            />
            <div className="leading-tight">
              <span className="block font-display text-base font-bold tracking-wide text-navy">
                {SITE.name}
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
                English Academy
              </span>
            </div>
          </Link>

          {/* Desktop Links */}
          <div className="hidden lg:flex items-center gap-0.5 xl:gap-1">
            <NavLink to="/" end className={navClass}>
              Home
            </NavLink>
            <NavLink to="/about" className={navClass}>
              About
            </NavLink>
            <NavLink to="/courses" className={navClass}>
              Courses
            </NavLink>
            <DropdownGroup label="Academics" items={ACADEMICS_LINKS} />
            <DropdownGroup label="Tests & Results" items={ASSESSMENTS_LINKS} />
            <NavLink to="/announcements" className={navClass}>
              Announcements
            </NavLink>
            <NavLink to="/admissions" className={navClass}>
              Admissions
            </NavLink>
            <NavLink to="/contact" className={navClass}>
              Contact
            </NavLink>
          </div>

          {/* Right Action */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {user?.role === 'admin' ? (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-gold-light" />
                <span>Admin Panel</span>
              </Link>
            ) : user ? (
              <Link
                to="/student"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
              >
                <User className="h-4 w-4 text-gold-light" />
                <span>Dashboard</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
              >
                <User className="h-3.5 w-3.5 text-gold-light" />
                <span>Student Login</span>
              </Link>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden rounded-md p-2 text-navy hover:bg-parchment"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-line py-3 space-y-1 animate-fade-in">
            {[
              { to: '/', label: 'Home' },
              { to: '/about', label: 'About Us' },
              { to: '/courses', label: 'Courses & Books' },
              { to: '/programmes', label: 'Academic Programmes' },
              { to: '/competitive-edge', label: 'Competitive Edge' },
              { to: '/mock-tests', label: 'Weekly Mock Tests' },
              { to: '/resources', label: 'Learning Resources' },
              { to: '/results', label: 'Results & Achievements' },
              { to: '/announcements', label: 'Announcements' },
              { to: '/admissions', label: 'Admissions' },
              { to: '/contact', label: 'Contact Us' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `block rounded-md px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-parchment text-navy' : 'text-slate-700 hover:bg-parchment/70'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 mt-2 border-t border-line flex flex-col gap-2">
              <Link
                to={user?.role === 'admin' ? '/admin' : user ? '/student' : '/login'}
                className="w-full text-center rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white"
              >
                {user?.role === 'admin'
                  ? 'Admin Panel'
                  : user
                    ? 'Student Dashboard'
                    : 'Student Login'}
              </Link>
              <Link
                to="/admin/login"
                className="w-full text-center rounded-md border border-line px-4 py-2 text-xs font-medium text-slate-600"
              >
                Admin Login
              </Link>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
