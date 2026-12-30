import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { apiFetch } from "./config/api";
import { AboutPage } from "./pages/AboutPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DatasetManagementPage } from "./pages/DatasetManagementPage";
import { DemandForecastPage } from "./pages/DemandForecastPage";
import { HomePage } from "./pages/HomePage";
import { InventoryInsightsPage } from "./pages/InventoryInsightsPage";
import { ModelPerformancePage } from "./pages/ModelPerformancePage";
import { SalesAnalyticsPage } from "./pages/SalesAnalyticsPage";
import type { DatabaseProvider, FiltersResponse, HealthResponse } from "./types/api";

export function AppContent() {
  const [filters, setFilters] = useState<FiltersResponse | null>(null);
  const [databaseProvider, setDatabaseProvider] = useState<DatabaseProvider | null>(null);

  const refreshFilters = useCallback(async () => {
    try {
      const res = await apiFetch<FiltersResponse>("/api/filters");
      setFilters(res);
    } catch {
      setFilters(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [filtersRes, healthRes] = await Promise.allSettled([
        apiFetch<FiltersResponse>("/api/filters"),
        apiFetch<HealthResponse>("/api/health"),
      ]);
      if (!active) return;
      setFilters(filtersRes.status === "fulfilled" ? filtersRes.value : null);
      if (healthRes.status === "fulfilled" && healthRes.value.database) {
        setDatabaseProvider(healthRes.value.database);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <Layout activeDataset={filters?.active_dataset}>
      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              activeDataset={filters?.active_dataset}
              databaseProvider={databaseProvider}
            />
          }
        />
        <Route
          path="/dashboard"
          element={<DashboardPage databaseProvider={databaseProvider} />}
        />
        <Route path="/forecast" element={<DemandForecastPage filters={filters} />} />
        <Route path="/analytics" element={<SalesAnalyticsPage filters={filters} />} />
        <Route path="/inventory" element={<InventoryInsightsPage />} />
        <Route
          path="/datasets"
          element={
            <DatasetManagementPage
              onDatasetChanged={refreshFilters}
              databaseProvider={databaseProvider}
            />
          }
        />
        <Route path="/models" element={<ModelPerformancePage filters={filters} />} />
        <Route
          path="/about"
          element={<AboutPage databaseProvider={databaseProvider} />}
        />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
