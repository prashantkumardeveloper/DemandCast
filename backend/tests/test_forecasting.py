"""Unit tests for the time-series forecasting engine and leakage prevention."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from app.forecasting import (
    chronological_split,
    compute_metrics,
    generate_forecast,
    prepare_daily_series,
)


def _make_sample_df(days: int = 120) -> pd.DataFrame:
    dates = pd.date_range("2026-01-01", periods=days, freq="D")
    rows = []
    for i, dt in enumerate(dates):
        # Skip one date intentionally to verify missing date imputation
        if i == 25:
            continue
        seasonal = 10.0 + 4.0 * np.sin(2 * np.pi * dt.day_of_week / 7.0) + 0.05 * i
        units = round(float(seasonal), 2)
        rows.append(
            {
                "date": dt.strftime("%Y-%m-%d"),
                "product_id": "SKU-TEST-1",
                "product_name": "Test Product",
                "category": "Electronics",
                "units_sold": units,
                "unit_price": 50.0,
                "revenue": round(units * 50.0, 2),
                "store_id": "STR-01",
                "inventory_level": 200.0,
            }
        )
    return pd.DataFrame(rows)


def test_prepare_daily_series_fills_missing_dates():
    df = _make_sample_df(60)
    units_s, _, missing_count = prepare_daily_series(df, product_id="SKU-TEST-1")
    assert missing_count == 1
    assert len(units_s) == 60
    assert units_s.index.is_monotonic_increasing


def test_chronological_split_has_zero_overlap():
    df = _make_sample_df(100)
    units_s, _, _ = prepare_daily_series(df)
    train, test = chronological_split(units_s)
    assert len(train) + len(test) == len(units_s)
    assert train.index.max() < test.index.min()


def test_compute_metrics_accuracy():
    y_true = np.array([10.0, 20.0, 30.0])
    y_pred = np.array([12.0, 18.0, 33.0])
    metrics = compute_metrics(y_true, y_pred)
    # Errors: 2, 2, 3 -> MAE = 7/3 = 2.33
    assert metrics.mae == pytest.approx(2.33, abs=0.01)
    assert metrics.rmse == pytest.approx(np.sqrt((4 + 4 + 9) / 3), abs=0.01)
    assert metrics.mape is not None and metrics.mape > 0


@pytest.mark.parametrize("horizon", [7, 14, 30, 60, 90])
def test_forecast_horizons_and_confidence_intervals(horizon: int):
    df = _make_sample_df(120)
    res = generate_forecast(df, horizon=horizon, model_preference="auto")
    assert res["scope"]["horizon_days"] == horizon
    assert len(res["forecast"]) == horizon
    assert res["metrics"]["mae"] >= 0
    assert res["metrics"]["rmse"] >= res["metrics"]["mae"]
    for pt in res["forecast"]:
        assert pt["predicted_units"] >= 0
        assert pt["lower_ci"] <= pt["predicted_units"] <= pt["upper_ci"]


def test_prophet_preference_graceful_fallback():
    df = _make_sample_df(90)
    res = generate_forecast(df, horizon=14, model_preference="prophet")
    assert len(res["forecast"]) == 14
    assert res["model"]["model_key"] in {"prophet", "holtwinters", "ml_ridge", "baseline"}
