import { Cpu, Database, Layers, ShieldAlert } from "lucide-react";
import { ContactSupportSection } from "../components/ContactSupportSection";
import { SITE_CONFIG } from "../config/site";
import type { DatabaseProvider } from "../types/api";

export function AboutPage({
  databaseProvider,
}: {
  databaseProvider?: DatabaseProvider | null;
}) {
  const dbDisplayName =
    databaseProvider === "postgresql"
      ? "PostgreSQL"
      : databaseProvider === "sqlite"
      ? "SQLite"
      : "PostgreSQL / SQLite";

  const techStack = [
    {
      layer: "Frontend UI",
      items: ["React 18", "TypeScript", "Vite", "Tailwind CSS", "Recharts", "Lucide React"],
    },
    {
      layer: "Backend & ML",
      items: ["Python", "FastAPI", "Pandas", "NumPy", "Scikit-learn", "Statsmodels", "Prophet (optional)"],
    },
    {
      layer: "Persistence & Testing",
      items: [dbDisplayName, "Pytest", "FastAPI TestClient", "Vitest", "React Testing Library"],
    },
  ];
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          About {SITE_CONFIG.appName}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          {SITE_CONFIG.appName} is a production-structured retail sales analytics and time-series
          demand forecasting platform engineered to turn raw daily transaction logs into clear
          inventory decisions. It combines strict chronological model evaluation, multi-horizon
          forecasting, seasonality decomposition, and {dbDisplayName}-backed dataset management.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Cpu className="h-4 w-4 text-indigo-600" />
              <span>Zero-Leakage Forecasting</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Every candidate model (Holt-Winters Exponential Smoothing, Seasonal Lag Ridge
              Regression, Seasonal Naive Baseline, and Prophet when available) is trained strictly on
              past observations and evaluated on a held-out future window.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Database className="h-4 w-4 text-emerald-600" />
              <span>{dbDisplayName} Persistence & CSV Validation</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Uploaded CSV files undergo strict schema verification, date parsing, negative-value
              rejection, and configurable missing-value handling before being persisted into {dbDisplayName}.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Layers className="h-4 w-4 text-amber-600" />
              <span>Actionable Inventory Planning</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              SKU-level forecasted demand feeds directly into safety stock, reorder point, days of
              cover, stockout alerts, overstock detection, and replenishment order quantities.
            </p>
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h3 className="text-lg font-bold text-slate-900">Technology Architecture</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {techStack.map((group) => (
            <div key={group.layer} className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                {group.layer}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <span
                    key={item}
                    className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Disclaimer */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 sm:text-sm">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <span className="font-semibold">Synthetic Dataset Disclaimer: </span>
          <span>{SITE_CONFIG.legal.dataDisclaimer}</span>
        </div>
      </div>

      {/* Contact & Support */}
      <ContactSupportSection />
    </div>
  );
}
