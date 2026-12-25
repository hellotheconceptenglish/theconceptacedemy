import { useRef } from 'react';
import { Image as ImageIcon, RefreshCw, Trash2 } from 'lucide-react';

/**
 * Reusable Cover / Thumbnail picker for Admin drawers.
 * Shows live preview + explicit Replace Cover and Remove Cover actions without nested-button click conflicts.
 */
export default function CoverThumbnailPicker({
  label = 'Cover Thumbnail',
  emptyTitle = 'Upload Custom Cover (Optional)',
  emptyHint = 'JPG, PNG, or WebP (max 10 MB)',
  aspectClass = 'aspect-[16/10]',
  previewUrl = '',
  hasNewFile = false,
  removePending = false,
  onSelectFile,
  onRemove,
}) {
  const inputRef = useRef(null);

  function handleFileChange(e) {
    const file = e.target.files?.[0] || null;
    e.target.value = '';
    if (file) onSelectFile?.(file);
  }

  return (
    <div className="space-y-2">
      {label && <p className="text-xs font-semibold text-slate-700">{label}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jfif"
        onChange={handleFileChange}
        className="sr-only"
      />

      {previewUrl ? (
        <div className="rounded-2xl border border-gold/45 bg-white overflow-hidden shadow-xs">
          <div className={`relative ${aspectClass} bg-navy-deep`}>
            <img
              src={previewUrl}
              alt="Cover preview"
              className="w-full h-full object-cover"
            />
            <span className="absolute top-2.5 left-2.5 rounded-full bg-black/70 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-semibold text-gold-light border border-white/15">
              {hasNewFile ? 'New Cover Selected' : 'Current Cover'}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-parchment/60 px-3.5 py-2.5 border-t border-line">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-soft transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5 text-gold-light" />
              <span>Replace Cover</span>
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove Cover</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-2xl border-2 border-dashed border-gold/45 bg-white p-5 text-center hover:border-gold hover:bg-parchment/40 transition-all cursor-pointer"
        >
          <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 border border-gold/30 text-gold">
            <ImageIcon className="h-5 w-5" />
          </span>
          <p className="text-xs font-semibold text-navy">{emptyTitle}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{emptyHint}</p>
          {removePending && (
            <p className="mt-2 inline-block rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800">
              Cover will be removed when you click Save
            </p>
          )}
        </button>
      )}
    </div>
  );
}
