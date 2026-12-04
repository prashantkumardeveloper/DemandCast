import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Cpu,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { KpiCard } from "../components/KpiCard";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StatusStates";
import { apiFetch, ApiError } from "../config/api";
import type { FiltersResponse, ForecastResponse } from "../types/api";
import { formatCurrency, formatNumber, formatPercent } from "../utils/format";

const HORIZONS = [7, 14, 30, 60, 90] as const;

export function DemandForecastPage({ filters }: { filters: FiltersResponse | null }) {
  const [category, setCategory] = useState("ALL");
  const [productId, setProductId] = useState("ALL");
  const [horizon, setHorizon] = useState<number>(30);
  const [modelPref, setModelPref] = useState<string>("auto");
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    if (!filters?.products) return [];
    if (category === "ALL") return filters.products;
    return filters.products.filter((p) => p.category === category);
  }, [filters, category]);

  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat);
    if (newCat !== "ALL" && productId !== "ALL") {
      const stillValid = filters?.products.some(
        (p) => p.product_id === productId && p.category === newCat
      );
      if (!stillValid) setProductId("ALL");
    }
  };

  const runForecast = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ForecastResponse>("/api/forecast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: productId,
          category,
          horizon,
          model_preference: modelPref,
        }),
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to generate forecast.");
    } finally {
      setLoading(false);
    }
  }, [category, productId, horizon, modelPref]);

  useEffect(() => {
    if (filters?.has_data) {
      void runForecast();
    } else if (filters && !filters.has_data) {
      setLoading(false);
    }
  }, [filters, runForecast]);

  const chartData = useMemo(() => {
    if (!data) return [];
    const hist = data.historical.slice(-45).map((pt) => ({
      date: pt.date,
      actual_units: pt.actual_units,
      predicted_units: null as number | null,
      ci_base: null as number | null,
      ci_span: null as number | null,
      lower_ci: null as number | null,
      upper_ci: null as number | null,
    }));
    const fut = data.forecast.map((pt) => ({
      date: pt.date,
      actual_units: null as number | null,
      predicted_units: pt.predicted_units,
      ci_base: pt.lower_ci,
      ci_span: Number(Math.max(0, pt.upper_ci - pt.lower_ci).toFixed(2)),
      lower_ci: pt.lower_ci,
      upper_ci: pt.upper_ci,
    }));
    return [...hist, ...fut];
  }, [data]);

  if (filters && !filters.has_data) {
    return (
      <EmptyState
        title="No dataset available for forecasting"
        description="Please load the sample dataset or upload a CSV file in Dataset Management."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label
              htmlFor="forecast-category"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Category
            </label>
            <select
              id="forecast-category"
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none"
            >
              <option value="ALL">All Categories</option>
              {(filters?.categories ?? []).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="forecast-product"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Product
            </label>
            <select
              id="forecast-product"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none"
            >
              <option value="ALL">All Products in Scope</option>
              {filteredProducts.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.product_name} ({p.product_id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Forecast Horizon
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {HORIZONS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizon(h)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    horizon === h
                      ? "bg-brand-600 text-white shadow-sm"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {h}d
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="forecast-model"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Forecasting Model
            </label>
            <select
              id="forecast-model"
              value={modelPref}
              onChange={(e) => setModelPref(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none"
            >
              <option value="auto">Auto (Best Holdout RMSE)</option>
              <option value="holtwinters">Holt-Winters (Statsmodels)</option>
              <option value="ml_ridge">Seasonal Lag Ridge (Scikit-learn)</option>
              <option value="prophet">Prophet (if installed)</option>
              <option value="baseline">Seasonal Naive Baseline</option>
            </select>
          </div>
        </div>
      </section>

      {loading && <LoadingState label={`Generating ${horizon}-day demand forecast...`} />}
      {error && <ErrorBanner message={error} onRetry={runForecast} />}

      {!loading && !error && data && (
        <>
          {data.model.fallback_notice && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{data.model.fallback_notice}</span>
            </div>
          )}

          {/* Summary KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title={`Predicted Units (${horizon}d)`}
              value={formatNumber(data.summary.total_predicted_units)}
              subtitle={`Est. revenue ${formatCurrency(data.summary.estimated_predicted_revenue)}`}
              icon={TrendingUp}
              accentClass="bg-indigo-50 text-indigo-600"
            />
            <KpiCard
              title="Predicted Daily Avg"
              value={`${formatNumber(data.summary.avg_daily_predicted_units, 1)} units`}
              subtitle={`Trailing ${horizon}d avg: ${formatNumber(data.summary.trailing_avg_daily_units, 1)}`}
              delta={formatPercent(data.summary.projected_change_pct)}
              deltaPositive={data.summary.projected_change_pct >= 0}
              icon={Calendar}
              accentClass="bg-emerald-50 text-emerald-600"
            />
            <KpiCard
              title="Peak Demand Day"
              value={`${formatNumber(data.summary.peak_demand_day.predicted_units, 1)} units`}
              subtitle={data.summary.peak_demand_day.date}
              icon={TrendingUp}
              accentClass="bg-sky-50 text-sky-600"
            />
            <KpiCard
              title="Active Model Used"
              value={data.model.model_name.split(" ")[0]}
              subtitle={`Test MAE ${data.metrics.mae} · RMSE ${data.metrics.rmse}`}
              icon={Cpu}
              accentClass="bg-violet-50 text-violet-600"
            />
          </div>

          {/* Model Identification Banner */}
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-950 sm:flex sm:items-center sm:justify-between">
            <div>
              <span className="font-semibold">Selected Engine: </span>
              <span>
                {data.model.model_name} ({data.model.family})
              </span>
              <p className="mt-0.5 text-indigo-800">{data.model.description}</p>
            </div>
            <div className="mt-2 font-mono text-[11px] text-indigo-800 sm:mt-0 sm:text-right">
              <div>Train: {data.scope.train_range}</div>
              <div>Holdout Test: {data.scope.test_range}</div>
            </div>
          </div>

          {/* Forecast Line Chart with 95% Confidence Interval */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Historical Demand & {horizon}-Day Forecast (with 95% Confidence Interval)
                </h2>
                <p className="text-xs text-slate-500">
                  Solid slate shows recent observed daily units; dashed indigo shows predicted demand and shaded 95% uncertainty band.
                </p>
              </div>
            </div>

            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area
                    type="monotone"
                    dataKey="ci_base"
                    stackId="ci"
                    stroke="none"
                    fill="transparent"
                    legendType="none"
                    tooltipType="none"
                  />
                  <Area
                    type="monotone"
                    dataKey="ci_span"
                    stackId="ci"
                    name="95% Confidence Interval"
                    stroke="none"
                    fill="#4F46E5"
                    fillOpacity={0.18}
                  />
                  <Line
                    type="monotone"
                    dataKey="actual_units"
                    name="Historical Actual Units"
                    stroke="#0F172A"
                    strokeWidth={2}
                    dot={false}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="predicted_units"
                    name="Forecasted Units"
                    stroke="#4F46E5"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={false}
                    connectNulls={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Daily Predicted Sales Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Daily Predicted Sales Schedule ({horizon} Days)
                </h2>
                <p className="text-xs text-slate-500">
                  Daily unit projections with lower/upper 95% confidence bounds and estimated revenue
                </p>
              </div>
            </div>
            <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-right">Predicted Units</th>
                    <th className="px-4 py-3 text-right">Lower 95% CI</th>
                    <th className="px-4 py-3 text-right">Upper 95% CI</th>
                    <th className="px-4 py-3 text-right">Est. Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.forecast.map((row) => (
                    <tr key={row.date} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-700">
                        {row.date}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-slate-900">
                        {formatNumber(row.predicted_units, 1)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs text-slate-500">
                        {formatNumber(row.lower_ci, 1)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs text-slate-500">
                        {formatNumber(row.upper_ci, 1)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-slate-800">
                        {formatCurrency(row.predicted_revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
