import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Lock,
  Minus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import WhatsAppButton from './WhatsAppButton.jsx';

/**
 * Hardened view-only document reader:
 * - Zero raw PDF bytes ever enter the browser (server renders strictly 1 page at a time as watermarked WebP via POST).
 * - Painted straight onto <canvas> from an ephemeral ImageBitmap (no <img>, <iframe>, <embed>, blob: URL, or download button).
 * - Dynamic forensic watermark baked into pixels on the server + translucent SVG overlay on the client.
 * - Blocks right-click, drag, selection, copy, Save (Ctrl+S), Print (Ctrl+P + @media print), PrintScreen, and common Snip/DevTools keys.
 * - Automatically blacks out (Privacy Curtain) when the browser tab or window loses focus (e.g., Snipping Tool / OS screenshot utilities).
 */
export default function PdfReaderModal({
  isOpen,
  onClose,
  title,
  metaUrl,
  pageUrlBase,
  course = null,
  student = null,
}) {
  const canvasRef = useRef(null);
  const [meta, setMeta] = useState(null);
  const [pageNum, setPageNum] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [error, setError] = useState('');

  // Privacy curtain & deterrent alert states
  const [windowHidden, setWindowHidden] = useState(false);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [securityNotice, setSecurityNotice] = useState('');
  const noticeTimerRef = useRef(null);
  const flashTimerRef = useRef(null);

  const flashWarning = useCallback((msg, blackout = false) => {
    setSecurityNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setSecurityNotice(''), 3200);

    if (blackout) {
      setCaptureFlash(true);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setCaptureFlash(false), 2600);
    }
  }, []);

  // Lock body scroll, apply @media print block class, and attach anti-capture guards
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('concept-protected-view');

    const triggerClipboardClear = () => {
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText('').catch(() => {});
        }
      } catch {
        // ignore permission errors
      }
    };

    const handleKeyDown = (e) => {
      const key = (e.key || '').toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (key === 'escape') {
        onClose();
        return;
      }

      // PrintScreen / OS snipping shortcuts
      if (
        e.key === 'PrintScreen' ||
        key === 'printscreen' ||
        (e.metaKey && e.shiftKey && ['s', '3', '4', '5'].includes(key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        triggerClipboardClear();
        flashWarning('Screenshots are restricted on protected course material.', true);
        return;
      }

      // Save, Print, Copy, Cut, Select All, View Source, Screenshot shortcuts, DevTools deterrents
      if (
        e.key === 'F12' ||
        (ctrlOrMeta && ['s', 'p', 'u', 'c', 'x', 'a'].includes(key)) ||
        (ctrlOrMeta && e.shiftKey && ['s', 'i', 'j', 'c'].includes(key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (key === 'p') {
          flashWarning('Printing & Save-as-PDF are disabled for this material.', true);
        } else if (key === 's') {
          flashWarning('Downloading & saving this course PDF are strictly disabled.', true);
        } else {
          flashWarning('This action is restricted in the protected viewer.', false);
        }
      }
    };

    const handleKeyUp = (e) => {
      if (e.key === 'PrintScreen' || (e.key || '').toLowerCase() === 'printscreen') {
        triggerClipboardClear();
        flashWarning('Screenshots are restricted on protected course material.', true);
      }
    };

    const handleVisibility = () => {
      setWindowHidden(document.hidden);
    };

    const handleBlur = () => {
      setWindowHidden(true);
    };

    const handleFocus = () => {
      setWindowHidden(false);
    };

    const handleClipboardEvent = (e) => {
      e.preventDefault();
      flashWarning('Copying content is disabled.', false);
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('copy', handleClipboardEvent, true);
    document.addEventListener('cut', handleClipboardEvent, true);
    document.addEventListener('contextmenu', handleContextMenu, true);

    return () => {
      document.body.style.overflow = '';
      document.body.classList.remove('concept-protected-view');
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('copy', handleClipboardEvent, true);
      document.removeEventListener('cut', handleClipboardEvent, true);
      document.removeEventListener('contextmenu', handleContextMenu, true);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      setWindowHidden(false);
      setCaptureFlash(false);
      setSecurityNotice('');
    };
  }, [isOpen, onClose, flashWarning]);

  // 1. Fetch viewer metadata (no PDF file ever sent)
  useEffect(() => {
    if (!isOpen || !metaUrl) return;
    let cancelled = false;

    async function fetchMeta() {
      setLoadingMeta(true);
      setError('');
      setMeta(null);
      setPageNum(1);
      setZoom(100);
      try {
        const res = await fetch(metaUrl, {
          credentials: 'include',
          cache: 'no-store',
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || 'Could not open this document.');
        }
        if (!cancelled) {
          setMeta(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load document viewer.');
        }
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    }

    fetchMeta();
    return () => {
      cancelled = true;
    };
  }, [isOpen, metaUrl]);

  // 2. Fetch single watermarked WebP page via POST & paint directly onto <canvas>
  useEffect(() => {
    if (!isOpen || !meta || !pageUrlBase) return;
    let cancelled = false;
    const controller = new AbortController();

    async function loadPage() {
      setLoadingPage(true);
      setError('');
      try {
        const res = await fetch(`${pageUrlBase}/${pageNum}`, {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'X-Concept-Viewer': '1',
          },
          body: JSON.stringify({ scale: 1.65 }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.error || 'Unable to render this page.');
        }

        const blob = await res.blob();
        if (cancelled) return;

        const bitmap = await createImageBitmap(blob);
        if (cancelled) {
          bitmap.close();
          return;
        }

        const canvas = canvasRef.current;
        if (canvas) {
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(bitmap, 0, 0);
        }
        bitmap.close();
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (!cancelled) setError(err.message || 'Failed to display page.');
      } finally {
        if (!cancelled) setLoadingPage(false);
      }
    }

    loadPage();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isOpen, meta, pageUrlBase, pageNum]);

  if (!isOpen) return null;

  const isPreview = Boolean(meta?.isPreview);
  const allowedPages = meta?.allowedPages || 0;
  const totalPages = meta?.totalPages || course?.totalPages || 0;
  const hasMoreLockedPages = isPreview && totalPages > allowedPages;
  const onLastPreviewPage = isPreview && allowedPages > 0 && pageNum === allowedPages;
  const obscured = windowHidden || captureFlash;
  const displayTitle = meta?.title || title;
  const watermarkText = meta?.watermarkLabel || student?.email || 'THE CONCEPT • VIEW ONLY';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/88 backdrop-blur-sm concept-no-capture"
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* Top Toolbar (No Download Button Ever) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-navy px-4 py-3 text-white border-b border-navy-soft">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded bg-emerald-950/80 border border-emerald-400/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>View Only • No Downloads</span>
          </span>
          {isPreview && allowedPages > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-gold/25 border border-gold-light/40 px-2 py-0.5 text-[11px] font-semibold text-gold-light">
              Free Preview ({allowedPages} of {totalPages} pages)
            </span>
          )}
          <h2 className="truncate font-display text-sm sm:text-base font-bold text-white max-w-md">
            {displayTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {allowedPages > 0 && (
            <div className="flex items-center gap-1 rounded-md bg-navy-deep px-2 py-1 text-xs">
              <button
                type="button"
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                disabled={pageNum <= 1}
                className="p-1 rounded hover:bg-navy-soft disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 tabular-nums">
                {pageNum} / {allowedPages}
              </span>
              <button
                type="button"
                onClick={() => setPageNum((p) => Math.min(allowedPages, p + 1))}
                disabled={pageNum >= allowedPages}
                className="p-1 rounded hover:bg-navy-soft disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {allowedPages > 0 && (
            <div className="hidden sm:flex items-center gap-1 rounded-md bg-navy-deep px-2 py-1 text-xs">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(70, z - 15))}
                className="p-1 rounded hover:bg-navy-soft"
                aria-label="Zoom out"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-11 text-center tabular-nums">{zoom}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(160, z + 15))}
                className="p-1 rounded hover:bg-navy-soft"
                aria-label="Zoom in"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 hover:bg-navy-soft transition-colors"
            aria-label="Close viewer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Security Warning Banner */}
      {securityNotice && (
        <div className="bg-red-900 text-red-50 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b border-red-700">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{securityNotice}</span>
        </div>
      )}

      {/* Protected Page Surface */}
      <div className="relative flex-1 overflow-auto p-4 sm:p-6 flex flex-col items-center gap-5 concept-no-capture">
        {loadingMeta && (
          <div className="w-full max-w-[680px] rounded-lg bg-white p-8 shadow-lg space-y-4">
            <div className="skeleton h-8 w-2/3 rounded" />
            <div className="skeleton h-4 w-full rounded" />
            <div className="skeleton h-72 w-full rounded" />
            <div className="skeleton h-4 w-5/6 rounded" />
          </div>
        )}

        {!loadingMeta && error && (
          <div className="max-w-md rounded-lg border border-red-200 bg-white p-6 text-center shadow-lg">
            <AlertCircle className="mx-auto h-9 w-9 text-red-700 mb-3" />
            <h3 className="font-display text-lg font-bold text-navy">Unable to Open Document</h3>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            {course && !student && (
              <Link
                to="/login"
                onClick={onClose}
                className="mt-4 inline-flex items-center justify-center rounded-md bg-navy px-4 py-2 text-sm font-medium text-white hover:bg-navy-soft"
              >
                Sign in to Student Portal
              </Link>
            )}
          </div>
        )}

        {!loadingMeta && !error && meta && (
          <>
            <div
              className="relative bg-white shadow-2xl rounded-sm overflow-hidden select-none"
              style={{
                width: `min(100%, ${Math.round((780 * zoom) / 100)}px)`,
              }}
            >
              {/* Canvas (direct bitmap painting, pointer-events blocked) */}
              <canvas
                ref={canvasRef}
                className={`block w-full h-auto pointer-events-none select-none transition-[filter] duration-150 ${
                  obscured ? 'blur-2xl brightness-0' : ''
                }`}
              />

              {/* Secondary dynamic client-side watermark overlay */}
              {!obscured && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.14]"
                  style={{
                    backgroundImage: `repeating-linear-gradient(-28deg, transparent 0px, transparent 140px)`,
                  }}
                >
                  <div className="grid grid-cols-2 gap-24 -rotate-[28deg] scale-125 h-full items-center justify-items-center">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <span
                        key={i}
                        className="text-[11px] font-bold tracking-wider text-navy whitespace-nowrap"
                      >
                        {watermarkText}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Loading Spinner Overlay */}
              {loadingPage && !obscured && (
                <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center gap-2">
                  <div className="h-7 w-7 rounded-full border-2 border-navy border-t-transparent animate-spin" />
                  <span className="text-xs font-medium text-navy">
                    Rendering protected page {pageNum}...
                  </span>
                </div>
              )}

              {/* Invisible anti-drag / anti-long-press shield */}
              <div
                className="absolute inset-0 z-10"
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
              />

              {/* Privacy Curtain when unfocused or screenshot key pressed */}
              {obscured && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-navy-deep text-white p-8 text-center gap-3">
                  <EyeOff className="h-10 w-10 text-gold-light" />
                  <h3 className="font-display text-lg font-bold">
                    {captureFlash
                      ? 'Screenshot & Save Attempt Blocked'
                      : 'Protected Content Hidden'}
                  </h3>
                  <p className="text-xs text-slate-300 max-w-sm">
                    {captureFlash
                      ? 'Downloading, printing, and taking screenshots of THE CONCEPT study materials are strictly prohibited. All pages are watermarked with your account details.'
                      : 'For content protection, pages are automatically hidden while this browser window is inactive or unfocused. Click back inside this window to resume reading.'}
                  </p>
                </div>
              )}
            </div>

            {/* Subtle Protection Notice for Full/Unlocked Views */}
            {!isPreview && (
              <p className="text-[11px] text-slate-400 text-center max-w-xl">
                Protected view-only edition watermarked for <strong className="text-slate-200">{watermarkText}</strong>.
                PDF downloading, printing, and redistribution are disabled.
              </p>
            )}

            {/* Preview Paywall / Unlock Card */}
            {isPreview && hasMoreLockedPages && (
              <div
                className={`w-full max-w-2xl rounded-lg border-2 ${
                  onLastPreviewPage ? 'border-gold bg-white' : 'border-line bg-parchment'
                } p-6 text-center shadow-md`}
              >
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-navy text-gold-light">
                  <Lock className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-navy">
                  {onLastPreviewPage
                    ? `End of free preview (${allowedPages} of ${totalPages} pages)`
                    : `Free preview: first ${allowedPages} of ${totalPages} pages`}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
                  Remaining pages are locked on the server. Click below to message the teacher
                  directly on WhatsApp for manual view-only access in your student portal.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <WhatsAppButton
                    course={course}
                    student={student}
                    label={
                      course?.feeLabel
                        ? `Buy Now on WhatsApp (${course.feeLabel})`
                        : 'Buy Now on WhatsApp'
                    }
                  />
                  {!student && (
                    <Link
                      to="/login"
                      onClick={onClose}
                      className="rounded-md border border-navy px-4 py-2.5 text-sm font-medium text-navy hover:bg-navy hover:text-white transition-colors"
                    >
                      Already purchased? Login
                    </Link>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
