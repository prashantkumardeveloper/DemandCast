import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Database,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import { ErrorBanner, LoadingState } from "../components/StatusStates";
import { apiFetch, ApiError } from "../config/api";
import type {
  DatabaseProvider,
  DatasetPreviewResponse,
  DatasetsListResponse,
  UploadResponse,
} from "../types/api";
import { getDatabaseLabels } from "../utils/database";
import { formatCurrency, formatNumber } from "../utils/format";

export function DatasetManagementPage({
  onDatasetChanged,
  databaseProvider,
}: {
  onDatasetChanged: () => void;
  databaseProvider?: DatabaseProvider | null;
}) {
  const dbLabels = getDatabaseLabels(databaseProvider);
  const [datasetsInfo, setDatasetsInfo] = useState<DatasetsListResponse | null>(null);
  const [preview, setPreview] = useState<DatasetPreviewResponse | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [missingStrategy, setMissingStrategy] = useState<"impute" | "drop" | "zero">("impute");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; details?: string[] } | null>(null);
  const [uploadReport, setUploadReport] = useState<UploadResponse | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dsRes, prevRes] = await Promise.all([
        apiFetch<DatasetsListResponse>("/api/datasets"),
        apiFetch<DatasetPreviewResponse>("/api/datasets/preview?limit=30"),
      ]);
      setDatasetsInfo(dsRes);
      setPreview(prevRes);
    } catch (err) {
      setError({
        message: err instanceof ApiError ? err.message : "Failed to load dataset metadata.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError({ message: "Please select a .csv file to upload." });
      return;
    }
    setSubmitting(true);
    setError(null);
    setUploadReport(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("missing_strategy", missingStrategy);

      const res = await apiFetch<UploadResponse>("/api/datasets/upload", {
        method: "POST",
        body: formData,
      });
      setUploadReport(res);
      setSelectedFile(null);
      await fetchAll();
      onDatasetChanged();
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ message: err.message, details: err.details });
      } else {
        setError({ message: "Upload failed due to an unexpected error." });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadSample = async () => {
    setSubmitting(true);
    setError(null);
    setUploadReport(null);
    try {
      const res = await apiFetch<UploadResponse>("/api/datasets/load-sample", {
        method: "POST",
      });
      setUploadReport(res);
      await fetchAll();
      onDatasetChanged();
    } catch (err) {
      setError({
        message: err instanceof ApiError ? err.message : "Failed to load sample dataset.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivate = async (id: number) => {
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch(`/api/datasets/${id}/activate`, { method: "POST" });
      await fetchAll();
      onDatasetChanged();
    } catch (err) {
      setError({
        message: err instanceof ApiError ? err.message : "Failed to activate dataset.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <LoadingState
        label={`Loading ${dbLabels.providerName} dataset registry and preview...`}
      />
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <ErrorBanner
          message={error.message}
          details={error.details}
          onRetry={() => setError(null)}
        />
      )}

      {uploadReport && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="space-y-1">
              <p className="font-semibold">{uploadReport.message}</p>
              <p className="text-xs text-emerald-800">
                Input rows: {uploadReport.validation.total_input_rows.toLocaleString()} · Valid
                rows persisted: {uploadReport.validation.valid_rows.toLocaleString()} · Missing
                values handled: {uploadReport.validation.missing_values_handled}
              </p>
              {uploadReport.validation.warnings.map((w, i) => (
                <p key={i} className="text-xs text-amber-800">
                  Note: {w}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Upload & Sample Loader */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleUpload}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
        >
          <div className="flex items-center gap-2.5">
            <Upload className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-semibold text-slate-900">Upload Retail Sales CSV</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Required columns: Date, Product ID, Product Name, Category, Units Sold, Unit Price,
            Revenue, Store ID, Inventory Level.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="csv-file-input"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Select CSV File
              </label>
              <input
                id="csv-file-input"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-brand-700"
              />
            </div>

            <div>
              <label
                htmlFor="missing-strategy"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Missing Value Strategy
              </label>
              <select
                id="missing-strategy"
                value={missingStrategy}
                onChange={(e) =>
                  setMissingStrategy(e.target.value as "impute" | "drop" | "zero")
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="impute">Smart Impute (Product median / forward-fill)</option>
                <option value="drop">Drop Rows with Missing Values</option>
                <option value="zero">Zero-Fill Numeric Missing Values</option>
              </select>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{submitting ? "Processing..." : "Validate & Upload CSV"}</span>
            </button>

            <button
              type="button"
              disabled={submitting || !datasetsInfo?.sample_available}
              onClick={handleLoadSample}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Load Synthetic Sample Dataset</span>
            </button>
          </div>
        </form>

        {/* Active Dataset & History */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Stored Datasets</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {dbLabels.snapshotDescription}
          </p>

          <div className="mt-4 max-h-60 space-y-2.5 overflow-y-auto">
            {(datasetsInfo?.datasets ?? []).map((ds) => (
              <div
                key={ds.id}
                className={`rounded-lg border p-3 text-xs ${
                  ds.is_active
                    ? "border-brand-500 bg-indigo-50/50"
                    : "border-slate-200 bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold text-slate-900" title={ds.name}>
                    {ds.name}
                  </p>
                  {ds.is_active ? (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleActivate(ds.id)}
                      className="shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-600 ring-1 ring-slate-300 hover:bg-slate-100"
                    >
                      Activate
                    </button>
                  )}
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-600">
                  {ds.row_count.toLocaleString()} rows · {ds.product_count} SKUs · {ds.date_min} →{" "}
                  {ds.date_max}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Preview Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Active Dataset Preview (Latest {preview?.preview_count ?? 0} of{" "}
              {(preview?.total_rows ?? 0).toLocaleString()} rows)
            </h2>
            <p className="text-xs text-slate-500">
              Normalized schema ready for time-series resampling and model evaluation
            </p>
          </div>
        </div>

        <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">SKU</th>
                <th className="px-4 py-3 text-left">Product</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-left">Store</th>
                <th className="px-4 py-3 text-right">Units</th>
                <th className="px-4 py-3 text-right">Unit Price</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Inventory</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {(preview?.rows ?? []).map((row, idx) => (
                <tr key={`${row.date}-${row.product_id}-${row.store_id}-${idx}`} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-slate-700">
                    {row.date}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-slate-500">
                    {row.product_id}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 font-medium text-slate-900">
                    {row.product_name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-slate-600">{row.category}</td>
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-slate-600">
                    {row.store_id}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-right font-mono text-slate-900">
                    {formatNumber(row.units_sold)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-right font-mono text-slate-700">
                    {formatCurrency(row.unit_price)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-right font-mono font-semibold text-slate-900">
                    {formatCurrency(row.revenue)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-right font-mono text-slate-700">
                    {formatNumber(row.inventory_level)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
