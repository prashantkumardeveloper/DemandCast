import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Clock,
  DollarSign,
  Package,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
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
import type { DashboardResponse, DatabaseProvider } from "../types/api";
import { getDatabaseLabels } from "../utils/database";
import { formatCurrency, formatNumber, formatPercent } from "../utils/format";

export function DashboardPage({
  databaseProvider,
}: {
  databaseProvider?: DatabaseProvider | null;
}) {
  const dbLabels = getDatabaseLabels(databaseProvider);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<DashboardResponse>("/api/dashboard");
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingState label="Computing executive KPIs and forecasts..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadDashboard} />;
  if (!data?.has_data || !data.kpis) {
    return (
      <EmptyState
        title="No sales dataset loaded"
        description="Load the synthetic sample dataset or upload your own retail CSV to populate the dashboard."
        actionLabel="Go to Dataset Management"
        onAction={() => navigate("/datasets")}
      />
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          title="Total Revenue"
          value={formatCurrency(kpis.total_revenue)}
          subtitle={data.date_range ? `${data.date_range.days} active days` : undefined}
          icon={DollarSign}
          accentClass="bg-indigo-50 text-indigo-600"
        />
        <KpiCard
          title="Total Units Sold"
          value={formatNumber(kpis.total_units_sold)}
          subtitle="Cumulative historical volume"
          icon={Package}
          accentClass="bg-sky-50 text-sky-600"
        />
        <KpiCard
          title="Avg Daily Sales"
          value={`${formatNumber(kpis.avg_daily_sales_units, 1)} units`}
          subtitle={`${formatCurrency(kpis.avg_daily_revenue)} / day`}
          icon={ShoppingCart}
          accentClass="bg-violet-50 text-violet-600"
        />
        <KpiCard
          title="Forecasted Demand (30d)"
          value={`${formatNumber(kpis.forecasted_demand_30d_units)} units`}
          subtitle={formatCurrency(kpis.forecasted_demand_30d_revenue)}
          icon={TrendingUp}
          accentClass="bg-emerald-50 text-emerald-600"
        />
        <KpiCard
          title="Sales Growth (30d)"
          value={formatPercent(kpis.sales_growth_pct)}
          subtitle="Last 30d vs prior 30d"
          delta={kpis.sales_growth_pct >= 0 ? "Positive" : "Contraction"}
          deltaPositive={kpis.sales_growth_pct >= 0}
          icon={Activity}
          accentClass="bg-amber-50 text-amber-600"
        />
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Revenue Trend</h2>
              <p className="text-xs text-slate-500">Historical sales revenue trajectory</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenue_trend ?? []}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Actual vs Predicted Sales (Holdout Test Split)
              </h2>
              <p className="text-xs text-slate-500">
                Model: {data.forecast_model?.model_name} · RMSE{" "}
                {data.forecast_metrics?.rmse ?? "N/A"} · MAPE{" "}
                {data.forecast_metrics?.mape !== null && data.forecast_metrics?.mape !== undefined
                  ? `${data.forecast_metrics.mape}%`
                  : "N/A"}
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.actual_vs_predicted ?? []}>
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
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="predicted"
                  name="Predicted Units"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Bottom Grid: Top Products, Category Performance, Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Top-Selling Products */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Top-Selling Products</h2>
          <p className="mb-4 text-xs text-slate-500">Ranked by cumulative revenue</p>
          <div className="space-y-3">
            {(data.top_products ?? []).map((prod, idx) => (
              <div
                key={prod.product_id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {idx + 1}. {prod.product_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {prod.category} · {formatNumber(prod.units_sold)} units
                  </p>
                </div>
                <span className="shrink-0 font-mono text-sm font-semibold text-slate-900">
                  {formatCurrency(prod.revenue)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Category Performance */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Category Performance</h2>
          <p className="mb-4 text-xs text-slate-500">Revenue contribution by category</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.category_performance ?? []}
                layout="vertical"
                margin={{ left: 10, right: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={95}
                  tick={{ fontSize: 11, fill: "#334155" }}
                />
                <Tooltip
                  formatter={(value: number) => [formatCurrency(value), "Revenue"]}
                  contentStyle={{ borderRadius: 10, borderColor: "#E2E8F0", fontSize: 12 }}
                />
                <Bar dataKey="revenue" fill="#4F46E5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(data.category_performance ?? []).map((cat) => (
              <div
                key={cat.category}
                className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-xs"
              >
                <span className="truncate font-medium text-slate-700">{cat.category}</span>
                <span className="font-mono text-slate-600">{cat.share_pct}%</span>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Activity */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
          <p className="mb-4 text-xs text-slate-500">{dbLabels.auditLabel}</p>
          <div className="space-y-3">
            {(data.recent_activity ?? []).slice(0, 6).map((act) => (
              <div
                key={act.id}
                className="flex items-start gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                  <Clock className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">{act.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{act.description}</p>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    {act.created_at}
                  </p>
                </div>
              </div>
            ))}
            {(data.recent_activity ?? []).length === 0 && (
              <p className="text-xs text-slate-500">No recent activity logged yet.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
