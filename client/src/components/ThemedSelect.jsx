import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, Sparkles } from 'lucide-react';

/**
 * Custom velvet-crimson & champagne-gold themed dropdown replacing native OS <select>.
 * Supports dark (inside crimson Grant Access panel) and light (inside white forms) variants,
 * optional search, option groups/badges, and keyboard Esc / click-outside dismissal.
 */
export default function ThemedSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select an option...',
  variant = 'light',
  searchable = false,
  searchPlaceholder = 'Search...',
  disabled = false,
  emptyText = 'No options available',
  icon: LeadIcon = null,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef(null);
  const searchInputRef = useRef(null);

  const selected = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hay = `${opt.label || ''} ${opt.sub || ''} ${opt.badge || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    if (searchable) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, searchable]);

  const isDark = variant === 'dark';

  const triggerClass = isDark
    ? `w-full flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all ${
        open
          ? 'border-gold-light bg-[#2D0407] ring-2 ring-gold-light/25 shadow-lg'
          : 'border-gold/45 bg-gradient-to-r from-[#260305] to-[#3B0609] hover:border-gold-light/75'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`
    : `w-full flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all ${
        open
          ? 'border-navy bg-white ring-2 ring-gold/30 shadow-sm'
          : 'border-line bg-paper hover:border-gold/70 hover:bg-white'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`;

  const menuClass = isDark
    ? 'absolute left-0 right-0 top-full mt-2 z-50 overflow-hidden rounded-xl border border-gold/55 bg-gradient-to-b from-[#2B0407] to-[#1D0204] shadow-2xl shadow-black/50 animate-fade-in'
    : 'absolute left-0 right-0 top-full mt-2 z-50 overflow-hidden rounded-xl border border-gold/45 bg-white shadow-xl shadow-navy/10 animate-fade-in';

  return (
    <div ref={rootRef} className={`relative ${open ? 'z-[60]' : ''}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={triggerClass}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {LeadIcon && (
            <LeadIcon
              className={`h-4 w-4 shrink-0 ${isDark ? 'text-gold-light' : 'text-gold'}`}
            />
          )}
          {selected ? (
            <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
              <div className="min-w-0 truncate">
                <span className={`font-medium ${isDark ? 'text-white' : 'text-navy'}`}>
                  {selected.label}
                </span>
                {selected.sub && (
                  <span
                    className={`ml-2 text-[11px] ${
                      isDark ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {selected.sub}
                  </span>
                )}
              </div>
              {selected.badge && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isDark
                      ? 'bg-gold/25 border border-gold-light/40 text-gold-light'
                      : 'bg-parchment border border-gold/30 text-navy'
                  }`}
                >
                  {selected.badge}
                </span>
              )}
            </div>
          ) : (
            <span className={isDark ? 'text-slate-400' : 'text-slate-400'}>{placeholder}</span>
          )}
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          } ${isDark ? 'text-gold-light' : 'text-navy/70'}`}
        />
      </button>

      {open && (
        <div className={menuClass} role="listbox">
          {/* Thin champagne-gold accent top line */}
          <div className="h-0.5 w-full bg-gradient-to-r from-gold/40 via-gold-light to-gold/40" />

          {searchable && (
            <div
              className={`p-2 border-b ${
                isDark ? 'border-gold/20 bg-black/20' : 'border-line bg-parchment/50'
              }`}
            >
              <div className="relative">
                <Search
                  className={`h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${
                    isDark ? 'text-gold-light/70' : 'text-slate-400'
                  }`}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className={`w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs focus:outline-none ${
                    isDark
                      ? 'border-gold/30 bg-white/10 text-white placeholder:text-slate-400 focus:border-gold-light'
                      : 'border-line bg-white text-navy placeholder:text-slate-400 focus:border-navy'
                  }`}
                />
              </div>
            </div>
          )}

          <div className="max-h-64 overflow-y-auto py-1.5">
            {filtered.length === 0 ? (
              <div
                className={`px-4 py-5 text-center text-xs ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {emptyText}
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                      isDark
                        ? isSelected
                          ? 'bg-gradient-to-r from-gold/30 to-gold/10 text-white'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                        : isSelected
                          ? 'bg-parchment text-navy'
                          : 'text-slate-700 hover:bg-parchment/60 hover:text-navy'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isSelected && (
                          <Sparkles
                            className={`h-3 w-3 shrink-0 ${
                              isDark ? 'text-gold-light' : 'text-gold'
                            }`}
                          />
                        )}
                        <span
                          className={`block truncate text-xs sm:text-sm ${
                            isSelected ? 'font-bold' : 'font-medium'
                          }`}
                        >
                          {opt.label}
                        </span>
                      </div>
                      {opt.sub && (
                        <span
                          className={`block truncate text-[11px] mt-0.5 ${
                            isDark ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {opt.sub}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {opt.badge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            opt.badgeTone === 'free'
                              ? isDark
                                ? 'bg-emerald-900/70 border border-emerald-400/40 text-emerald-200'
                                : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                              : opt.badgeTone === 'material'
                                ? isDark
                                  ? 'bg-amber-900/60 border border-gold-light/40 text-gold-light'
                                  : 'bg-amber-50 border border-amber-200 text-gold'
                                : isDark
                                  ? 'bg-gold/25 border border-gold-light/35 text-gold-light'
                                  : 'bg-parchment border border-gold/30 text-navy'
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && (
                        <Check
                          className={`h-4 w-4 ${isDark ? 'text-gold-light' : 'text-navy'}`}
                        />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
