import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Lock,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import WhatsAppButton from './WhatsAppButton.jsx';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const PdfPageCanvas = memo(function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  displayWidth,
  defaultAspectRatio,
  scrollRootRef,
  registerRef,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const [shouldRender, setShouldRender] = useState(pageNumber <= 2);
  const [aspectRatio, setAspectRatio] = useState(defaultAspectRatio);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const el = wrapperRef.current;
    registerRef(pageNumber, el);
    return () => registerRef(pageNumber, null);
  }, [pageNumber, registerRef]);

  useEffect(() => {
    if (shouldRender) return;
    const el = wrapperRef.current;
    const root = scrollRootRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { root: root || null, rootMargin: '700px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldRender, scrollRootRef]);

  useEffect(() => {
    if (!shouldRender || !pdfDoc || !displayWidth) return;
    let cancelled = false;

    async function drawPage() {
      try {
        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const ratio = baseViewport.height / baseViewport.width;
        setAspectRatio(ratio);

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = (displayWidth / baseViewport.width) * dpr;
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));

        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const task = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;

        if (!cancelled) {
          setRendered(true);
        }
      } catch (err) {
        if (err?.name === 'RenderingCancelledException') return;
        console.error(`[PDF page ${pageNumber}]`, err);
      } finally {
        renderTaskRef.current = null;
      }
    }

    drawPage();
    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [shouldRender, pdfDoc, pageNumber, displayWidth]);

  const heightPx = Math.max(180, Math.round(displayWidth * aspectRatio));

  return (
    <div
      ref={wrapperRef}
      data-page-number={pageNumber}
      className="relative bg-white shadow-xl rounded-[2px] overflow-hidden shrink-0"
      style={{ width: `${displayWidth}px`, minHeight: `${heightPx}px` }}
    >
      <canvas ref={canvasRef} className="block w-full h-auto" />
      {!rendered && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-white gap-2">
          <div className="h-6 w-6 rounded-full border-2 border-navy/25 border-t-navy animate-spin" />
          <span className="text-[11px] font-medium text-slate-400">Page {pageNumber}</span>
        </div>
      )}
    </div>
  );
});

/**
 * Clean, fast, zero-watermark PDF viewer powered by client-side pdfjs-dist:
 * - Fetches the clean normal PDF ONCE (for unpurchased users, the server trims strictly to previewPages using pdf-lib).
 * - Renders pages lazily with smooth vertical scroll, zoom, and page jumping — zero server CPU bottleneck.
 * - Shows a clear "Buy Book on WhatsApp" card directly after the last allowed preview page.
 */
export default function PdfReaderModal({
  isOpen,
  onClose,
  title,
  metaUrl,
  course = null,
  student = null,
}) {
  const scrollRef = useRef(null);
  const pageRefs = useRef(new Map());

  const [meta, setMeta] = useState(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [renderedPageCount, setRenderedPageCount] = useState(0);
  const [defaultAspectRatio, setDefaultAspectRatio] = useState(1.414);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [containerWidth, setContainerWidth] = useState(840);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');

  const registerPageRef = useCallback((num, el) => {
    if (el) pageRefs.current.set(num, el);
    else pageRefs.current.delete(num);
  }, []);

  // Measure reading container width for responsive crisp PDF sizing
  useEffect(() => {
    if (!isOpen) return;
    const updateWidth = () => {
      const el = scrollRef.current;
      if (el) setContainerWidth(el.clientWidth || window.innerWidth);
    };
    updateWidth();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateWidth) : null;
    if (ro && scrollRef.current) ro.observe(scrollRef.current);
    window.addEventListener('resize', updateWidth);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [isOpen]);

  // Body scroll lock & Escape / Arrow navigation
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  // Fetch metadata + clean PDF document once
  useEffect(() => {
    if (!isOpen || !metaUrl) return;
    let cancelled = false;
    let activeLoadingTask = null;
    let loadedDoc = null;
    const controller = new AbortController();

    async function loadDocument() {
      setLoading(true);
      setProgress(null);
      setError('');
      setMeta(null);
      setPdfDoc(null);
      setRenderedPageCount(0);
      setCurrentPage(1);
      setZoom(100);
      pageRefs.current.clear();

      try {
        const metaRes = await fetch(metaUrl, {
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        });
        const metaData = await metaRes.json().catch(() => null);
        if (!metaRes.ok) {
          throw new Error(metaData?.error || 'Could not open this document.');
        }
        if (cancelled) return;
        setMeta(metaData);

        if (!metaData?.documentUrl) {
          throw new Error('Document stream endpoint is unavailable.');
        }

        const versionTag = `${metaData.allowedPages || 0}-${metaData.hasAccess ? 'full' : 'prev'}`;
        const docUrl = `${metaData.documentUrl}?v=${encodeURIComponent(versionTag)}`;

        const pdfRes = await fetch(docUrl, {
          credentials: 'include',
          signal: controller.signal,
          headers: { 'X-Concept-Viewer': '1' },
        });
        if (!pdfRes.ok) {
          const errJson = await pdfRes.json().catch(() => null);
          throw new Error(errJson?.error || 'Unable to load PDF.');
        }

        let pdfBytes;
        const contentLength = Number(pdfRes.headers.get('content-length') || 0);
        if (pdfRes.body?.getReader && contentLength > 0) {
          const reader = pdfRes.body.getReader();
          const chunks = [];
          let received = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (cancelled) {
              reader.cancel().catch(() => {});
              return;
            }
            chunks.push(value);
            received += value.length;
            setProgress(Math.min(99, Math.round((received / contentLength) * 100)));
          }
          const combined = new Uint8Array(received);
          let offset = 0;
          for (const chunk of chunks) {
            combined.set(chunk, offset);
            offset += chunk.length;
          }
          pdfBytes = combined;
        } else {
          const buf = await pdfRes.arrayBuffer();
          if (cancelled) return;
          pdfBytes = new Uint8Array(buf);
        }

        activeLoadingTask = pdfjsLib.getDocument({ data: pdfBytes });
        const doc = await activeLoadingTask.promise;
        if (cancelled) {
          await doc.destroy().catch(() => {});
          return;
        }
        loadedDoc = doc;

        try {
          const p1 = await doc.getPage(1);
          const vp1 = p1.getViewport({ scale: 1 });
          if (!cancelled && vp1.width > 0) {
            setDefaultAspectRatio(vp1.height / vp1.width);
          }
        } catch {
          // keep A4 fallback aspect ratio
        }

        if (!cancelled) {
          setPdfDoc(doc);
          setRenderedPageCount(doc.numPages);
          setProgress(100);
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        if (!cancelled) {
          setError(err?.message || 'Unable to load document.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDocument();
    return () => {
      cancelled = true;
      controller.abort();
      if (activeLoadingTask) {
        activeLoadingTask.destroy().catch(() => {});
      }
      if (loadedDoc) {
        loadedDoc.destroy().catch(() => {});
      }
    };
  }, [isOpen, metaUrl]);

  // Update active page indicator while scrolling
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || renderedPageCount === 0) return;

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const containerRect = container.getBoundingClientRect();
        const pivotY = containerRect.top + containerRect.height * 0.35;
        let closestPage = 1;
        let minDist = Infinity;
        for (const [num, el] of pageRefs.current.entries()) {
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          const dist = Math.abs(rect.top - pivotY);
          if (rect.top <= pivotY && rect.bottom >= pivotY) {
            closestPage = num;
            break;
          }
          if (dist < minDist) {
            minDist = dist;
            closestPage = num;
          }
        }
        setCurrentPage(closestPage);
      });
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    return () => container.removeEventListener('scroll', onScroll);
  }, [renderedPageCount]);

  function jumpToPage(num) {
    const clamped = Math.max(1, Math.min(renderedPageCount || 1, num));
    setCurrentPage(clamped);
    const el = pageRefs.current.get(clamped);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  if (!isOpen) return null;

  const isPreview = Boolean(meta?.isPreview);
  const allowedPages = meta?.allowedPages || renderedPageCount || 0;
  const totalPages = meta?.totalPages || course?.totalPages || allowedPages;
  const hasMoreLockedPages = isPreview && totalPages > allowedPages;
  const lockedCount = Math.max(0, totalPages - allowedPages);
  const displayTitle = meta?.title || title;

  const courseForWa = course || {
    title: displayTitle,
    board: meta?.board,
    level: meta?.level,
    feeLabel: meta?.feeLabel,
  };

  const horizontalPadding = containerWidth < 640 ? 24 : 48;
  const baseWidth = Math.max(240, Math.min(containerWidth - horizontalPadding, 820));
  const displayWidth = Math.round((baseWidth * zoom) / 100);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#1B0305]/95 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Clean Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-navy px-4 py-2.5 text-white border-b border-navy-soft shadow-sm">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <BookOpen className="h-4 w-4 text-gold-light shrink-0" />
          <h2 className="truncate font-display text-sm sm:text-base font-bold text-white max-w-[200px] sm:max-w-md">
            {displayTitle}
          </h2>
          {meta && isPreview && hasMoreLockedPages ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold/25 border border-gold-light/40 px-2.5 py-0.5 text-[11px] font-semibold text-gold-light whitespace-nowrap">
              Free Preview: {allowedPages} of {totalPages} pages
            </span>
          ) : meta && totalPages > 0 ? (
            <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 whitespace-nowrap">
              {totalPages} {totalPages === 1 ? 'page' : 'pages'}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {renderedPageCount > 0 && (
            <div className="flex items-center gap-0.5 rounded-md bg-navy-deep px-1.5 py-1 text-xs">
              <button
                type="button"
                onClick={() => jumpToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="p-1 rounded hover:bg-navy-soft disabled:opacity-40"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 tabular-nums whitespace-nowrap">
                {currentPage} / {renderedPageCount}
              </span>
              <button
                type="button"
                onClick={() => jumpToPage(currentPage + 1)}
                disabled={currentPage >= renderedPageCount}
                className="p-1 rounded hover:bg-navy-soft disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {renderedPageCount > 0 && (
            <div className="hidden sm:flex items-center gap-0.5 rounded-md bg-navy-deep px-1.5 py-1 text-xs">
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
                onClick={() => setZoom((z) => Math.min(175, z + 15))}
                className="p-1 rounded hover:bg-navy-soft"
                aria-label="Zoom in"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {hasMoreLockedPages && (
            <WhatsAppButton
              size="sm"
              label="Buy Book"
              course={courseForWa}
              student={student}
              className="hidden md:inline-flex rounded-md py-1.5 px-3"
            />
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

      {/* Scrollable Clean PDF Canvas */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-auto px-3 sm:px-6 py-5 sm:py-7 flex flex-col items-center gap-5"
      >
        {loading && (
          <div className="my-auto flex flex-col items-center gap-4 text-center px-4">
            <div className="h-10 w-10 rounded-full border-3 border-white/20 border-t-gold-light animate-spin" />
            <div className="space-y-1.5">
              <p className="font-display text-base font-bold text-white">Loading PDF...</p>
              {progress !== null && (
                <div className="w-56 mx-auto space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gold-light transition-[width] duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-300 tabular-nums">{progress}% loaded</p>
                </div>
              )}
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="my-auto max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-xl">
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

        {!loading && !error && pdfDoc && renderedPageCount > 0 && (
          <>
            {Array.from({ length: renderedPageCount }, (_, idx) => (
              <PdfPageCanvas
                key={idx + 1}
                pdfDoc={pdfDoc}
                pageNumber={idx + 1}
                displayWidth={displayWidth}
                defaultAspectRatio={defaultAspectRatio}
                scrollRootRef={scrollRef}
                registerRef={registerPageRef}
              />
            ))}

            {/* Clean Buy Book Prompt after allowed preview pages */}
            {hasMoreLockedPages && (
              <div className="w-full max-w-2xl rounded-2xl border-2 border-gold bg-white p-6 sm:p-8 text-center shadow-2xl mt-2 mb-6">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-navy text-gold-light">
                  <Lock className="h-5 w-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-navy">
                  End of Free Preview ({allowedPages} of {totalPages} pages)
                </h3>
                <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
                  {lockedCount} more {lockedCount === 1 ? 'page is' : 'pages are'} locked. Buy this
                  book to unlock all {totalPages} pages in your Student Portal.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <WhatsAppButton
                    size="lg"
                    course={courseForWa}
                    student={student}
                    label={
                      courseForWa?.feeLabel
                        ? `Buy Book on WhatsApp (${courseForWa.feeLabel})`
                        : 'Buy Book on WhatsApp'
                    }
                    className="rounded-lg"
                  />
                  {!student && (
                    <Link
                      to="/login"
                      onClick={onClose}
                      className="rounded-lg border border-navy px-5 py-3 text-sm font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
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
