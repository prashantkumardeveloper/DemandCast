"""Generate a realistic synthetic retail sales dataset for DemandCast.

NOTE: All records produced by this script are synthetically generated for
demonstration and time-series forecasting evaluation purposes only. They do not
represent real business transactions.
"""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
import pandas as pd


PRODUCTS = [
    {
        "product_id": "SKU-EL-101",
        "product_name": "Wireless Noise-Canceling Headphones",
        "category": "Electronics",
        "unit_price": 189.99,
        "base_daily_demand": 14.0,
        "trend_pct_annual": 0.14,
        "weekend_boost": 1.32,
        "q4_boost": 1.55,
        "summer_boost": 1.0,
        "initial_inv_mult": 18,
    },
    {
        "product_id": "SKU-EL-102",
        "product_name": "Smart Fitness Watch Pro",
        "category": "Electronics",
        "unit_price": 149.50,
        "base_daily_demand": 11.0,
        "trend_pct_annual": 0.18,
        "weekend_boost": 1.25,
        "q4_boost": 1.60,
        "summer_boost": 1.15,
        "initial_inv_mult": 4,  # deliberately tighter inventory at end
    },
    {
        "product_id": "SKU-EL-103",
        "product_name": "USB-C Fast Charging Hub",
        "category": "Electronics",
        "unit_price": 44.99,
        "base_daily_demand": 22.0,
        "trend_pct_annual": 0.10,
        "weekend_boost": 1.15,
        "q4_boost": 1.35,
        "summer_boost": 1.02,
        "initial_inv_mult": 22,
    },
    {
        "product_id": "SKU-AP-201",
        "product_name": "Classic Merino Wool Crewneck",
        "category": "Apparel",
        "unit_price": 78.00,
        "base_daily_demand": 13.0,
        "trend_pct_annual": 0.08,
        "weekend_boost": 1.42,
        "q4_boost": 1.65,
        "summer_boost": 0.65,
        "initial_inv_mult": 55,  # deliberately overstocked
    },
    {
        "product_id": "SKU-AP-202",
        "product_name": "Performance Running Sneakers",
        "category": "Apparel",
        "unit_price": 119.00,
        "base_daily_demand": 16.0,
        "trend_pct_annual": 0.12,
        "weekend_boost": 1.38,
        "q4_boost": 1.25,
        "summer_boost": 1.30,
        "initial_inv_mult": 16,
    },
    {
        "product_id": "SKU-AP-203",
        "product_name": "Everyday Stretch Chino Pants",
        "category": "Apparel",
        "unit_price": 64.50,
        "base_daily_demand": 18.0,
        "trend_pct_annual": 0.06,
        "weekend_boost": 1.35,
        "q4_boost": 1.20,
        "summer_boost": 1.08,
        "initial_inv_mult": 19,
    },
    {
        "product_id": "SKU-HK-301",
        "product_name": "Precision Pour-Over Kettle",
        "category": "Home & Kitchen",
        "unit_price": 89.00,
        "base_daily_demand": 10.0,
        "trend_pct_annual": 0.15,
        "weekend_boost": 1.28,
        "q4_boost": 1.50,
        "summer_boost": 0.95,
        "initial_inv_mult": 5,  # low inventory warning candidate
    },
    {
        "product_id": "SKU-HK-302",
        "product_name": "Cast Iron Dutch Oven 5Qt",
        "category": "Home & Kitchen",
        "unit_price": 134.00,
        "base_daily_demand": 7.5,
        "trend_pct_annual": 0.09,
        "weekend_boost": 1.30,
        "q4_boost": 1.70,
        "summer_boost": 0.80,
        "initial_inv_mult": 48,  # overstock candidate
    },
    {
        "product_id": "SKU-HK-303",
        "product_name": "HEPA Air Purifier Compact",
        "category": "Home & Kitchen",
        "unit_price": 159.00,
        "base_daily_demand": 9.0,
        "trend_pct_annual": 0.11,
        "weekend_boost": 1.20,
        "q4_boost": 1.25,
        "summer_boost": 1.22,
        "initial_inv_mult": 15,
    },
    {
        "product_id": "SKU-PC-401",
        "product_name": "Hydrating Barrier Face Serum",
        "category": "Personal Care",
        "unit_price": 38.00,
        "base_daily_demand": 26.0,
        "trend_pct_annual": 0.16,
        "weekend_boost": 1.18,
        "q4_boost": 1.30,
        "summer_boost": 1.12,
        "initial_inv_mult": 6,  # low inventory candidate
    },
    {
        "product_id": "SKU-PC-402",
        "product_name": "Botanical Repair Shampoo 500ml",
        "category": "Personal Care",
        "unit_price": 24.00,
        "base_daily_demand": 31.0,
        "trend_pct_annual": 0.07,
        "weekend_boost": 1.14,
        "q4_boost": 1.15,
        "summer_boost": 1.05,
        "initial_inv_mult": 20,
    },
    {
        "product_id": "SKU-PC-403",
        "product_name": "Electric Sonic Toothbrush Kit",
        "category": "Personal Care",
        "unit_price": 69.00,
        "base_daily_demand": 12.5,
        "trend_pct_annual": 0.10,
        "weekend_boost": 1.22,
        "q4_boost": 1.45,
        "summer_boost": 1.00,
        "initial_inv_mult": 18,
    },
]

STORES = [
    {"store_id": "STR-01", "scale": 1.15},
    {"store_id": "STR-02", "scale": 1.00},
    {"store_id": "STR-03", "scale": 0.85},
]


def generate_dataset(
    output_path: Path,
    start_date: str = "2024-12-01",
    num_days: int = 730,
    seed: int = 42,
) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    dates = pd.date_range(start=start_date, periods=num_days, freq="D")

    rows: list[dict] = []

    for prod in PRODUCTS:
        for store in STORES:
            base = prod["base_daily_demand"] * store["scale"] / len(STORES) * 1.4
            inv = int(round(base * prod["initial_inv_mult"]))
            reorder_point = int(round(base * 8))
            reorder_qty = int(round(base * 18))

            for day_idx, dt in enumerate(dates):
                # Trend factor
                years_elapsed = day_idx / 365.0
                trend = 1.0 + prod["trend_pct_annual"] * years_elapsed

                # Day-of-week seasonality (Mon=0 .. Sun=6)
                dow = dt.weekday()
                if dow in (4, 5):  # Fri, Sat peak
                    dow_factor = prod["weekend_boost"]
                elif dow == 6:  # Sun moderately elevated
                    dow_factor = 1.0 + (prod["weekend_boost"] - 1.0) * 0.65
                elif dow == 0:  # Mon dip
                    dow_factor = 0.88
                else:
                    dow_factor = 0.96 + 0.04 * math.sin(dow)

                # Monthly / annual seasonality
                month = dt.month
                if month in (11, 12):
                    month_factor = prod["q4_boost"]
                elif month in (6, 7, 8):
                    month_factor = prod["summer_boost"]
                elif month in (1, 2):
                    month_factor = 0.86
                elif month in (8, 9):
                    month_factor = 1.08
                else:
                    month_factor = 1.0

                # Smooth annual harmonic wave
                doy = dt.day_of_year
                harmonic = 1.0 + 0.06 * math.sin(2 * math.pi * doy / 365.25)

                expected_units = max(1.0, base * trend * dow_factor * month_factor * harmonic)
                units_sold = int(max(0, rng.poisson(lam=expected_units)))

                # Occasional minor promo fluctuation (5% of days)
                price = prod["unit_price"]
                if rng.random() < 0.05:
                    price = round(price * 0.90, 2)
                    units_sold = int(round(units_sold * 1.25))

                revenue = round(units_sold * price, 2)

                # Inventory simulation
                inv = max(0, inv - units_sold)
                # On the final 10 days, preserve intentional stockout/overstock profiles
                if day_idx < num_days - 10:
                    if inv <= reorder_point:
                        inv += reorder_qty
                else:
                    if prod["initial_inv_mult"] <= 6:
                        # Keep low stock profile for demonstration
                        inv = max(2, int(round(base * 2.5)))
                    elif prod["initial_inv_mult"] >= 45:
                        # Keep overstock profile for demonstration
                        inv = int(round(base * 75))
                    elif inv <= reorder_point:
                        inv += reorder_qty

                rows.append(
                    {
                        "Date": dt.strftime("%Y-%m-%d"),
                        "Product ID": prod["product_id"],
                        "Product Name": prod["product_name"],
                        "Category": prod["category"],
                        "Units Sold": units_sold,
                        "Unit Price": price,
                        "Revenue": revenue,
                        "Store ID": store["store_id"],
                        "Inventory Level": inv,
                    }
                )

    df = pd.DataFrame(rows)
    df = df.sort_values(["Date", "Product ID", "Store ID"]).reset_index(drop=True)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_path, index=False)
    return df


if __name__ == "__main__":
    out = Path(__file__).resolve().parent / "retail_sales_sample.csv"
    df_out = generate_dataset(out)
    print(f"Generated {len(df_out)} rows to {out}")
