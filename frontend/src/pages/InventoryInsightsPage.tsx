import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Info,
  PackagePlus,
  RefreshCw,
} from "lucide-react";
import { KpiCard } from "../components/KpiCard";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StatusStates";
import { apiFetch, ApiError } from "../config/api";
import type { InventoryResponse } from "../types/api";
import { formatCurrency, formatNumber } from "../utils/format";

export function InventoryInsightsPage() {
  const [leadTimeDays, setLeadTimeDays] = useState(7);
  const [safetyDays, setSafetyDays] = useState(5);
  const [reviewPeriodDays, setReviewPeriodDays] = useState(30);
  const [overstockDays, setOverstockDays] = useState(45);
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const clampedLead = Math.min(60, Math.max(1, Number.isFinite(leadTimeDays) ? leadTimeDays : 7));
  const clampedSafety = Math.min(30, Math.max(0, Number.isFinite(safetyDays) ? safetyDays : 5));
  const clampedOverstock = Math.min(
    180,
    Math.max(15, Number.isFinite(overstockDays) ? overstockDays : 45)
  );

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        lead_time_days: String(clampedLead),
        safety_days: String(clampedSafety),
        review_period_days: String(reviewPeriodDays),
        overstock_days_threshold: String(clampedOverstock),
      });
      const res = await apiFetch<InventoryResponse>(`/api/inventory?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to compute inventory insights.");
    } finally {
      setLoading(false);
    }
  }, [clampedLead, clampedSafety, reviewPeriodDays, clampedOverstock]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadInventory();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadInventory]);

  return (
    <div className="space-y-6">
      {/* Parameters */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Replenishment Policy Parameters
            </h2>
            <p className="text-xs text-slate-500">
              Adjust supply-chain assumptions to dynamically recalculate stockout/overstock thresholds.
            </p>
          </div>
          <button
            type="button"
            onClick={loadInventory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Recalculate
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="inv-lead-time"
              className="block text-xs font-medium text-slate-600"
            >
              Supplier Lead Time (days)
            </label>
            <input
              id="inv-lead-time"
              type="number"
              min={1}
              max={60}
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="inv-safety"
              className="block text-xs font-medium text-slate-600"
            >
              Safety Buffer (days)
            </label>
            <input
              id="inv-safety"
              type="number"
              min={0}
              max={30}
              value={safetyDays}
              onChange={(e) => setSafetyDays(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="inv-review"
              className="block text-xs font-medium text-slate-600"
            >
              Forecast Review Window (days)
            </label>
            <select
              id="inv-review"
              value={reviewPeriodDays}
              onChange={(e) => setReviewPeriodDays(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
            >
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
              <option value={60}>60 days</option>
              <option value={90}>90 days</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="inv-overstock"
              className="block text-xs font-medium text-slate-600"
            >
              Overstock Threshold (days of cover)
            </label>
            <input
              id="inv-overstock"
              type="number"
              min={15}
              max={180}
              value={overstockDays}
              onChange={(e) => setOverstockDays(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>
      </section>

      {loading && <LoadingState label="Evaluating SKU-level demand vs on-hand stock..." />}
      {error && <ErrorBanner message={error} onRetry={loadInventory} />}
      {!loading && !error && data && !data.has_data && (
        <EmptyState
          title="No inventory records available"
          description="Load a dataset in Dataset Management to compute SKU replenishment insights."
        />
      )}

      {!loading && !error && data?.has_data && data.summary && data.assumptions && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="Monitored SKUs"
              value={String(data.summary.total_skus)}
              subtitle={`Snapshot as of ${data.as_of_date}`}
              icon={Boxes}
              accentClass="bg-indigo-50 text-indigo-600"
            />
            <KpiCard
              title="Stockout Warnings"
              value={String(data.summary.stockout_warnings)}
              subtitle="At or below reorder point"
              delta={data.summary.stockout_warnings > 0 ? "Action Required" : "Clear"}
              deltaPositive={data.summary.stockout_warnings === 0}
              icon={AlertTriangle}
              accentClass="bg-rose-50 text-rose-600"
            />
            <KpiCard
              title="Overstock Warnings"
              value={String(data.summary.overstock_warnings)}
              subtitle={`>= ${data.assumptions.overstock_threshold_days} days of cover`}
              icon={CheckCircle2}
              accentClass="bg-amber-50 text-amber-600"
            />
            <KpiCard
              title="Recommended Replenishment"
              value={`${formatNumber(data.summary.total_recommended_replenishment_units)} units`}
              subtitle={`Est. order value ${formatCurrency(data.summary.total_estimated_replenishment_value)}`}
              icon={PackagePlus}
              accentClass="bg-emerald-50 text-emerald-600"
            />
          </div>

          {/* Inventory Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  SKU Inventory Health & Replenishment Plan
                </h2>
                <p className="text-xs text-slate-500">
                  Sorted by urgency: stockout risks first, followed by overstock and healthy SKUs
                </p>
              </div>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">SKU / Product</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">On Hand</th>
                    <th className="px-4 py-3 text-right">Daily Fcst</th>
                    <th className="px-4 py-3 text-right">Days Cover</th>
                    <th className="px-4 py-3 text-right">Reorder Pt</th>
                    <th className="px-4 py-3 text-right">Est. Req ({reviewPeriodDays}d)</th>
                    <th className="px-4 py-3 text-right">Replenish Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {(data.items ?? []).map((item) => (
                    <tr key={item.product_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{item.product_name}</p>
                        <p className="font-mono text-xs text-slate-500">
                          {item.product_id} · {item.category}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {item.status === "stockout_risk" && (
                          <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                            Stockout Risk
                          </span>
                        )}
                        {item.status === "overstock" && (
                          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
                            Overstock
                          </span>
                        )}
                        {item.status === "healthy" && (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            Healthy
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-900">
                        {formatNumber(item.current_stock)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-600">
                        {formatNumber(item.avg_daily_forecast, 1)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium text-slate-800">
                        {item.days_of_cover}d
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-600">
                        {formatNumber(item.reorder_point, 1)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-800">
                        {formatNumber(item.estimated_requirement, 1)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-brand-600">
                        {item.recommended_replenishment_qty > 0
                          ? `+${formatNumber(item.recommended_replenishment_qty)}`
                          : "0"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Assumptions Panel */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Inventory Calculation Assumptions & Methodology
                </h3>
                <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">
                  {data.assumptions.formulas.map((formula, idx) => (
                    <li key={idx}>{formula}</li>
                  ))}
                </ul>
                <p className="text-xs text-slate-500">{data.assumptions.note}</p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
