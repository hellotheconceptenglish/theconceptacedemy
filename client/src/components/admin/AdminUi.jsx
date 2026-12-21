import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export function Toast({ message, type = 'success', onClose }) {
  if (!message) return null;
  const styles =
    type === 'error'
      ? 'border-red-300 bg-red-50 text-red-900'
      : type === 'info'
        ? 'border-gold/40 bg-parchment text-navy'
        : 'border-emerald-200 bg-white text-emerald-950';
  const Icon = type === 'error' ? AlertTriangle : type === 'info' ? Info : CheckCircle2;
  const iconTone =
    type === 'error' ? 'text-red-600' : type === 'info' ? 'text-gold' : 'text-emerald-wa';

  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-[80] max-w-sm flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl animate-modal-pop ${styles}`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${iconTone}`} />
      <span className="flex-1 leading-snug">{message}</span>
      <button
        type="button"
        onClick={onClose}
        className="rounded-md p-0.5 text-slate-400 hover:text-slate-700"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  icon: Icon,
  size = 'lg',
  footer = null,
  variant = 'light',
  children,
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const widthClass =
    size === 'sm'
      ? 'max-w-md'
      : size === 'xl'
        ? 'max-w-3xl'
        : 'max-w-xl';

  const isDark = variant === 'dark';

  const node = (
    <div className="fixed inset-0 z-[100] flex justify-end">
      <div
        className="fixed inset-0 bg-[#1B0305]/60 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full ${widthClass} h-screen flex flex-col shadow-2xl animate-drawer-in ${
          isDark
            ? 'bg-navy-mesh text-white border-l border-gold/40'
            : 'bg-[#FAF6EE] text-slate-800 border-l border-line'
        }`}
      >
        <div
          className={`shrink-0 px-6 py-4 flex items-center justify-between gap-3 border-b ${
            isDark ? 'border-white/12 bg-black/20' : 'border-line bg-white shadow-[0_1px_0_rgba(80,9,14,0.03)]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {Icon && (
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs ${
                  isDark ? 'bg-gold text-navy-deep' : 'bg-navy text-gold-light'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <h2
                className={`font-display text-lg font-bold truncate ${
                  isDark ? 'text-white' : 'text-navy'
                }`}
              >
                {title}
              </h2>
              {subtitle && (
                <p
                  className={`text-xs truncate mt-0.5 ${
                    isDark ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg p-2 transition-colors ${
              isDark
                ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                : 'text-slate-400 hover:bg-parchment hover:text-navy'
            }`}
            aria-label="Close panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className={`flex-1 overflow-y-auto px-6 py-5 ${
            isDark ? 'concept-scroll-dark' : 'concept-scroll-light'
          }`}
        >
          {children}
        </div>

        {footer && (
          <div
            className={`shrink-0 px-6 py-4 border-t ${
              isDark ? 'border-white/12 bg-black/25' : 'border-line bg-white'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
}

export function ConfirmDialog({
  open,
  title = 'Confirm Action',
  description = '',
  confirmLabel = 'Confirm',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onCancel?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const dialogNode = (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#1B0305]/65 backdrop-blur-[2px]"
        onClick={() => !busy && onCancel?.()}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl animate-modal-pop space-y-4"
      >
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              tone === 'danger' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-gold'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-navy">{title}</h3>
            {description && (
              <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-parchment disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 ${
              tone === 'danger'
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-navy hover:bg-navy-soft'
            }`}
          >
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialogNode, document.body) : dialogNode;
}

export function Toggle({ checked, onChange, label, sub }) {
  return (
    <div
      onClick={() => onChange(!checked)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onChange(!checked);
        }
      }}
      className="flex items-start justify-between gap-3 cursor-pointer rounded-xl border border-line bg-white p-3.5 hover:border-gold/50 transition-colors"
    >
      <div className="min-w-0">
        <span className="block text-xs font-semibold text-navy">{label}</span>
        {sub && <span className="block text-[11px] text-slate-500 mt-0.5">{sub}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={(e) => {
          e.stopPropagation();
          onChange(!checked);
        }}
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${
          checked ? 'bg-gold' : 'bg-slate-300'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'default', onClick }) {
  const isHero = tone === 'hero';
  const iconTone =
    tone === 'emerald'
      ? 'bg-emerald-50 text-emerald-wa'
      : tone === 'gold'
        ? 'bg-amber-50 text-gold'
        : tone === 'alert'
          ? 'bg-rose-50 text-burgundy'
          : 'bg-navy/8 text-navy';

  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-left w-full rounded-2xl p-5 flex items-start justify-between gap-3 transition-all ${
        isHero
          ? 'bg-navy-mesh text-white border border-gold/40 shadow-md'
          : 'bg-white border border-line hover:border-gold/50 shadow-xs'
      } ${onClick ? 'cursor-pointer card-lift' : ''}`}
    >
      <div className="min-w-0">
        <p
          className={`text-[10px] font-bold uppercase tracking-[0.15em] ${
            isHero ? 'text-gold-light' : 'text-slate-500'
          }`}
        >
          {label}
        </p>
        <p
          className={`mt-1.5 font-display text-2xl sm:text-3xl font-bold tabular-nums leading-none ${
            isHero ? 'text-white' : 'text-navy'
          }`}
        >
          {value}
        </p>
        {sub && (
          <p
            className={`mt-2 text-[11px] truncate ${
              isHero ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {sub}
          </p>
        )}
      </div>
      {Icon && (
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            isHero ? 'bg-white/12 text-gold-light border border-gold/30' : iconTone
          }`}
        >
          <Icon className="h-5 w-5" />
        </span>
      )}
    </Tag>
  );
}

export function StatusBadge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-parchment text-navy border-line',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    gold: 'bg-amber-50 text-amber-900 border-amber-200',
    danger: 'bg-rose-50 text-burgundy border-rose-200',
    muted: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${
        tones[tone] || tones.neutral
      }`}
    >
      {children}
    </span>
  );
}

export function SubTabBar({ tabs, active, onChange }) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-white p-1 shadow-xs">
      {tabs.map((t) => {
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              isActive
                ? 'bg-navy text-white shadow-xs'
                : 'text-slate-600 hover:bg-parchment hover:text-navy'
            }`}
          >
            <span>{t.label}</span>
            {t.count !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  isActive ? 'bg-gold/35 text-gold-light' : 'bg-parchment text-navy'
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
      {Icon && (
        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-parchment text-gold">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <h3 className="font-display text-base font-bold text-navy">{title}</h3>
      {description && (
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
