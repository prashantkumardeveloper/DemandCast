import { useCallback, useEffect, useState } from "react";
import { BarChart3, CalendarDays, DollarSign, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { KpiCard } from "../components/KpiCard";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StatusStates";
import { apiFetch, ApiError } from "../config/api";
import type { AnalyticsResponse, FiltersResponse } from "../types/api";
import { formatCurrency, formatNumber, formatPercent } from "../utils/format";

type Granularity = "daily" | "weekly" | "monthly";

export function SalesAnalyticsPage({ filters }: { filters: FiltersResponse | null }) {
  const [granularity, setGranularity] = useState<Granularity>("monthly");
  const [category, setCategory] = useState("ALL");
  const [productId, setProductId] = useState("ALL");
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        granularity,
        category,
        product_id: productId,
      });
      const res = await apiFetch<AnalyticsResponse>(`/api/analytics?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load sales analytics.");
    } finally {
      setLoading(false);
    }
  }, [granularity, category, productId]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const productOptions =
    category === "ALL"
      ? filters?.products ?? []
      : (filters?.products ?? []).filter((p) => p.category === category);

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="analytics-category"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Category Filter
              </label>
              <select
                id="analytics-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setProductId("ALL");
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none"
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
                htmlFor="analytics-product"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Product Filter
              </label>
              <select
                id="analytics-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none"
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

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Time Granularity
            </span>
            <div className="mt-1.5 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
              {(["daily", "weekly", "monthly"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                    granularity === g
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {loading && <LoadingState label="Aggregating sales analytics and seasonal patterns..." />}
      {error && <ErrorBanner message={error} onRetry={loadAnalytics} />}

      {!loading && !error && data && !data.has_data && (
        <EmptyState
          title="No matching sales data"
          description="Try resetting your category or product filter, or load a dataset first."
          actionLabel="Reset Filters"
          onAction={() => {
            setCategory("ALL");
            setProductId("ALL");
          }}
        />
      )}

      {!loading && !error && data?.has_data && data.summary && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              title="Filtered Revenue"
              value={formatCurrency(data.summary.total_revenue)}
              subtitle={`Avg ${formatCurrency(data.summary.avg_daily_revenue)} / day`}
              icon={DollarSign}
              accentClass="bg-indigo-50 text-indigo-600"
            />
            <KpiCard
              title="Filtered Units Sold"
              value={formatNumber(data.summary.total_units)}
              subtitle={`Avg ${formatNumber(data.summary.avg_daily_units, 1)} units / day`}
              icon={BarChart3}
              accentClass="bg-sky-50 text-sky-600"
            />
            <KpiCard
              title="30-Day Revenue Growth"
              value={formatPercent(data.summary.revenue_growth_30d_pct)}
              subtitle={`Units growth: ${formatPercent(data.summary.units_growth_30d_pct)}`}
              deltaPositive={data.summary.revenue_growth_30d_pct >= 0}
              delta={data.summary.revenue_growth_30d_pct >= 0 ? "Growing" : "Declining"}
              icon={TrendingUp}
              accentClass="bg-emerald-50 text-emerald-600"
            />
            <KpiCard
              title="Peak Revenue Period"
              value={data.summary.peak_period ? formatCurrency(data.summary.peak_period.revenue) : "N/A"}
              subtitle={data.summary.peak_period ? data.summary.peak_period.label : undefined}
              icon={CalendarDays}
              accentClass="bg-amber-50 text-amber-600"
            />
          </div>

          {/* Revenue & Growth Time Series */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Revenue & Unit Volume ({granularity})
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Resampled historical sales revenue trajectory
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.time_series ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue ($)"
                      stroke="#4F46E5"
                      fill="#4F46E5"
                      fillOpacity={0.16}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Period-over-Period Growth (%)
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Percentage revenue change between consecutive {granularity} intervals
              </p>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.time_series ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} unit="%" />
                    <Tooltip
                      formatter={(v: number) => [`${v}%`, "Growth"]}
                      contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                    />
                    <Bar dataKey="growth_pct" name="Growth %" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Seasonality Charts */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Day-of-Week Seasonality
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Average units sold per weekday (captures weekend demand peaks)
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.day_of_week_seasonality ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#475569" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                    />
                    <Bar dataKey="avg_units" name="Avg Daily Units" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Monthly Seasonal Pattern
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Average daily revenue across calendar months
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthly_seasonality ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#475569" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                    <Tooltip
                      formatter={(v: number) => [formatCurrency(v), "Avg Daily Revenue"]}
                      contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                    />
                    <Bar dataKey="avg_daily_revenue" name="Avg Daily Revenue" fill="#6366F1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Product-Wise Performance Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Product-Wise Performance Breakdown
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Revenue share, unit volume, average selling price, and trailing 30-day momentum
            </p>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">SKU</th>
                    <th className="px-4 py-3 text-left">Product</th>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-right">Units Sold</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-4 py-3 text-right">Share</th>
                    <th className="px-4 py-3 text-right">30d Growth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {(data.product_performance ?? []).map((row) => (
                    <tr key={row.product_id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-500">
                        {row.product_id}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {row.product_name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                        {row.category}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-slate-800">
                        {formatNumber(row.units_sold)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-slate-900">
                        {formatCurrency(row.revenue)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-slate-600">
                        {row.revenue_share_pct}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            row.growth_30d_pct >= 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {formatPercent(row.growth_30d_pct)}
                        </span>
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
