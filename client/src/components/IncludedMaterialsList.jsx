import { Link } from 'react-router-dom';
import { ArrowUpRight, Layers, Lock, Sparkles, Unlock } from 'lucide-react';

export default function IncludedMaterialsList({
  materials = [],
  compact = false,
  onSelectMaterial = null,
}) {
  if (!Array.isArray(materials) || materials.length === 0) return null;

  return (
    <div
      className={`rounded-xl border border-gold/30 bg-parchment/55 ${
        compact ? 'p-2.5 mt-3' : 'p-3.5 mt-4'
      } space-y-2`}
    >
      <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-navy">
        <Layers className="h-3.5 w-3.5 text-gold shrink-0" />
        <span>
          Included Study Material{materials.length === 1 ? '' : 's'} ({materials.length})
        </span>
      </p>
      <div className="flex flex-col gap-1.5">
        {materials.map((m) => {
          const isFree = Boolean(m.isFree);
          const unlocked = Boolean(m.hasAccess);
          const inner = (
            <>
              <span className="truncate font-medium text-navy group-hover:text-navy-soft">
                {m.title}
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {isFree ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    <Sparkles className="h-2.5 w-2.5" />
                    Free
                  </span>
                ) : unlocked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    <Unlock className="h-2.5 w-2.5" />
                    Unlocked
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-gold">
                    <Lock className="h-2.5 w-2.5" />
                    {m.feeLabel || 'Paid'}
                  </span>
                )}
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-gold transition-colors" />
              </span>
            </>
          );

          const sharedClass =
            'group w-full text-left flex items-center justify-between gap-2 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs transition-all hover:border-gold hover:bg-amber-50/40';

          if (onSelectMaterial) {
            return (
              <button
                key={m._id}
                type="button"
                onClick={() => onSelectMaterial(m)}
                className={sharedClass}
              >
                {inner}
              </button>
            );
          }

          return (
            <Link
              key={m._id}
              to={`/courses?material=${encodeURIComponent(m._id)}#study-materials`}
              className={sharedClass}
            >
              {inner}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
