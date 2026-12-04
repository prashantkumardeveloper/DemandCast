"""Time-series demand forecasting engine with strict train/test splitting and zero leakage."""

from __future__ import annotations

import warnings
from dataclasses import dataclass
from typing import Literal

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from statsmodels.tsa.holtwinters import ExponentialSmoothing, SimpleExpSmoothing

try:
    from prophet import Prophet  # type: ignore

    PROPHET_AVAILABLE = True
except Exception:
    Prophet = None  # type: ignore
    PROPHET_AVAILABLE = False


ModelPreference = Literal["auto", "prophet", "holtwinters", "ml_ridge", "baseline"]

MODEL_METADATA = {
    "prophet": {
        "name": "Prophet (Additive Time-Series)",
        "family": "Decomposable GAM",
        "description": (
            "Facebook/Meta Prophet decomposing trend, weekly seasonality, and yearly seasonality "
            "with native uncertainty intervals."
        ),
    },
    "holtwinters": {
        "name": "Holt-Winters Exponential Smoothing",
        "family": "Statsmodels State-Space",
        "description": (
            "Triple Exponential Smoothing capturing level, additive trend, and 7-day weekly "
            "retail seasonality."
        ),
    },
    "ml_ridge": {
        "name": "Seasonal Lag Ridge Regression",
        "family": "Scikit-learn Autoregressive ML",
        "description": (
            "L2-regularized regression using shifted autoregressive demand lags (t-1, t-7, t-14), "
            "rolling 7-day baseline, cyclical day-of-week/year harmonics, and linear trend."
        ),
    },
    "baseline": {
        "name": "Seasonal Naive Baseline",
        "family": "Reference Benchmark",
        "description": (
            "Repeats observed demand from the corresponding day in the trailing 7-day cycle "
            "(or trailing mean for short series)."
        ),
    },
}


@dataclass
class EvaluationMetrics:
    mae: float
    rmse: float
    mape: float | None


@dataclass
class ModelRunResult:
    model_key: str
    model_name: str
    test_predictions: np.ndarray
    metrics: EvaluationMetrics
    future_predictions: np.ndarray
    lower_ci: np.ndarray
    upper_ci: np.ndarray


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> EvaluationMetrics:
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)
    errors = y_true - y_pred
    mae = float(np.mean(np.abs(errors)))
    rmse = float(np.sqrt(np.mean(errors ** 2)))
    non_zero_mask = y_true > 0
    if np.any(non_zero_mask):
        mape = float(
            np.mean(np.abs(errors[non_zero_mask]) / y_true[non_zero_mask]) * 100.0
        )
    else:
        mape = None
    return EvaluationMetrics(
        mae=round(mae, 2),
        rmse=round(rmse, 2),
        mape=round(mape, 2) if mape is not None else None,
    )


def prepare_daily_series(
    df: pd.DataFrame,
    product_id: str | None = None,
    category: str | None = None,
) -> tuple[pd.Series, pd.Series, int]:
    """Filter, parse dates, sort chronologically, and fill missing calendar dates."""
    filtered = df.copy()
    if category and category != "ALL":
        filtered = filtered[filtered["category"] == category]
    if product_id and product_id != "ALL":
        filtered = filtered[filtered["product_id"] == product_id]

    if filtered.empty:
        return pd.Series(dtype=float), pd.Series(dtype=float), 0

    filtered["date"] = pd.to_datetime(filtered["date"])
    daily = (
        filtered.groupby("date", as_index=True)
        .agg({"units_sold": "sum", "revenue": "sum"})
        .sort_index()
    )

    full_idx = pd.date_range(start=daily.index.min(), end=daily.index.max(), freq="D")
    missing_dates_count = int(len(full_idx) - len(daily.index))
    daily = daily.reindex(full_idx, fill_value=0.0)
    daily.index.name = "date"
    return daily["units_sold"].astype(float), daily["revenue"].astype(float), missing_dates_count


def chronological_split(series: pd.Series) -> tuple[pd.Series, pd.Series]:
    """Split time-series strictly chronologically without shuffling or leakage."""
    n = len(series)
    if n < 6:
        raise ValueError(
            f"At least 6 daily observations are required for time-series forecasting (got {n})."
        )
    if n >= 60:
        test_size = min(30, max(14, int(round(n * 0.2))))
    elif n >= 21:
        test_size = max(7, int(round(n * 0.2)))
    else:
        test_size = max(2, int(round(n * 0.2)))

    test_size = min(test_size, n - 4)
    return series.iloc[:-test_size], series.iloc[-test_size:]


def _predict_baseline(train: pd.Series, steps: int) -> np.ndarray:
    values = train.to_numpy(dtype=float)
    if len(values) >= 7:
        cycle = values[-7:]
        preds = np.array([cycle[i % 7] for i in range(steps)], dtype=float)
    else:
        mean_val = float(np.mean(values)) if len(values) else 0.0
        preds = np.full(steps, mean_val, dtype=float)
    return np.clip(preds, 0.0, None)


def _predict_holtwinters(train: pd.Series, steps: int) -> np.ndarray:
    values = train.to_numpy(dtype=float)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        if len(values) >= 21 and np.std(values) > 1e-6:
            model = ExponentialSmoothing(
                values,
                trend="add",
                damped_trend=True,
                seasonal="add",
                seasonal_periods=7,
                initialization_method="estimated",
            )
            fit = model.fit(optimized=True)
            preds = fit.forecast(steps)
        elif len(values) >= 8 and np.std(values) > 1e-6:
            fit = SimpleExpSmoothing(values, initialization_method="estimated").fit(
                optimized=True
            )
            preds = fit.forecast(steps)
        else:
            preds = _predict_baseline(train, steps)
    return np.clip(np.asarray(preds, dtype=float), 0.0, None)


def _build_calendar_features(
    dt: pd.Timestamp,
    t_idx: int,
    history: list[float],
) -> list[float]:
    dow = dt.day_of_week
    doy = dt.day_of_year
    lag_1 = history[-1] if len(history) >= 1 else 0.0
    lag_7 = history[-7] if len(history) >= 7 else lag_1
    lag_14 = history[-14] if len(history) >= 14 else lag_7
    roll_7 = float(np.mean(history[-7:])) if len(history) >= 1 else 0.0
    return [
        float(t_idx),
        np.sin(2.0 * np.pi * dow / 7.0),
        np.cos(2.0 * np.pi * dow / 7.0),
        np.sin(2.0 * np.pi * doy / 365.25),
        np.cos(2.0 * np.pi * doy / 365.25),
        1.0 if dow >= 4 else 0.0,
        lag_1,
        lag_7,
        lag_14,
        roll_7,
    ]


def _predict_ml_ridge(train: pd.Series, steps: int) -> np.ndarray:
    values = train.to_numpy(dtype=float)
    dates = train.index
    n = len(values)
    if n < 18:
        return _predict_baseline(train, steps)

    start_idx = 14
    X_rows: list[list[float]] = []
    y_rows: list[float] = []
    hist_list = values.tolist()

    for i in range(start_idx, n):
        X_rows.append(_build_calendar_features(dates[i], i, hist_list[:i]))
        y_rows.append(hist_list[i])

    X = np.asarray(X_rows, dtype=float)
    y = np.asarray(y_rows, dtype=float)

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    reg = Ridge(alpha=5.0)
    reg.fit(X_scaled, y)

    # Autoregressive step-by-step prediction (zero future leakage)
    roll_history = hist_list.copy()
    last_date = dates[-1]
    preds: list[float] = []

    for h in range(1, steps + 1):
        fut_date = last_date + pd.Timedelta(days=h)
        feats = _build_calendar_features(fut_date, n - 1 + h, roll_history)
        pred_val = float(reg.predict(scaler.transform([feats]))[0])
        pred_val = max(0.0, pred_val)
        preds.append(pred_val)
        roll_history.append(pred_val)

    return np.asarray(preds, dtype=float)


def _predict_prophet(
    train: pd.Series, steps: int
) -> tuple[np.ndarray, np.ndarray | None, np.ndarray | None]:
    if not PROPHET_AVAILABLE or Prophet is None:
        raise RuntimeError("Prophet is not installed in this Python runtime.")

    df_p = pd.DataFrame({"ds": train.index, "y": train.to_numpy(dtype=float)})
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        model = Prophet(
            daily_seasonality=False,
            weekly_seasonality=True,
            yearly_seasonality=len(train) >= 365,
            interval_width=0.95,
        )
        model.fit(df_p)
        future = model.make_future_dataframe(periods=steps, freq="D", include_history=False)
        fcst = model.predict(future)

    yhat = np.clip(fcst["yhat"].to_numpy(dtype=float), 0.0, None)
    lower = np.clip(fcst["yhat_lower"].to_numpy(dtype=float), 0.0, None)
    upper = np.clip(fcst["yhat_upper"].to_numpy(dtype=float), 0.0, None)
    return yhat, lower, upper


def _confidence_bands(
    future_preds: np.ndarray,
    y_test: np.ndarray,
    y_test_pred: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    residuals = y_test - y_test_pred
    std = float(np.std(residuals, ddof=1)) if len(residuals) > 1 else float(np.std(y_test))
    if std < 1e-6:
        std = max(1.0, float(np.mean(future_preds)) * 0.08)

    horizons = np.arange(1, len(future_preds) + 1, dtype=float)
    half_width = 1.96 * std * np.sqrt(1.0 + horizons / 45.0)
    lower = np.clip(future_preds - half_width, 0.0, None)
    upper = np.clip(future_preds + half_width, 0.0, None)
    return lower, upper


def _run_single_model(
    model_key: str,
    train: pd.Series,
    test: pd.Series,
    full_series: pd.Series,
    horizon: int,
) -> ModelRunResult:
    test_len = len(test)
    if model_key == "baseline":
        test_pred = _predict_baseline(train, test_len)
        future_pred = _predict_baseline(full_series, horizon)
        lower, upper = _confidence_bands(future_pred, test.to_numpy(), test_pred)
    elif model_key == "holtwinters":
        test_pred = _predict_holtwinters(train, test_len)
        future_pred = _predict_holtwinters(full_series, horizon)
        lower, upper = _confidence_bands(future_pred, test.to_numpy(), test_pred)
    elif model_key == "ml_ridge":
        test_pred = _predict_ml_ridge(train, test_len)
        future_pred = _predict_ml_ridge(full_series, horizon)
        lower, upper = _confidence_bands(future_pred, test.to_numpy(), test_pred)
    elif model_key == "prophet":
        test_pred, _, _ = _predict_prophet(train, test_len)
        future_pred, p_low, p_high = _predict_prophet(full_series, horizon)
        if p_low is not None and p_high is not None:
            lower, upper = p_low, p_high
        else:
            lower, upper = _confidence_bands(future_pred, test.to_numpy(), test_pred)
    else:
        raise ValueError(f"Unsupported model key: {model_key}")

    metrics = compute_metrics(test.to_numpy(), test_pred)
    return ModelRunResult(
        model_key=model_key,
        model_name=MODEL_METADATA[model_key]["name"],
        test_predictions=test_pred,
        metrics=metrics,
        future_predictions=future_pred,
        lower_ci=lower,
        upper_ci=upper,
    )


def generate_forecast(
    df: pd.DataFrame,
    horizon: int = 30,
    product_id: str | None = None,
    category: str | None = None,
    model_preference: ModelPreference = "auto",
) -> dict:
    """Run full time-series forecasting pipeline and return structured results."""
    series, rev_series, missing_dates_filled = prepare_daily_series(
        df, product_id=product_id, category=category
    )
    if series.empty:
        raise ValueError("No matching sales records found for the selected filter.")

    train, test = chronological_split(series)

    candidate_keys = ["baseline", "holtwinters", "ml_ridge"]
    if PROPHET_AVAILABLE:
        candidate_keys.append("prophet")

    evaluated: dict[str, ModelRunResult] = {}
    fallback_notice: str | None = None

    for key in candidate_keys:
        try:
            evaluated[key] = _run_single_model(key, train, test, series, horizon)
        except Exception as exc:
            if model_preference == key:
                fallback_notice = (
                    f"Requested model '{key}' could not complete ({exc}); "
                    "fell back to best available statistical/ML model."
                )

    if model_preference == "prophet" and not PROPHET_AVAILABLE:
        fallback_notice = (
            "Prophet is not installed in the active Python environment; "
            "automatically selected the highest-accuracy Statsmodels/Scikit-learn model."
        )

    if model_preference in evaluated:
        selected = evaluated[model_preference]
    else:
        # Select lowest RMSE on the chronological test set (never evaluated on training data)
        selected = min(
            evaluated.values(),
            key=lambda m: (m.metrics.rmse, m.metrics.mae),
        )

    # Estimate average unit price from matching records for revenue projection
    filtered = df.copy()
    if category and category != "ALL":
        filtered = filtered[filtered["category"] == category]
    if product_id and product_id != "ALL":
        filtered = filtered[filtered["product_id"] == product_id]
    total_u = float(filtered["units_sold"].sum())
    total_r = float(filtered["revenue"].sum())
    avg_unit_price = (total_r / total_u) if total_u > 0 else float(filtered["unit_price"].mean())

    # Recent historical window (last 90 days for chart clarity)
    hist_tail = series.iloc[-min(90, len(series)):]
    historical_points = [
        {
            "date": dt.strftime("%Y-%m-%d"),
            "actual_units": round(float(val), 2),
            "actual_revenue": round(float(rev_series.loc[dt]), 2),
        }
        for dt, val in hist_tail.items()
    ]

    # Out-of-sample test comparison series
    test_comparison = [
        {
            "date": dt.strftime("%Y-%m-%d"),
            "actual": round(float(actual_val), 2),
            "predicted": round(float(pred_val), 2),
        }
        for (dt, actual_val), pred_val in zip(test.items(), selected.test_predictions)
    ]

    last_date = series.index[-1]
    future_points = []
    for i in range(horizon):
        dt = last_date + pd.Timedelta(days=i + 1)
        pred_u = round(float(selected.future_predictions[i]), 2)
        low_u = round(float(selected.lower_ci[i]), 2)
        high_u = round(float(selected.upper_ci[i]), 2)
        future_points.append(
            {
                "date": dt.strftime("%Y-%m-%d"),
                "predicted_units": pred_u,
                "lower_ci": low_u,
                "upper_ci": high_u,
                "predicted_revenue": round(pred_u * avg_unit_price, 2),
            }
        )

    total_forecast_units = round(float(np.sum(selected.future_predictions)), 2)
    avg_daily_forecast = round(total_forecast_units / horizon, 2)
    trailing_window = series.iloc[-min(horizon, len(series)):]
    trailing_avg_daily = round(float(trailing_window.mean()), 2)
    growth_vs_trailing_pct = (
        round(((avg_daily_forecast - trailing_avg_daily) / trailing_avg_daily) * 100.0, 2)
        if trailing_avg_daily > 0
        else 0.0
    )

    model_benchmarks = [
        {
            "model_key": res.model_key,
            "model_name": res.model_name,
            "family": MODEL_METADATA[res.model_key]["family"],
            "description": MODEL_METADATA[res.model_key]["description"],
            "mae": res.metrics.mae,
            "rmse": res.metrics.rmse,
            "mape": res.metrics.mape,
            "is_selected": res.model_key == selected.model_key,
            "test_predictions": [
                {
                    "date": dt.strftime("%Y-%m-%d"),
                    "actual": round(float(act), 2),
                    "predicted": round(float(pred), 2),
                }
                for (dt, act), pred in zip(test.items(), res.test_predictions)
            ],
        }
        for res in sorted(evaluated.values(), key=lambda m: m.metrics.rmse)
    ]

    return {
        "scope": {
            "product_id": product_id or "ALL",
            "category": category or "ALL",
            "horizon_days": horizon,
            "observations_total": int(len(series)),
            "train_observations": int(len(train)),
            "test_observations": int(len(test)),
            "missing_dates_filled": missing_dates_filled,
            "train_range": f"{train.index.min().strftime('%Y-%m-%d')} to {train.index.max().strftime('%Y-%m-%d')}",
            "test_range": f"{test.index.min().strftime('%Y-%m-%d')} to {test.index.max().strftime('%Y-%m-%d')}",
        },
        "model": {
            "model_key": selected.model_key,
            "model_name": selected.model_name,
            "family": MODEL_METADATA[selected.model_key]["family"],
            "description": MODEL_METADATA[selected.model_key]["description"],
            "prophet_available": PROPHET_AVAILABLE,
            "fallback_notice": fallback_notice,
        },
        "metrics": {
            "mae": selected.metrics.mae,
            "rmse": selected.metrics.rmse,
            "mape": selected.metrics.mape,
        },
        "summary": {
            "total_predicted_units": total_forecast_units,
            "estimated_predicted_revenue": round(total_forecast_units * avg_unit_price, 2),
            "avg_daily_predicted_units": avg_daily_forecast,
            "trailing_avg_daily_units": trailing_avg_daily,
            "projected_change_pct": growth_vs_trailing_pct,
            "peak_demand_day": max(future_points, key=lambda x: x["predicted_units"]),
            "lowest_demand_day": min(future_points, key=lambda x: x["predicted_units"]),
        },
        "historical": historical_points,
        "test_comparison": test_comparison,
        "forecast": future_points,
        "model_benchmarks": model_benchmarks,
    }
