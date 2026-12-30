import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  Database,
  LayoutDashboard,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { ContactSupportSection } from "../components/ContactSupportSection";
import { SITE_CONFIG } from "../config/site";
import type { DatabaseProvider, DatasetMeta } from "../types/api";
import { getDatabaseLabels } from "../utils/database";

const CAPABILITIES = [
  {
    title: "Executive Sales Dashboard",
    description:
      "Monitor revenue, units sold, daily velocity, growth momentum, and live forecast accuracy in one unified view.",
    to: "/dashboard",
    icon: LayoutDashboard,
    color: "bg-indigo-50 text-indigo-600",
  },
  {
    title: "Multi-Horizon Forecasting",
    description:
      "Generate 7, 14, 30, 60, and 90-day SKU or category demand forecasts with 95% confidence bands.",
    to: "/forecast",
    icon: TrendingUp,
    color: "bg-emerald-50 text-emerald-600",
  },
  {
    title: "Seasonality & Growth Analytics",
    description:
      "Analyze daily, weekly, and monthly trends, day-of-week peaks, and SKU-level revenue contributions.",
    to: "/analytics",
    icon: BarChart3,
    color: "bg-sky-50 text-sky-600",
  },
  {
    title: "Inventory Replenishment",
    description:
      "Detect stockout risks and overstock exposure early with transparent reorder-point and safety-stock formulas.",
    to: "/inventory",
    icon: Boxes,
    color: "bg-amber-50 text-amber-600",
  },
  {
    title: "CSV Ingestion & Validation",
    description:
      "Upload custom retail CSVs, inspect schema validation errors, handle missing values, and switch SQLite snapshots.",
    to: "/datasets",
    icon: Database,
    color: "bg-violet-50 text-violet-600",
  },
  {
    title: "Model Benchmarks & Leakage Guard",
    description:
      "Compare Holt-Winters, Seasonal Lag Ridge, and Seasonal Naive models strictly on chronological holdout splits.",
    to: "/models",
    icon: Activity,
    color: "bg-rose-50 text-rose-600",
  },
];

export function HomePage({
  activeDataset,
  databaseProvider,
}: {
  activeDataset?: DatasetMeta;
  databaseProvider?: DatabaseProvider | null;
}) {
  const dbLabels = getDatabaseLabels(databaseProvider);
  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-indigo-950 p-7 text-white shadow-xl sm:p-10">
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{SITE_CONFIG.appTagline}</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            Turn Retail History into Actionable Demand Intelligence
          </h1>

          <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
            {SITE_CONFIG.appName} helps retail planners analyze historical sales velocity, uncover
            weekly and seasonal patterns, forecast future unit demand across multiple horizons, and
            prevent costly stockouts or excess inventory.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-500/30 transition hover:bg-brand-600"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/forecast"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <span>Run Demand Forecast</span>
            </Link>
            <Link
              to="/datasets"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/15"
            >
              <span>Upload CSV Dataset</span>
            </Link>
          </div>

          {activeDataset && (
            <div className="inline-flex flex-wrap items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>
                Active Dataset: <strong className="text-white">{activeDataset.name}</strong> (
                {activeDataset.row_count.toLocaleString()} records · {activeDataset.date_min} to{" "}
                {activeDataset.date_max})
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Synthetic Data Disclaimer */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 sm:text-sm">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <span className="font-semibold">Data Transparency Notice: </span>
          <span>{SITE_CONFIG.legal.dataDisclaimer}</span>
        </div>
      </div>

      {/* Capabilities Grid */}
      <section aria-labelledby="capabilities-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="capabilities-heading" className="text-xl font-bold text-slate-900">
              Platform Modules
            </h2>
            <p className="text-sm text-slate-500">
              End-to-end retail analytics workflow from CSV ingestion to replenishment planning.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <Link
                key={cap.to}
                to={cap.to}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-500/50 hover:shadow-md"
              >
                <div>
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${cap.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-brand-600">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {cap.to === "/datasets"
                      ? `Upload custom retail CSVs, inspect schema validation errors, handle missing values, and switch ${dbLabels.providerName} snapshots.`
                      : cap.description}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600">
                  <span>Explore module</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Contact & Support */}
      <ContactSupportSection />
    </div>
  );
}
