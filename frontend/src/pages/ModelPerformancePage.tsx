import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Award, ShieldCheck } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { KpiCard } from "../components/KpiCard";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StatusStates";
import { apiFetch, ApiError } from "../config/api";
import type { FiltersResponse, ModelPerformanceResponse } from "../types/api";

const MODEL_COLORS: Record<string, string> = {
  holtwinters: "#4F46E5",
  ml_ridge: "#10B981",
  prophet: "#0EA5E9",
  baseline: "#94A3B8",
};

export function ModelPerformancePage({ filters }: { filters: FiltersResponse | null }) {
  const [category, setCategory] = useState("ALL");
  const [productId, setProductId] = useState("ALL");
  const [data, setData] = useState<ModelPerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ category, product_id: productId });
      const res = await apiFetch<ModelPerformanceResponse>(
        `/api/models/performance?${params.toString()}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load model benchmarks.");
    } finally {
      setLoading(false);
    }
  }, [category, productId]);

  useEffect(() => {
    void loadPerformance();
  }, [loadPerformance]);

  const productOptions =
    category === "ALL"
      ? filters?.products ?? []
      : (filters?.products ?? []).filter((p) => p.category === category);

  // Merge actual + each model's test predictions into one chart array
  const comparisonSeries = useMemo(() => {
    const benchmarks = data?.benchmarks ?? [];
    if (benchmarks.length === 0) return [];
    const base = benchmarks[0].test_predictions;
    return base.map((pt, idx) => {
      const row: Record<string, string | number> = {
        date: pt.date,
        actual: pt.actual,
      };
      for (const bm of benchmarks) {
        row[bm.model_key] = bm.test_predictions[idx]?.predicted ?? 0;
      }
      return row;
    });
  }, [data]);

  return (
    <div className="space-y-6">
      {/* Scope Filter */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="perf-category"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Evaluate Category
            </label>
            <select
              id="perf-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setProductId("ALL");
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="ALL">All Categories</option>
              {(filters?.categories ?? []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="perf-product"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Evaluate Product
            </label>
            <select
              id="perf-product"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="ALL">All Products</option>
              {productOptions.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.product_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {loading && <LoadingState label="Running chronological out-of-sample model benchmarks..." />}
      {error && <ErrorBanner message={error} onRetry={loadPerformance} />}
      {!loading && !error && data && !data.has_data && (
        <EmptyState
          title="No dataset available"
          description="Load the sample dataset or upload a CSV to run model evaluations."
        />
      )}

      {!loading && !error && data?.has_data && data.metrics && data.selected_model && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="Winning Model"
              value={data.selected_model.model_name.split(" ")[0]}
              subtitle={data.selected_model.family}
              icon={Award}
              accentClass="bg-indigo-50 text-indigo-600"
            />
            <KpiCard
              title="Holdout MAE"
              value={`${data.metrics.mae} units`}
              subtitle="Mean Absolute Error"
              icon={Activity}
              accentClass="bg-emerald-50 text-emerald-600"
            />
            <KpiCard
              title="Holdout RMSE"
              value={`${data.metrics.rmse} units`}
              subtitle="Root Mean Squared Error"
              icon={Activity}
              accentClass="bg-sky-50 text-sky-600"
            />
            <KpiCard
              title="Holdout MAPE"
              value={data.metrics.mape !== null ? `${data.metrics.mape}%` : "N/A"}
              subtitle={`Test window: ${data.scope?.test_observations ?? 0} days`}
              icon={ShieldCheck}
              accentClass="bg-amber-50 text-amber-600"
            />
          </div>

          {/* Multi-model Actual vs Predicted Chart */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Actual vs Predicted Comparison (Out-of-Sample Test Set)
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Train slice: {data.scope?.train_range} ({data.scope?.train_observations} days) ·
              Test slice: {data.scope?.test_range} ({data.scope?.test_observations} days)
            </p>
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={comparisonSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="actual"
                    name="Actual Units"
                    stroke="#0F172A"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  {(data.benchmarks ?? []).map((bm) => (
                    <Line
                      key={bm.model_key}
                      type="monotone"
                      dataKey={bm.model_key}
                      name={bm.model_name}
                      stroke={MODEL_COLORS[bm.model_key] ?? "#6366F1"}
                      strokeWidth={bm.is_selected ? 2.5 : 1.75}
                      strokeDasharray={bm.model_key === "baseline" ? "4 4" : undefined}
                      dot={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Benchmarks Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Model Benchmark Leaderboard</h2>
            <p className="mb-4 text-xs text-slate-500">
              All models are trained exclusively on the chronological training window and scored
              on unseen test dates.
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Model</th>
                    <th className="px-4 py-3 text-left">Family</th>
                    <th className="px-4 py-3 text-right">MAE</th>
                    <th className="px-4 py-3 text-right">RMSE</th>
                    <th className="px-4 py-3 text-right">MAPE</th>
                    <th className="px-4 py-3 text-left">Selection</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {(data.benchmarks ?? []).map((bm) => (
                    <tr key={bm.model_key} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{bm.model_name}</p>
                        <p className="text-xs text-slate-500">{bm.description}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {bm.family}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-900">
                        {bm.mae}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {bm.rmse}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-700">
                        {bm.mape !== null ? `${bm.mape}%` : "N/A"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {bm.is_selected ? (
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
                            Selected Best
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Evaluated</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Methodology Details */}
          {data.methodology && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Forecasting Methodology & Leakage Prevention
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-lg bg-slate-50 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                    Split Strategy
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {data.methodology.split_strategy}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                    Leakage Prevention
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {data.methodology.leakage_prevention}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                    Missing Dates Policy
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {data.methodology.missing_dates_policy}
                  </p>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
