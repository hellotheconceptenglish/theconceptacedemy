import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, User, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/courses', label: 'Courses' },
  { to: '/programmes', label: 'Academics' },
  { to: '/mock-tests', label: 'Tests & Results' },
  { to: '/announcements', label: 'Announcements' },
  { to: '/admissions', label: 'Admissions' },
  { to: '/contact', label: 'Contact' },
];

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
      {/* Main Nav */}
      <nav aria-label="Main navigation" className="w-full px-4 sm:px-8 lg:px-10 xl:px-16">
        <div className="flex h-[70px] items-center justify-between gap-3 xl:gap-4">
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 shrink-0 group">
            <img
              src="/images/the-concept-logo.jpg"
              alt="The Concept — English Language & Literature Academy logo"
              className="h-11 w-11 sm:h-12 sm:w-12 rounded-full object-cover ring-2 ring-gold/70 shadow-sm bg-navy-deep shrink-0 transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <div className="flex flex-col leading-none">
              <span className="font-logo text-[28px] sm:text-[32px] leading-[0.88] text-navy tracking-[0.01em] whitespace-nowrap">
                The Concept
              </span>
              <span className="mt-1 font-display text-[9px] sm:text-[10px] font-normal tracking-[0.01em] xl:tracking-[0.02em] text-navy/80 whitespace-nowrap">
                English Language &amp; Literature Academy
              </span>
            </div>
          </Link>

          {/* Desktop Links */}
          <div className="hidden lg:flex items-center gap-0.5 xl:gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </div>

          {/* Right Action */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {user?.role === 'admin' ? (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4 text-gold-light" />
                <span>Admin Panel</span>
              </Link>
            ) : user ? (
              <Link
                to="/student"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors whitespace-nowrap"
              >
                <User className="h-4 w-4 text-gold-light" />
                <span>Dashboard</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors whitespace-nowrap"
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
              { to: '/courses', label: 'Courses & Study Materials' },
              { to: '/programmes', label: 'Academics & Competitive' },
              { to: '/mock-tests', label: 'Tests & Results' },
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
