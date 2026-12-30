export type DatabaseProvider = "postgresql" | "sqlite";

export interface HealthResponse {
  status: string;
  service: string;
  database?: DatabaseProvider;
  prophet_available: boolean;
  active_dataset: string | null;
}

export interface DatasetMeta {
  id: number;
  name: string;
  source_type: string;
  row_count: number;
  date_min: string;
  date_max: string;
  product_count: number;
  category_count: number;
  missing_strategy: string;
  missing_values_handled: number;
  is_active: number;
  created_at: string;
}

export interface ProductOption {
  product_id: string;
  product_name: string;
  category: string;
}

export interface FiltersResponse {
  has_data: boolean;
  active_dataset?: DatasetMeta;
  categories: string[];
  products: ProductOption[];
}

export interface ActivityItem {
  id: number;
  event_type: string;
  title: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ModelInfo {
  model_key: string;
  model_name: string;
  family: string;
  description: string;
  prophet_available: boolean;
  fallback_notice: string | null;
}

export interface ModelMetrics {
  mae: number;
  rmse: number;
  mape: number | null;
}

export interface ActualVsPredictedPoint {
  date: string;
  actual: number;
  predicted: number;
}

export interface DashboardResponse {
  has_data: boolean;
  date_range?: {
    start: string;
    end: string;
    days: number;
  };
  kpis?: {
    total_revenue: number;
    total_units_sold: number;
    avg_daily_sales_units: number;
    avg_daily_revenue: number;
    forecasted_demand_30d_units: number;
    forecasted_demand_30d_revenue: number;
    sales_growth_pct: number;
  };
  forecast_model?: ModelInfo;
  forecast_metrics?: ModelMetrics;
  revenue_trend?: Array<{
    period: string;
    label: string;
    revenue: number;
    units: number;
  }>;
  actual_vs_predicted?: ActualVsPredictedPoint[];
  top_products?: Array<{
    product_id: string;
    product_name: string;
    category: string;
    units_sold: number;
    revenue: number;
    avg_price: number;
  }>;
  category_performance?: Array<{
    category: string;
    units_sold: number;
    revenue: number;
    share_pct: number;
    product_count: number;
  }>;
  recent_activity?: ActivityItem[];
}

export interface ForecastPoint {
  date: string;
  predicted_units: number;
  lower_ci: number;
  upper_ci: number;
  predicted_revenue: number;
}

export interface ModelBenchmark {
  model_key: string;
  model_name: string;
  family: string;
  description: string;
  mae: number;
  rmse: number;
  mape: number | null;
  is_selected: boolean;
  test_predictions: ActualVsPredictedPoint[];
}

export interface ForecastResponse {
  scope: {
    product_id: string;
    category: string;
    horizon_days: number;
    observations_total: number;
    train_observations: number;
    test_observations: number;
    missing_dates_filled: number;
    train_range: string;
    test_range: string;
  };
  model: ModelInfo;
  metrics: ModelMetrics;
  summary: {
    total_predicted_units: number;
    estimated_predicted_revenue: number;
    avg_daily_predicted_units: number;
    trailing_avg_daily_units: number;
    projected_change_pct: number;
    peak_demand_day: ForecastPoint;
    lowest_demand_day: ForecastPoint;
  };
  historical: Array<{
    date: string;
    actual_units: number;
    actual_revenue: number;
  }>;
  test_comparison: ActualVsPredictedPoint[];
  forecast: ForecastPoint[];
  model_benchmarks: ModelBenchmark[];
}

export interface AnalyticsResponse {
  has_data: boolean;
  empty_filter?: boolean;
  granularity?: "daily" | "weekly" | "monthly";
  summary?: {
    total_revenue: number;
    total_units: number;
    avg_daily_revenue: number;
    avg_daily_units: number;
    revenue_growth_30d_pct: number;
    units_growth_30d_pct: number;
    peak_period: {
      date: string;
      label: string;
      revenue: number;
      units: number;
      growth_pct: number;
    } | null;
  };
  time_series?: Array<{
    date: string;
    label: string;
    revenue: number;
    units: number;
    growth_pct: number;
  }>;
  product_performance?: Array<{
    product_id: string;
    product_name: string;
    category: string;
    units_sold: number;
    revenue: number;
    avg_unit_price: number;
    revenue_share_pct: number;
    growth_30d_pct: number;
  }>;
  category_performance?: Array<{
    category: string;
    units_sold: number;
    revenue: number;
    revenue_share_pct: number;
    product_count: number;
  }>;
  day_of_week_seasonality?: Array<{
    day: string;
    avg_units: number;
    avg_revenue: number;
  }>;
  monthly_seasonality?: Array<{
    month: string;
    avg_daily_units: number;
    avg_daily_revenue: number;
  }>;
}

export interface InventoryItem {
  product_id: string;
  product_name: string;
  category: string;
  unit_price: number;
  current_stock: number;
  avg_daily_forecast: number;
  forecast_period_demand: number;
  safety_stock: number;
  reorder_point: number;
  estimated_requirement: number;
  days_of_cover: number;
  status: "stockout_risk" | "overstock" | "healthy";
  recommended_replenishment_qty: number;
  estimated_replenishment_value: number;
  model_used: string;
}

export interface InventoryResponse {
  has_data: boolean;
  as_of_date?: string;
  summary?: {
    total_skus: number;
    stockout_warnings: number;
    overstock_warnings: number;
    healthy_skus: number;
    total_recommended_replenishment_units: number;
    total_estimated_replenishment_value: number;
  };
  assumptions?: {
    lead_time_days: number;
    safety_stock_days: number;
    review_period_days: number;
    overstock_threshold_days: number;
    formulas: string[];
    note: string;
  };
  items?: InventoryItem[];
}

export interface ModelPerformanceResponse {
  has_data: boolean;
  scope?: ForecastResponse["scope"];
  selected_model?: ModelInfo;
  metrics?: ModelMetrics;
  benchmarks?: ModelBenchmark[];
  methodology?: {
    split_strategy: string;
    leakage_prevention: string;
    missing_dates_policy: string;
    metric_definitions: Record<string, string>;
  };
}

export interface DatasetsListResponse {
  active_dataset: DatasetMeta | null;
  datasets: DatasetMeta[];
  sample_available: boolean;
}

export interface DatasetPreviewRow {
  date: string;
  product_id: string;
  product_name: string;
  category: string;
  units_sold: number;
  unit_price: number;
  revenue: number;
  store_id: string;
  inventory_level: number;
}

export interface DatasetPreviewResponse {
  has_data: boolean;
  dataset?: DatasetMeta;
  total_rows?: number;
  preview_count?: number;
  rows: DatasetPreviewRow[];
}

export interface UploadResponse {
  message: string;
  dataset: DatasetMeta;
  validation: {
    total_input_rows: number;
    valid_rows: number;
    missing_values_detected: number;
    missing_values_handled: number;
    missing_by_column?: Record<string, number>;
    warnings: string[];
  };
}
