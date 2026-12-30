import type { LucideIcon } from "lucide-react";

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  delta?: string;
  deltaPositive?: boolean;
  icon: LucideIcon;
  accentClass?: string;
}

export function KpiCard({
  title,
  value,
  subtitle,
  delta,
  deltaPositive,
  icon: Icon,
  accentClass = "bg-indigo-50 text-indigo-600",
}: KpiCardProps) {
  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase leading-snug tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 break-words font-mono text-xl font-bold leading-tight tracking-tight text-slate-900 2xl:text-2xl">
            {value}
          </p>
        </div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg 2xl:h-10 2xl:w-10 ${accentClass}`}>
          <Icon className="h-4 w-4 2xl:h-5 2xl:w-5" />
        </div>
      </div>

      {(subtitle || delta) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          {subtitle && <span className="min-w-0 break-words text-slate-500">{subtitle}</span>}
          {delta && (
            <span
              className={`rounded-full px-2 py-0.5 font-mono font-medium ${
                deltaPositive === undefined
                  ? "bg-slate-100 text-slate-700"
                  : deltaPositive
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {delta}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
