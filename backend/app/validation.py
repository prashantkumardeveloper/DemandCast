"""CSV dataset validation, normalization, and missing-value handling."""

from __future__ import annotations

import io
from dataclasses import dataclass
from typing import Literal

import numpy as np
import pandas as pd


MissingStrategy = Literal["impute", "drop", "zero"]

CANONICAL_COLUMNS = {
    "date": ["date", "sales_date", "order_date", "timestamp"],
    "product_id": ["product_id", "product id", "sku", "sku_id", "item_id"],
    "product_name": ["product_name", "product name", "item_name", "name"],
    "category": ["category", "product_category", "department"],
    "units_sold": ["units_sold", "units sold", "quantity", "qty", "sales_units", "demand"],
    "unit_price": ["unit_price", "unit price", "price"],
    "revenue": ["revenue", "sales", "total_revenue", "amount"],
    "store_id": ["store_id", "store id", "store", "location_id"],
    "inventory_level": ["inventory_level", "inventory level", "stock", "stock_level", "on_hand"],
}

REQUIRED_COLUMNS = [
    "date",
    "product_id",
    "product_name",
    "category",
    "units_sold",
    "unit_price",
    "revenue",
    "store_id",
    "inventory_level",
]


class DatasetValidationError(ValueError):
    """Structured dataset validation error with field-level details."""

    def __init__(self, message: str, errors: list[str] | None = None):
        super().__init__(message)
        self.message = message
        self.errors = errors or [message]


@dataclass
class ValidationReport:
    dataframe: pd.DataFrame
    total_input_rows: int
    valid_rows: int
    missing_values_detected: int
    missing_values_handled: int
    missing_by_column: dict[str, int]
    warnings: list[str]


def _normalize_column_names(df: pd.DataFrame) -> pd.DataFrame:
    lower_map = {str(col).strip().lower().replace("_", " "): col for col in df.columns}
    lower_underscore = {str(col).strip().lower(): col for col in df.columns}

    rename_map: dict[str, str] = {}
    missing_cols: list[str] = []

    for canonical, aliases in CANONICAL_COLUMNS.items():
        matched = None
        for alias in aliases:
            if alias in lower_underscore:
                matched = lower_underscore[alias]
                break
            if alias in lower_map:
                matched = lower_map[alias]
                break
        if matched is not None:
            rename_map[matched] = canonical
        else:
            missing_cols.append(canonical)

    if missing_cols:
        readable = ", ".join(col.replace("_", " ").title() for col in missing_cols)
        raise DatasetValidationError(
            f"Missing required column(s): {readable}.",
            errors=[
                f"Required column '{col}' was not found in CSV header. "
                f"Expected columns: {', '.join(REQUIRED_COLUMNS)}."
                for col in missing_cols
            ],
        )

    out = df[list(rename_map.keys())].rename(columns=rename_map).copy()
    return out


def validate_and_clean_csv(
    raw_bytes: bytes,
    missing_strategy: MissingStrategy = "impute",
) -> ValidationReport:
    """Validate uploaded CSV bytes and normalize into canonical DataFrame."""
    if not raw_bytes or not raw_bytes.strip():
        raise DatasetValidationError(
            "The uploaded CSV file is empty.",
            errors=["File contains no data bytes."],
        )

    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            text = raw_bytes.decode("latin-1")
        except UnicodeDecodeError as exc:
            raise DatasetValidationError(
                "Unable to decode CSV file. Please upload UTF-8 encoded CSV.",
                errors=[str(exc)],
            ) from exc

    try:
        raw_df = pd.read_csv(io.StringIO(text))
    except Exception as exc:
        raise DatasetValidationError(
            f"Failed to parse CSV syntax: {exc}",
            errors=[str(exc)],
        ) from exc

    if raw_df.empty:
        raise DatasetValidationError(
            "CSV file contains headers but zero data rows.",
            errors=["At least 14 days of historical retail sales rows are recommended."],
        )

    df = _normalize_column_names(raw_df)
    total_input_rows = len(df)
    errors: list[str] = []
    warnings: list[str] = []

    # Trim string columns while preserving NaNs
    for str_col in ["product_id", "product_name", "category", "store_id"]:
        series = df[str_col]
        df[str_col] = series.where(series.isna(), series.astype(str).str.strip())
        df.loc[df[str_col] == "", str_col] = np.nan

    # Parse dates
    parsed_dates = pd.to_datetime(df["date"], errors="coerce")
    invalid_date_mask = parsed_dates.isna()
    invalid_date_count = int(invalid_date_mask.sum())
    if invalid_date_count == total_input_rows:
        raise DatasetValidationError(
            "All rows have invalid or unparseable Date values.",
            errors=["Column 'Date' must contain valid dates (e.g., YYYY-MM-DD)."],
        )

    # Numeric conversions
    numeric_cols = ["units_sold", "unit_price", "revenue", "inventory_level"]
    for col in numeric_cols:
        coerced = pd.to_numeric(df[col], errors="coerce")
        bad_non_null = int((df[col].notna() & coerced.isna()).sum())
        if bad_non_null > 0:
            errors.append(
                f"Column '{col}' contains {bad_non_null} non-numeric value(s)."
            )
        df[col] = coerced

    if errors:
        raise DatasetValidationError(
            "Dataset contains invalid numeric values.",
            errors=errors,
        )

    df["date"] = parsed_dates

    # Count missing values before handling
    missing_by_column = {
        col: int(df[col].isna().sum())
        for col in REQUIRED_COLUMNS
        if int(df[col].isna().sum()) > 0
    }
    missing_values_detected = sum(missing_by_column.values())

    # Rows with missing critical identifiers (date, product_id) cannot be imputed safely
    critical_missing = df["date"].isna() | df["product_id"].isna()
    if int(critical_missing.sum()) > 0:
        if missing_strategy != "drop":
            warnings.append(
                f"Dropped {int(critical_missing.sum())} row(s) missing Date or Product ID."
            )
        df = df.loc[~critical_missing].copy()

    if df.empty:
        raise DatasetValidationError(
            "No valid rows remain after removing rows with missing Date or Product ID.",
            errors=["Ensure Date and Product ID are populated."],
        )

    handled_count = 0
    if missing_strategy == "drop":
        before = len(df)
        df = df.dropna(subset=REQUIRED_COLUMNS).copy()
        handled_count = (before - len(df)) + int(critical_missing.sum())
        if df.empty:
            raise DatasetValidationError(
                "All rows were dropped because every row had at least one missing value.",
                errors=["Switch missing-value handling to 'Impute' or clean the CSV."],
            )
    else:
        # Fill categorical metadata from product_id lookup or default labels
        if df["product_name"].isna().any():
            name_map = (
                df.dropna(subset=["product_name"])
                .groupby("product_id")["product_name"]
                .first()
                .to_dict()
            )
            df["product_name"] = df["product_name"].fillna(df["product_id"].map(name_map))
            df["product_name"] = df["product_name"].fillna("Unknown Product")
        if df["category"].isna().any():
            cat_map = (
                df.dropna(subset=["category"])
                .groupby("product_id")["category"]
                .first()
                .to_dict()
            )
            df["category"] = df["category"].fillna(df["product_id"].map(cat_map))
            df["category"] = df["category"].fillna("Uncategorized")
        if df["store_id"].isna().any():
            df["store_id"] = df["store_id"].fillna("STR-01")

        if missing_strategy == "zero":
            for col in numeric_cols:
                df[col] = df[col].fillna(0.0)
        else:
            # Impute unit_price per product median -> global median
            if df["unit_price"].isna().any():
                prod_med = df.groupby("product_id")["unit_price"].transform("median")
                df["unit_price"] = df["unit_price"].fillna(prod_med)
                df["unit_price"] = df["unit_price"].fillna(df["unit_price"].median())
                df["unit_price"] = df["unit_price"].fillna(0.0)

            # Impute units_sold per product median -> 0
            if df["units_sold"].isna().any():
                units_med = df.groupby("product_id")["units_sold"].transform("median")
                df["units_sold"] = df["units_sold"].fillna(units_med).fillna(0.0)

            # Recompute missing revenue from units_sold * unit_price
            if df["revenue"].isna().any():
                df["revenue"] = df["revenue"].fillna(
                    (df["units_sold"] * df["unit_price"]).round(2)
                )

            # Impute inventory_level per product+store forward/backward fill then median
            if df["inventory_level"].isna().any():
                df = df.sort_values(["product_id", "store_id", "date"])
                df["inventory_level"] = (
                    df.groupby(["product_id", "store_id"])["inventory_level"]
                    .transform(lambda s: s.ffill().bfill())
                )
                inv_med = df.groupby("product_id")["inventory_level"].transform("median")
                df["inventory_level"] = (
                    df["inventory_level"].fillna(inv_med).fillna(0.0)
                )

        handled_count = missing_values_detected

    # Reject negative values
    neg_errors: list[str] = []
    for col in numeric_cols:
        neg_cnt = int((df[col] < 0).sum())
        if neg_cnt > 0:
            neg_errors.append(f"Column '{col}' contains {neg_cnt} negative value(s).")
    if neg_errors:
        raise DatasetValidationError(
            "Dataset contains invalid negative numeric values.",
            errors=neg_errors,
        )

    df["date"] = df["date"].dt.strftime("%Y-%m-%d")
    df["units_sold"] = df["units_sold"].round(2)
    df["unit_price"] = df["unit_price"].round(2)
    df["revenue"] = df["revenue"].round(2)
    df["inventory_level"] = df["inventory_level"].round(2)
    df = df.sort_values(["date", "product_id", "store_id"]).reset_index(drop=True)

    if df["date"].nunique() < 14:
        warnings.append(
            f"Dataset spans only {df['date'].nunique()} unique date(s). "
            "At least 30 days are recommended for reliable seasonal forecasting."
        )

    return ValidationReport(
        dataframe=df,
        total_input_rows=total_input_rows,
        valid_rows=len(df),
        missing_values_detected=missing_values_detected,
        missing_values_handled=handled_count,
        missing_by_column=missing_by_column,
        warnings=warnings,
    )
