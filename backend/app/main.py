"""FastAPI entrypoint for DemandCast Retail Sales & Demand Forecasting Platform."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.analytics import (
    Granularity,
    build_analytics_payload,
    build_dashboard_payload,
    build_inventory_payload,
)
from app.config import CORS_ORIGINS, SAMPLE_DATASET_PATH
from app.database import (
    activate_dataset,
    get_active_dataset_meta,
    get_recent_activity,
    init_db,
    is_postgres,
    list_datasets,
    load_active_sales_df,
    log_activity,
    save_dataset,
)
from app.forecasting import (
    PROPHET_AVAILABLE,
    ModelPreference,
    generate_forecast,
)
from app.validation import (
    DatasetValidationError,
    MissingStrategy,
    validate_and_clean_csv,
)


def _ensure_sample_loaded_if_empty() -> None:
    init_db()
    if get_active_dataset_meta() is not None:
        return
    if not SAMPLE_DATASET_PATH.exists():
        return
    raw = SAMPLE_DATASET_PATH.read_bytes()
    report = validate_and_clean_csv(raw, missing_strategy="impute")
    meta = save_dataset(
        df=report.dataframe,
        name="retail_sales_sample.csv (Synthetic Sample)",
        source_type="sample",
        missing_strategy="impute",
        missing_values_handled=report.missing_values_handled,
    )
    log_activity(
        event_type="dataset_loaded",
        title="Loaded Built-in Synthetic Sample Dataset",
        description=(
            f"Initialized SQLite store with {meta['row_count']:,} synthetic retail sales rows "
            f"covering {meta['date_min']} to {meta['date_max']}."
        ),
        metadata={"dataset_id": meta["id"], "rows": meta["row_count"]},
    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    _ensure_sample_loaded_if_empty()
    yield


app = FastAPI(
    title="DemandCast API",
    description="AI-Powered Retail Sales Analytics & Time-Series Demand Forecasting API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ForecastRequest(BaseModel):
    product_id: str = Field(default="ALL")
    category: str = Field(default="ALL")
    horizon: Literal[7, 14, 30, 60, 90] = Field(default=30)
    model_preference: ModelPreference = Field(default="auto")


def _load_sales_or_init():
    _ensure_sample_loaded_if_empty()
    return load_active_sales_df()


@app.get("/")
def root() -> dict:
    return {
        "service": "DemandCast API",
        "status": "ok",
        "health": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/health")
def health_check() -> dict:
    _ensure_sample_loaded_if_empty()
    meta = get_active_dataset_meta()
    return {
        "status": "ok",
        "service": "DemandCast API",
        "database": "postgresql" if is_postgres() else "sqlite",
        "prophet_available": PROPHET_AVAILABLE,
        "active_dataset": meta["name"] if meta else None,
    }


@app.get("/api/filters")
def get_filters() -> dict:
    meta, df = _load_sales_or_init()
    if df.empty or meta is None:
        return {"has_data": False, "categories": [], "products": []}
    categories = sorted(df["category"].unique().tolist())
    prod_rows = (
        df[["product_id", "product_name", "category"]]
        .drop_duplicates()
        .sort_values(["category", "product_name"])
    )
    products = [
        {
            "product_id": r["product_id"],
            "product_name": r["product_name"],
            "category": r["category"],
        }
        for _, r in prod_rows.iterrows()
    ]
    return {
        "has_data": True,
        "active_dataset": meta,
        "categories": categories,
        "products": products,
    }


@app.get("/api/dashboard")
def get_dashboard() -> dict:
    _, df = _load_sales_or_init()
    activity = get_recent_activity(limit=10)
    return build_dashboard_payload(df, activity)


@app.post("/api/forecast")
def run_forecast(req: ForecastRequest) -> dict:
    _, df = _load_sales_or_init()
    if df.empty:
        raise HTTPException(status_code=404, detail="No active dataset loaded.")
    try:
        result = generate_forecast(
            df=df,
            horizon=req.horizon,
            product_id=req.product_id,
            category=req.category,
            model_preference=req.model_preference,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    scope_label = (
        req.product_id
        if req.product_id != "ALL"
        else (req.category if req.category != "ALL" else "All Products")
    )
    log_activity(
        event_type="forecast_run",
        title=f"{req.horizon}-Day Forecast Generated ({scope_label})",
        description=(
            f"Model: {result['model']['model_name']} | "
            f"Predicted: {result['summary']['total_predicted_units']:,.0f} units | "
            f"Test RMSE: {result['metrics']['rmse']}"
        ),
        metadata={
            "horizon": req.horizon,
            "product_id": req.product_id,
            "category": req.category,
            "model_key": result["model"]["model_key"],
        },
    )
    return result


@app.get("/api/analytics")
def get_analytics(
    granularity: Granularity = Query(default="monthly"),
    category: str = Query(default="ALL"),
    product_id: str = Query(default="ALL"),
) -> dict:
    _, df = _load_sales_or_init()
    return build_analytics_payload(
        df=df,
        granularity=granularity,
        category=category,
        product_id=product_id,
    )


@app.get("/api/inventory")
def get_inventory(
    lead_time_days: int = Query(default=7, ge=1, le=60),
    safety_days: int = Query(default=5, ge=0, le=30),
    review_period_days: int = Query(default=30, ge=7, le=90),
    overstock_days_threshold: int = Query(default=45, ge=15, le=180),
) -> dict:
    _, df = _load_sales_or_init()
    return build_inventory_payload(
        df=df,
        lead_time_days=lead_time_days,
        safety_days=safety_days,
        review_period_days=review_period_days,
        overstock_days_threshold=overstock_days_threshold,
    )


@app.get("/api/models/performance")
def get_model_performance(
    product_id: str = Query(default="ALL"),
    category: str = Query(default="ALL"),
) -> dict:
    _, df = _load_sales_or_init()
    if df.empty:
        return {"has_data": False}
    try:
        res = generate_forecast(
            df=df,
            horizon=30,
            product_id=product_id,
            category=category,
            model_preference="auto",
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {
        "has_data": True,
        "scope": res["scope"],
        "selected_model": res["model"],
        "metrics": res["metrics"],
        "benchmarks": res["model_benchmarks"],
        "methodology": {
            "split_strategy": "Strict chronological holdout split (no random shuffling).",
            "leakage_prevention": (
                "All preprocessing parameters, scaling, lag features, and statistical states are fit "
                "exclusively on the training slice. Multi-step ML forecasts roll predictions forward "
                "autoregressively without peeking at future test observations."
            ),
            "missing_dates_policy": (
                "Missing calendar dates between min and max observed dates are reindexed to a "
                "continuous daily frequency and zero-filled prior to splitting."
            ),
            "metric_definitions": {
                "MAE": "Mean Absolute Error — average absolute unit deviation on the out-of-sample test set.",
                "RMSE": "Root Mean Squared Error — penalizes larger forecast misses more heavily.",
                "MAPE": "Mean Absolute Percentage Error — computed across non-zero actual demand days.",
            },
        },
    }


@app.get("/api/datasets")
def get_datasets() -> dict:
    _ensure_sample_loaded_if_empty()
    datasets = list_datasets()
    active = get_active_dataset_meta()
    return {
        "active_dataset": active,
        "datasets": datasets,
        "sample_available": SAMPLE_DATASET_PATH.exists(),
    }


@app.get("/api/datasets/preview")
def preview_active_dataset(limit: int = Query(default=50, ge=5, le=250)) -> dict:
    meta, df = _load_sales_or_init()
    if meta is None or df.empty:
        return {"has_data": False, "rows": []}
    sample_rows = df.tail(limit).iloc[::-1].to_dict(orient="records")
    return {
        "has_data": True,
        "dataset": meta,
        "total_rows": len(df),
        "preview_count": len(sample_rows),
        "rows": sample_rows,
    }


@app.post("/api/datasets/load-sample")
def load_sample_dataset() -> dict:
    if not SAMPLE_DATASET_PATH.exists():
        raise HTTPException(
            status_code=404,
            detail="Built-in sample dataset file not found on server.",
        )
    raw = SAMPLE_DATASET_PATH.read_bytes()
    report = validate_and_clean_csv(raw, missing_strategy="impute")
    meta = save_dataset(
        df=report.dataframe,
        name="retail_sales_sample.csv (Synthetic Sample)",
        source_type="sample",
        missing_strategy="impute",
        missing_values_handled=report.missing_values_handled,
    )
    log_activity(
        event_type="dataset_loaded",
        title="Sample Dataset Reloaded",
        description=(
            f"Loaded {meta['row_count']:,} synthetic retail sales rows "
            f"({meta['date_min']} to {meta['date_max']})."
        ),
        metadata={"dataset_id": meta["id"]},
    )
    return {
        "message": "Synthetic sample dataset loaded successfully.",
        "dataset": meta,
        "validation": {
            "total_input_rows": report.total_input_rows,
            "valid_rows": report.valid_rows,
            "missing_values_detected": report.missing_values_detected,
            "missing_values_handled": report.missing_values_handled,
            "warnings": report.warnings,
        },
    }


@app.post("/api/datasets/upload")
async def upload_csv_dataset(
    file: UploadFile = File(...),
    missing_strategy: MissingStrategy = Form(default="impute"),
) -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Invalid file type. Please upload a .csv file.",
                "errors": ["Only CSV files (.csv) are supported."],
            },
        )
    raw = await file.read()
    try:
        report = validate_and_clean_csv(raw, missing_strategy=missing_strategy)
    except DatasetValidationError as exc:
        raise HTTPException(
            status_code=400,
            detail={"message": exc.message, "errors": exc.errors},
        ) from exc

    meta = save_dataset(
        df=report.dataframe,
        name=file.filename,
        source_type="upload",
        missing_strategy=missing_strategy,
        missing_values_handled=report.missing_values_handled,
    )
    log_activity(
        event_type="dataset_uploaded",
        title=f"Uploaded CSV: {file.filename}",
        description=(
            f"Validated {report.valid_rows:,} rows "
            f"(handled {report.missing_values_handled} missing value(s) via '{missing_strategy}')."
        ),
        metadata={"dataset_id": meta["id"], "filename": file.filename},
    )
    return {
        "message": f"Dataset '{file.filename}' validated and activated.",
        "dataset": meta,
        "validation": {
            "total_input_rows": report.total_input_rows,
            "valid_rows": report.valid_rows,
            "missing_values_detected": report.missing_values_detected,
            "missing_values_handled": report.missing_values_handled,
            "missing_by_column": report.missing_by_column,
            "warnings": report.warnings,
        },
    }


@app.post("/api/datasets/{dataset_id}/activate")
def set_active_dataset(dataset_id: int) -> dict:
    meta = activate_dataset(dataset_id)
    if meta is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    log_activity(
        event_type="dataset_activated",
        title=f"Switched Active Dataset to {meta['name']}",
        description=f"Dataset #{meta['id']} ({meta['row_count']:,} rows) set active.",
        metadata={"dataset_id": meta["id"]},
    )
    return {"message": "Active dataset updated.", "dataset": meta}
