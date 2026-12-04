"""Analytics, KPI aggregation, and forecast-driven inventory insights."""

from __future__ import annotations

import math
from typing import Literal

import pandas as pd

from app.forecasting import generate_forecast


Granularity = Literal["daily", "weekly", "monthly"]

DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
MONTH_NAMES = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
]


def _compute_growth_pct(daily_series: pd.Series, window: int = 30) -> float:
    if len(daily_series) < 4:
        return 0.0
    effective_window = min(window, len(daily_series) // 2)
    if effective_window < 1:
        return 0.0
    recent = float(daily_series.iloc[-effective_window:].sum())
    previous = float(daily_series.iloc[-2 * effective_window : -effective_window].sum())
    if previous <= 0:
        return 0.0
    return round(((recent - previous) / previous) * 100.0, 2)


def build_dashboard_payload(df: pd.DataFrame, recent_activity: list[dict]) -> dict:
    if df.empty:
        return {"has_data": False}

    work = df.copy()
    work["date_dt"] = pd.to_datetime(work["date"])
    daily = (
        work.groupby("date_dt", as_index=True)
        .agg({"units_sold": "sum", "revenue": "sum"})
        .sort_index()
    )
    full_idx = pd.date_range(daily.index.min(), daily.index.max(), freq="D")
    daily = daily.reindex(full_idx, fill_value=0.0)

    total_revenue = round(float(work["revenue"].sum()), 2)
    total_units = round(float(work["units_sold"].sum()), 2)
    num_days = max(1, int(len(daily)))
    avg_daily_units = round(total_units / num_days, 2)
    avg_daily_revenue = round(total_revenue / num_days, 2)
    sales_growth_pct = _compute_growth_pct(daily["revenue"], window=30)

    # 30-day overall demand forecast + out-of-sample actual vs predicted
    forecast_res = generate_forecast(work, horizon=30, model_preference="auto")
    forecasted_demand_units = forecast_res["summary"]["total_predicted_units"]
    forecasted_revenue = forecast_res["summary"]["estimated_predicted_revenue"]

    # Revenue trend chart (monthly if >= 60 days, else daily)
    if len(daily) >= 60:
        trend_df = daily.resample("ME").sum()
        revenue_trend = [
            {
                "period": idx.strftime("%Y-%m"),
                "label": idx.strftime("%b %Y"),
                "revenue": round(float(row["revenue"]), 2),
                "units": round(float(row["units_sold"]), 2),
            }
            for idx, row in trend_df.iterrows()
        ]
    else:
        revenue_trend = [
            {
                "period": idx.strftime("%Y-%m-%d"),
                "label": idx.strftime("%b %d"),
                "revenue": round(float(row["revenue"]), 2),
                "units": round(float(row["units_sold"]), 2),
            }
            for idx, row in daily.iterrows()
        ]

    # Top-selling products
    prod_df = (
        work.groupby(["product_id", "product_name", "category"], as_index=False)
        .agg({"units_sold": "sum", "revenue": "sum", "unit_price": "mean"})
        .sort_values("revenue", ascending=False)
    )
    top_products = [
        {
            "product_id": r["product_id"],
            "product_name": r["product_name"],
            "category": r["category"],
            "units_sold": round(float(r["units_sold"]), 2),
            "revenue": round(float(r["revenue"]), 2),
            "avg_price": round(float(r["unit_price"]), 2),
        }
        for _, r in prod_df.head(6).iterrows()
    ]

    # Category performance
    cat_df = (
        work.groupby("category", as_index=False)
        .agg({"units_sold": "sum", "revenue": "sum", "product_id": "nunique"})
        .sort_values("revenue", ascending=False)
    )
    category_performance = [
        {
            "category": r["category"],
            "units_sold": round(float(r["units_sold"]), 2),
            "revenue": round(float(r["revenue"]), 2),
            "share_pct": round((float(r["revenue"]) / total_revenue) * 100.0, 2)
            if total_revenue > 0
            else 0.0,
            "product_count": int(r["product_id"]),
        }
        for _, r in cat_df.iterrows()
    ]

    return {
        "has_data": True,
        "date_range": {
            "start": daily.index.min().strftime("%Y-%m-%d"),
            "end": daily.index.max().strftime("%Y-%m-%d"),
            "days": num_days,
        },
        "kpis": {
            "total_revenue": total_revenue,
            "total_units_sold": total_units,
            "avg_daily_sales_units": avg_daily_units,
            "avg_daily_revenue": avg_daily_revenue,
            "forecasted_demand_30d_units": forecasted_demand_units,
            "forecasted_demand_30d_revenue": forecasted_revenue,
            "sales_growth_pct": sales_growth_pct,
        },
        "forecast_model": forecast_res["model"],
        "forecast_metrics": forecast_res["metrics"],
        "revenue_trend": revenue_trend,
        "actual_vs_predicted": forecast_res["test_comparison"],
        "top_products": top_products,
        "category_performance": category_performance,
        "recent_activity": recent_activity,
    }


def build_analytics_payload(
    df: pd.DataFrame,
    granularity: Granularity = "monthly",
    category: str = "ALL",
    product_id: str = "ALL",
) -> dict:
    if df.empty:
        return {"has_data": False}

    work = df.copy()
    if category and category != "ALL":
        work = work[work["category"] == category]
    if product_id and product_id != "ALL":
        work = work[work["product_id"] == product_id]

    if work.empty:
        return {"has_data": False, "empty_filter": True}

    work["date_dt"] = pd.to_datetime(work["date"])
    daily = (
        work.groupby("date_dt", as_index=True)
        .agg({"units_sold": "sum", "revenue": "sum"})
        .sort_index()
    )
    full_idx = pd.date_range(daily.index.min(), daily.index.max(), freq="D")
    daily = daily.reindex(full_idx, fill_value=0.0)

    freq_map = {"daily": "D", "weekly": "W", "monthly": "ME"}
    resampled = daily.resample(freq_map[granularity]).sum()

    # Period-over-period growth
    series_points = []
    prev_rev: float | None = None
    for idx, row in resampled.iterrows():
        rev = round(float(row["revenue"]), 2)
        units = round(float(row["units_sold"]), 2)
        if prev_rev is not None and prev_rev > 0:
            growth = round(((rev - prev_rev) / prev_rev) * 100.0, 2)
        else:
            growth = 0.0
        prev_rev = rev

        if granularity == "monthly":
            label = idx.strftime("%b %Y")
        elif granularity == "weekly":
            label = f"Wk {idx.strftime('%m/%d')}"
        else:
            label = idx.strftime("%Y-%m-%d")

        series_points.append(
            {
                "date": idx.strftime("%Y-%m-%d"),
                "label": label,
                "revenue": rev,
                "units": units,
                "growth_pct": growth,
            }
        )

    # Product performance (including period-over-period 30d growth)
    max_dt = daily.index.max()
    recent_cutoff = max_dt - pd.Timedelta(days=29)
    prior_cutoff = max_dt - pd.Timedelta(days=59)

    prod_groups = work.groupby(["product_id", "product_name", "category"], as_index=False)
    prod_summary = prod_groups.agg(
        {"units_sold": "sum", "revenue": "sum", "unit_price": "mean"}
    ).sort_values("revenue", ascending=False)

    total_rev = float(work["revenue"].sum())
    product_performance = []
    for _, row in prod_summary.iterrows():
        pid = row["product_id"]
        sub = work[work["product_id"] == pid]
        recent_u = float(sub[sub["date_dt"] >= recent_cutoff]["units_sold"].sum())
        prior_u = float(
            sub[(sub["date_dt"] >= prior_cutoff) & (sub["date_dt"] < recent_cutoff)][
                "units_sold"
            ].sum()
        )
        growth_p = (
            round(((recent_u - prior_u) / prior_u) * 100.0, 2) if prior_u > 0 else 0.0
        )
        rev_val = round(float(row["revenue"]), 2)
        product_performance.append(
            {
                "product_id": pid,
                "product_name": row["product_name"],
                "category": row["category"],
                "units_sold": round(float(row["units_sold"]), 2),
                "revenue": rev_val,
                "avg_unit_price": round(float(row["unit_price"]), 2),
                "revenue_share_pct": round((rev_val / total_rev) * 100.0, 2)
                if total_rev > 0
                else 0.0,
                "growth_30d_pct": growth_p,
            }
        )

    # Category performance
    cat_summary = (
        work.groupby("category", as_index=False)
        .agg({"units_sold": "sum", "revenue": "sum", "product_id": "nunique"})
        .sort_values("revenue", ascending=False)
    )
    category_performance = [
        {
            "category": r["category"],
            "units_sold": round(float(r["units_sold"]), 2),
            "revenue": round(float(r["revenue"]), 2),
            "revenue_share_pct": round((float(r["revenue"]) / total_rev) * 100.0, 2)
            if total_rev > 0
            else 0.0,
            "product_count": int(r["product_id"]),
        }
        for _, r in cat_summary.iterrows()
    ]

    # Seasonal trends: Day-of-week & Month-of-year
    daily_reset = daily.copy()
    daily_reset["dow"] = daily_reset.index.day_of_week
    daily_reset["month"] = daily_reset.index.month

    dow_agg = daily_reset.groupby("dow").agg({"units_sold": "mean", "revenue": "mean"})
    day_of_week_seasonality = [
        {
            "day": DAY_NAMES[dow],
            "avg_units": round(float(dow_agg.loc[dow, "units_sold"]), 2)
            if dow in dow_agg.index
            else 0.0,
            "avg_revenue": round(float(dow_agg.loc[dow, "revenue"]), 2)
            if dow in dow_agg.index
            else 0.0,
        }
        for dow in range(7)
    ]

    month_agg = daily_reset.groupby("month").agg({"units_sold": "mean", "revenue": "mean"})
    monthly_seasonality = [
        {
            "month": MONTH_NAMES[m - 1],
            "avg_daily_units": round(float(month_agg.loc[m, "units_sold"]), 2)
            if m in month_agg.index
            else 0.0,
            "avg_daily_revenue": round(float(month_agg.loc[m, "revenue"]), 2)
            if m in month_agg.index
            else 0.0,
        }
        for m in range(1, 13)
        if m in month_agg.index
    ]

    revenue_growth_30d = _compute_growth_pct(daily["revenue"], window=30)
    units_growth_30d = _compute_growth_pct(daily["units_sold"], window=30)

    peak_period = max(series_points, key=lambda p: p["revenue"]) if series_points else None

    return {
        "has_data": True,
        "granularity": granularity,
        "summary": {
            "total_revenue": round(total_rev, 2),
            "total_units": round(float(work["units_sold"].sum()), 2),
            "avg_daily_revenue": round(float(daily["revenue"].mean()), 2),
            "avg_daily_units": round(float(daily["units_sold"].mean()), 2),
            "revenue_growth_30d_pct": revenue_growth_30d,
            "units_growth_30d_pct": units_growth_30d,
            "peak_period": peak_period,
        },
        "time_series": series_points,
        "product_performance": product_performance,
        "category_performance": category_performance,
        "day_of_week_seasonality": day_of_week_seasonality,
        "monthly_seasonality": monthly_seasonality,
    }


def build_inventory_payload(
    df: pd.DataFrame,
    lead_time_days: int = 7,
    safety_days: int = 5,
    review_period_days: int = 30,
    overstock_days_threshold: int = 45,
) -> dict:
    if df.empty:
        return {"has_data": False}

    work = df.copy()
    latest_date = str(work["date"].max())
    latest_rows = work[work["date"] == latest_date]

    # Sum latest inventory across all stores per SKU
    current_inv_map = (
        latest_rows.groupby("product_id")["inventory_level"].sum().to_dict()
    )

    products_meta = (
        work.groupby(["product_id", "product_name", "category"], as_index=False)
        .agg({"unit_price": "mean", "units_sold": "sum"})
        .sort_values("product_id")
    )

    items: list[dict] = []
    stockout_count = 0
    overstock_count = 0
    healthy_count = 0
    total_replenish_units = 0
    total_replenish_cost = 0.0

    for _, row in products_meta.iterrows():
        pid = row["product_id"]
        pname = row["product_name"]
        cat = row["category"]
        unit_price = round(float(row["unit_price"]), 2)
        current_stock = round(float(current_inv_map.get(pid, 0.0)), 2)

        try:
            fcst = generate_forecast(
                work,
                horizon=review_period_days,
                product_id=pid,
                model_preference="auto",
            )
            avg_daily_demand = float(fcst["summary"]["avg_daily_predicted_units"])
            forecast_demand = float(fcst["summary"]["total_predicted_units"])
            model_used = fcst["model"]["model_name"]
        except ValueError:
            sku_days = max(1, int(work[work["product_id"] == pid]["date"].nunique()))
            avg_daily_demand = float(row["units_sold"]) / sku_days
            forecast_demand = avg_daily_demand * review_period_days
            model_used = "Historical Daily Average Fallback"

        avg_daily_demand = max(0.01, avg_daily_demand)
        safety_stock = round(avg_daily_demand * safety_days, 1)
        reorder_point = round(avg_daily_demand * (lead_time_days + safety_days), 1)
        estimated_requirement = round(forecast_demand + safety_stock, 1)
        days_of_cover = round(current_stock / avg_daily_demand, 1)

        if current_stock <= reorder_point:
            status = "stockout_risk"
            stockout_count += 1
        elif days_of_cover >= overstock_days_threshold:
            status = "overstock"
            overstock_count += 1
        else:
            status = "healthy"
            healthy_count += 1

        replenish_qty = max(0, int(math.ceil(estimated_requirement - current_stock)))
        total_replenish_units += replenish_qty
        total_replenish_cost += replenish_qty * unit_price

        items.append(
            {
                "product_id": pid,
                "product_name": pname,
                "category": cat,
                "unit_price": unit_price,
                "current_stock": current_stock,
                "avg_daily_forecast": round(avg_daily_demand, 2),
                "forecast_period_demand": round(forecast_demand, 1),
                "safety_stock": safety_stock,
                "reorder_point": reorder_point,
                "estimated_requirement": estimated_requirement,
                "days_of_cover": days_of_cover,
                "status": status,
                "recommended_replenishment_qty": replenish_qty,
                "estimated_replenishment_value": round(replenish_qty * unit_price, 2),
                "model_used": model_used,
            }
        )

    # Sort stockout risks first, then overstock, then healthy
    priority_order = {"stockout_risk": 0, "overstock": 1, "healthy": 2}
    items.sort(key=lambda x: (priority_order[x["status"]], -x["recommended_replenishment_qty"]))

    return {
        "has_data": True,
        "as_of_date": latest_date,
        "summary": {
            "total_skus": len(items),
            "stockout_warnings": stockout_count,
            "overstock_warnings": overstock_count,
            "healthy_skus": healthy_count,
            "total_recommended_replenishment_units": total_replenish_units,
            "total_estimated_replenishment_value": round(total_replenish_cost, 2),
        },
        "assumptions": {
            "lead_time_days": lead_time_days,
            "safety_stock_days": safety_days,
            "review_period_days": review_period_days,
            "overstock_threshold_days": overstock_days_threshold,
            "formulas": [
                "Avg Daily Forecast = Predicted total demand over review period / review_period_days (from time-series model).",
                "Safety Stock = Avg Daily Forecast * safety_stock_days.",
                "Reorder Point = Avg Daily Forecast * (lead_time_days + safety_stock_days).",
                "Estimated Requirement = Forecasted Review-Period Demand + Safety Stock.",
                "Recommended Replenishment = max(0, ceil(Estimated Requirement - Current On-Hand Stock)).",
                "Stockout Risk triggers when Current Stock <= Reorder Point; Overstock triggers when Days of Cover >= Overstock Threshold.",
            ],
            "note": (
                "Current inventory sums the latest recorded store-level Inventory Level per SKU. "
                "When using the built-in sample dataset, figures represent synthetic retail simulation data."
            ),
        },
        "items": items,
    }
