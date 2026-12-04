import { useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Boxes,
  Database,
  Home,
  Info,
  LayoutDashboard,
  Mail,
  Menu,
  Phone,
  TrendingUp,
  X,
} from "lucide-react";
import { SITE_CONFIG } from "../config/site";
import type { DatasetMeta } from "../types/api";

interface LayoutProps {
  children: ReactNode;
  activeDataset?: DatasetMeta;
}

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/forecast", label: "Demand Forecast", icon: TrendingUp },
  { to: "/analytics", label: "Sales Analytics", icon: BarChart3 },
  { to: "/inventory", label: "Inventory Insights", icon: Boxes },
  { to: "/datasets", label: "Dataset Management", icon: Database },
  { to: "/models", label: "Model Performance", icon: Activity },
  { to: "/about", label: "About", icon: Info },
];

export function Layout({ children, activeDataset }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const currentNav = NAV_ITEMS.find((n) => n.to === location.pathname) ?? NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shadow-lg shadow-brand-500/30">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">
              {SITE_CONFIG.appName}
            </p>
            <p className="text-[11px] font-medium text-slate-400">
              Retail Demand AI
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-brand-500/20 text-white ring-1 ring-brand-500/40"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="rounded-lg bg-navy-800/90 p-3 text-xs">
          <p className="font-semibold text-slate-200">Active Dataset</p>
          {activeDataset ? (
            <>
              <p className="mt-1 truncate text-slate-300" title={activeDataset.name}>
                {activeDataset.name}
              </p>
              <p className="mt-1 font-mono text-[11px] text-indigo-300">
                {activeDataset.row_count.toLocaleString()} rows · {activeDataset.product_count} SKUs
              </p>
            </>
          ) : (
            <p className="mt-1 text-slate-400">Checking dataset status...</p>
          )}
        </div>
        <p className="mt-3 text-center text-[11px] text-slate-400">
          {SITE_CONFIG.developer.attributedLine}
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3.5 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                {currentNav.label}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                {SITE_CONFIG.appTagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {activeDataset && (
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 md:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {activeDataset.date_min} to {activeDataset.date_max}
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              v{SITE_CONFIG.version}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl animate-fade-in">{children}</div>
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-800">
                {SITE_CONFIG.appName} · {SITE_CONFIG.developer.attributedLine}
              </p>
              <p className="text-xs text-slate-500">
                {SITE_CONFIG.legal.dataDisclaimer}
              </p>
              <p className="text-xs text-slate-400">
                {SITE_CONFIG.legal.copyright}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <a
                href={SITE_CONFIG.developer.emailHref}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 font-medium text-slate-700 transition hover:border-brand-500 hover:text-brand-600"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>{SITE_CONFIG.developer.email}</span>
              </a>
              <a
                href={SITE_CONFIG.developer.mobileHref}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 font-medium text-slate-700 transition hover:border-brand-500 hover:text-brand-600"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>{SITE_CONFIG.developer.mobile}</span>
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
