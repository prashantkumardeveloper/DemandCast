import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContactSupportSection } from "../components/ContactSupportSection";
import { SITE_CONFIG } from "../config/site";
import { AboutPage } from "../pages/AboutPage";
import { DashboardPage } from "../pages/DashboardPage";
import { DatasetManagementPage } from "../pages/DatasetManagementPage";
import { DemandForecastPage } from "../pages/DemandForecastPage";
import { HomePage } from "../pages/HomePage";
import { InventoryInsightsPage } from "../pages/InventoryInsightsPage";
import { ModelPerformancePage } from "../pages/ModelPerformancePage";
import type {
  DashboardResponse,
  DatasetPreviewResponse,
  DatasetsListResponse,
  FiltersResponse,
  ForecastResponse,
  InventoryResponse,
  ModelPerformanceResponse,
} from "../types/api";

const MOCK_FILTERS: FiltersResponse = {
  has_data: true,
  active_dataset: {
    id: 1,
    name: "retail_sales_sample.csv",
    source_type: "sample",
    row_count: 26280,
    date_min: "2024-12-01",
    date_max: "2026-11-29",
    product_count: 12,
    category_count: 4,
    missing_strategy: "impute",
    missing_values_handled: 0,
    is_active: 1,
    created_at: "2026-12-04T12:00:00+00:00",
  },
  categories: ["Electronics", "Apparel"],
  products: [
    {
      product_id: "SKU-EL-101",
      product_name: "Wireless Noise-Canceling Headphones",
      category: "Electronics",
    },
    {
      product_id: "SKU-AP-201",
      product_name: "Classic Merino Wool Crewneck",
      category: "Apparel",
    },
  ],
};

const MOCK_DASHBOARD: DashboardResponse = {
  has_data: true,
  date_range: { start: "2024-12-01", end: "2026-11-29", days: 730 },
  kpis: {
    total_revenue: 1250000,
    total_units_sold: 15400,
    avg_daily_sales_units: 21.1,
    avg_daily_revenue: 1712.33,
    forecasted_demand_30d_units: 680,
    forecasted_demand_30d_revenue: 55200,
    sales_growth_pct: 8.4,
  },
  forecast_model: {
    model_key: "holtwinters",
    model_name: "Holt-Winters Exponential Smoothing",
    family: "Statsmodels State-Space",
    description: "Triple exponential smoothing.",
    prophet_available: false,
    fallback_notice: null,
  },
  forecast_metrics: { mae: 4.2, rmse: 5.5, mape: 6.8 },
  revenue_trend: [
    { period: "2026-10", label: "Oct 2026", revenue: 95000, units: 1100 },
    { period: "2026-11", label: "Nov 2026", revenue: 112000, units: 1320 },
  ],
  actual_vs_predicted: [
    { date: "2026-11-28", actual: 24, predicted: 23.5 },
    { date: "2026-11-29", actual: 26, predicted: 25.1 },
  ],
  top_products: [
    {
      product_id: "SKU-EL-101",
      product_name: "Wireless Noise-Canceling Headphones",
      category: "Electronics",
      units_sold: 4200,
      revenue: 797958,
      avg_price: 189.99,
    },
  ],
  category_performance: [
    {
      category: "Electronics",
      units_sold: 8000,
      revenue: 850000,
      share_pct: 68,
      product_count: 3,
    },
  ],
  recent_activity: [
    {
      id: 1,
      event_type: "dataset_loaded",
      title: "Sample Dataset Loaded",
      description: "Loaded 26,280 synthetic rows.",
      metadata: {},
      created_at: "2026-12-04T12:00:00",
    },
  ],
};

const MOCK_FORECAST: ForecastResponse = {
  scope: {
    product_id: "ALL",
    category: "ALL",
    horizon_days: 30,
    observations_total: 730,
    train_observations: 700,
    test_observations: 30,
    missing_dates_filled: 0,
    train_range: "2024-12-01 to 2026-10-30",
    test_range: "2026-10-31 to 2026-11-29",
  },
  model: {
    model_key: "holtwinters",
    model_name: "Holt-Winters Exponential Smoothing",
    family: "Statsmodels State-Space",
    description: "Triple exponential smoothing.",
    prophet_available: false,
    fallback_notice: null,
  },
  metrics: { mae: 4.1, rmse: 5.2, mape: 6.4 },
  summary: {
    total_predicted_units: 720,
    estimated_predicted_revenue: 60000,
    avg_daily_predicted_units: 24,
    trailing_avg_daily_units: 22,
    projected_change_pct: 9.09,
    peak_demand_day: {
      date: "2026-12-12",
      predicted_units: 31,
      lower_ci: 25,
      upper_ci: 37,
      predicted_revenue: 2580,
    },
    lowest_demand_day: {
      date: "2026-12-01",
      predicted_units: 19,
      lower_ci: 14,
      upper_ci: 24,
      predicted_revenue: 1580,
    },
  },
  historical: [{ date: "2026-11-29", actual_units: 24, actual_revenue: 2000 }],
  test_comparison: [{ date: "2026-11-29", actual: 24, predicted: 23.5 }],
  forecast: [
    {
      date: "2026-11-30",
      predicted_units: 24,
      lower_ci: 18,
      upper_ci: 30,
      predicted_revenue: 2000,
    },
  ],
  model_benchmarks: [],
};

const MOCK_INVENTORY: InventoryResponse = {
  has_data: true,
  as_of_date: "2026-11-29",
  summary: {
    total_skus: 2,
    stockout_warnings: 1,
    overstock_warnings: 1,
    healthy_skus: 0,
    total_recommended_replenishment_units: 310,
    total_estimated_replenishment_value: 27590,
  },
  assumptions: {
    lead_time_days: 7,
    safety_stock_days: 5,
    review_period_days: 30,
    overstock_threshold_days: 45,
    formulas: ["Safety Stock = Avg Daily Forecast * safety_stock_days."],
    note: "Synthetic retail simulation inventory snapshot.",
  },
  items: [
    {
      product_id: "SKU-HK-301",
      product_name: "Precision Pour-Over Kettle",
      category: "Home & Kitchen",
      unit_price: 89,
      current_stock: 40,
      avg_daily_forecast: 10,
      forecast_period_demand: 300,
      safety_stock: 50,
      reorder_point: 120,
      estimated_requirement: 350,
      days_of_cover: 4,
      status: "stockout_risk",
      recommended_replenishment_qty: 310,
      estimated_replenishment_value: 27590,
      model_used: "Holt-Winters Exponential Smoothing",
    },
    {
      product_id: "SKU-AP-201",
      product_name: "Classic Merino Wool Crewneck",
      category: "Apparel",
      unit_price: 78,
      current_stock: 1100,
      avg_daily_forecast: 12,
      forecast_period_demand: 360,
      safety_stock: 60,
      reorder_point: 144,
      estimated_requirement: 420,
      days_of_cover: 91.7,
      status: "overstock",
      recommended_replenishment_qty: 0,
      estimated_replenishment_value: 0,
      model_used: "Holt-Winters Exponential Smoothing",
    },
  ],
};

const MOCK_MODEL_PERF: ModelPerformanceResponse = {
  has_data: true,
  scope: MOCK_FORECAST.scope,
  selected_model: MOCK_FORECAST.model,
  metrics: { mae: 4.1, rmse: 5.2, mape: 6.4 },
  benchmarks: [
    {
      model_key: "holtwinters",
      model_name: "Holt-Winters Exponential Smoothing",
      family: "Statsmodels State-Space",
      description: "Triple exponential smoothing.",
      mae: 4.1,
      rmse: 5.2,
      mape: 6.4,
      is_selected: true,
      test_predictions: [{ date: "2026-11-29", actual: 24, predicted: 23.5 }],
    },
  ],
  methodology: {
    split_strategy: "Strict chronological holdout split.",
    leakage_prevention: "Features computed on training slice only.",
    missing_dates_policy: "Continuous daily calendar reindex.",
    metric_definitions: { MAE: "Mean Absolute Error" },
  },
};

describe("DemandCast Branding & Pages", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders centralized developer branding and contact links", () => {
    render(<ContactSupportSection />);
    expect(screen.getByText(SITE_CONFIG.developer.attributedLine)).toBeInTheDocument();

    const emailLink = screen.getByRole("link", {
      name: new RegExp(SITE_CONFIG.developer.email, "i"),
    });
    expect(emailLink).toHaveAttribute("href", SITE_CONFIG.developer.emailHref);

    const telLink = screen.getByRole("link", {
      name: new RegExp(SITE_CONFIG.developer.mobile.replace("+", "\\+"), "i"),
    });
    expect(telLink).toHaveAttribute("href", SITE_CONFIG.developer.mobileHref);
  });

  it("renders HomePage with platform modules and synthetic data notice", () => {
    render(
      <MemoryRouter>
        <HomePage activeDataset={MOCK_FILTERS.active_dataset} />
      </MemoryRouter>
    );
    expect(
      screen.getByText(/Turn Retail History into Actionable Demand Intelligence/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Data Transparency Notice/i)).toBeInTheDocument();
    expect(screen.getByText(SITE_CONFIG.developer.attributedLine)).toBeInTheDocument();
  });

  it("renders AboutPage with tech stack and contact support", () => {
    render(<AboutPage />);
    expect(screen.getByText(/About DemandCast/i)).toBeInTheDocument();
    expect(screen.getByText(/Zero-Leakage Forecasting/i)).toBeInTheDocument();
    expect(screen.getByText(SITE_CONFIG.developer.email)).toBeInTheDocument();
  });

  it("renders DashboardPage KPIs from API response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => MOCK_DASHBOARD,
    } as Response);

    render(
      <MemoryRouter>
        <DashboardPage databaseProvider="postgresql" />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("$1,250,000")).toBeInTheDocument();
    });
    expect(screen.getByText("15,400")).toBeInTheDocument();
    expect(screen.getByText(/Wireless Noise-Canceling Headphones/i)).toBeInTheDocument();
    expect(screen.getByText("Audit trail persisted in PostgreSQL")).toBeInTheDocument();
  });

  it("renders dynamic SQLite and fallback database labels on DashboardPage and DatasetManagementPage", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/dashboard")) {
        return { ok: true, json: async () => MOCK_DASHBOARD } as Response;
      }
      if (url.includes("/api/datasets/preview")) {
        return {
          ok: true,
          json: async () => ({ has_data: true, total_rows: 1, preview_count: 1, rows: [] }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ active_dataset: null, datasets: [], sample_available: true }),
      } as Response;
    });

    const { unmount } = render(
      <MemoryRouter>
        <DashboardPage databaseProvider="sqlite" />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText("Audit trail persisted in SQLite")).toBeInTheDocument();
    });
    unmount();

    const { unmount: unmountFallback } = render(
      <MemoryRouter>
        <DashboardPage databaseProvider={null} />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText("Audit trail persisted in active database")).toBeInTheDocument();
    });
    unmountFallback();

    render(
      <DatasetManagementPage onDatasetChanged={vi.fn()} databaseProvider="postgresql" />
    );
    await waitFor(() => {
      expect(
        screen.getByText("Persisted in PostgreSQL. Switch active snapshot anytime.")
      ).toBeInTheDocument();
    });
  });

  it("updates DemandForecastPage when user selects a different horizon", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => MOCK_FORECAST,
    } as Response);

    render(<DemandForecastPage filters={MOCK_FILTERS} />);

    await waitFor(() => {
      expect(screen.getByText(/Daily Predicted Sales Schedule/i)).toBeInTheDocument();
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "60d" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
    const lastCallBody = JSON.parse(String(fetchSpy.mock.calls[1][1]?.body));
    expect(lastCallBody.horizon).toBe(60);
  });

  it("renders InventoryInsightsPage stockout and overstock warnings with assumptions", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => MOCK_INVENTORY,
    } as Response);

    render(<InventoryInsightsPage />);

    await waitFor(() => {
      expect(screen.getByText("Precision Pour-Over Kettle")).toBeInTheDocument();
    });
    expect(screen.getByText("Stockout Risk")).toBeInTheDocument();
    expect(screen.getByText("Overstock")).toBeInTheDocument();
    expect(screen.getByText(/Inventory Calculation Assumptions/i)).toBeInTheDocument();
  });

  it("renders DatasetManagementPage and validates missing file submission", async () => {
    const listResp: DatasetsListResponse = {
      active_dataset: MOCK_FILTERS.active_dataset ?? null,
      datasets: MOCK_FILTERS.active_dataset ? [MOCK_FILTERS.active_dataset] : [],
      sample_available: true,
    };
    const prevResp: DatasetPreviewResponse = {
      has_data: true,
      total_rows: 26280,
      preview_count: 1,
      rows: [
        {
          date: "2026-11-29",
          product_id: "SKU-EL-101",
          product_name: "Wireless Noise-Canceling Headphones",
          category: "Electronics",
          units_sold: 14,
          unit_price: 189.99,
          revenue: 2659.86,
          store_id: "STR-01",
          inventory_level: 85,
        },
      ],
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/datasets/preview")) {
        return { ok: true, json: async () => prevResp } as Response;
      }
      return { ok: true, json: async () => listResp } as Response;
    });

    render(<DatasetManagementPage onDatasetChanged={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Upload Retail Sales CSV/i)).toBeInTheDocument();
    });
    expect(screen.getByText("Wireless Noise-Canceling Headphones")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /Validate & Upload CSV/i }));
    expect(screen.getByText(/Please select a \.csv file to upload\./i)).toBeInTheDocument();
  });

  it("renders ModelPerformancePage benchmark leaderboard and methodology", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => MOCK_MODEL_PERF,
    } as Response);

    render(<ModelPerformancePage filters={MOCK_FILTERS} />);

    await waitFor(() => {
      expect(screen.getByText(/Model Benchmark Leaderboard/i)).toBeInTheDocument();
    });
    expect(screen.getByText("Selected Best")).toBeInTheDocument();
    expect(screen.getByText(/Strict chronological holdout split/i)).toBeInTheDocument();
  });
});
