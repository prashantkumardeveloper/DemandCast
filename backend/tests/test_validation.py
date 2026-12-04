"""Unit tests for CSV dataset validation and missing value handling."""

from __future__ import annotations

import pytest

from app.validation import DatasetValidationError, validate_and_clean_csv


VALID_CSV = b"""Date,Product ID,Product Name,Category,Units Sold,Unit Price,Revenue,Store ID,Inventory Level
2026-01-01,SKU-1,Widget A,Electronics,10,25.00,250.00,STR-01,100
2026-01-02,SKU-1,Widget A,Electronics,12,25.00,300.00,STR-01,88
2026-01-03,SKU-1,Widget A,Electronics,8,25.00,200.00,STR-01,80
"""

MISSING_VALUES_CSV = b"""Date,Product ID,Product Name,Category,Units Sold,Unit Price,Revenue,Store ID,Inventory Level
2026-01-01,SKU-1,Widget A,Electronics,10,25.00,250.00,STR-01,100
2026-01-02,SKU-1,,Electronics,,25.00,,STR-01,
2026-01-03,SKU-1,Widget A,Electronics,14,25.00,350.00,STR-01,76
"""


def test_valid_csv_passes():
    report = validate_and_clean_csv(VALID_CSV, missing_strategy="impute")
    assert report.valid_rows == 3
    assert report.missing_values_detected == 0
    assert list(report.dataframe.columns) == [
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


def test_missing_columns_raises_structured_error():
    bad_csv = b"Date,Product ID,Units Sold\n2026-01-01,SKU-1,5\n"
    with pytest.raises(DatasetValidationError) as exc_info:
        validate_and_clean_csv(bad_csv)
    assert "Missing required column" in exc_info.value.message
    assert len(exc_info.value.errors) >= 1


def test_negative_values_rejected():
    neg_csv = b"""Date,Product ID,Product Name,Category,Units Sold,Unit Price,Revenue,Store ID,Inventory Level
2026-01-01,SKU-1,Widget A,Electronics,-5,25.00,250.00,STR-01,100
"""
    with pytest.raises(DatasetValidationError) as exc_info:
        validate_and_clean_csv(neg_csv)
    assert "negative" in exc_info.value.message.lower()


def test_missing_value_impute_and_drop_strategies():
    rep_impute = validate_and_clean_csv(MISSING_VALUES_CSV, missing_strategy="impute")
    assert rep_impute.valid_rows == 3
    assert rep_impute.missing_values_detected == 4
    assert rep_impute.missing_values_handled == 4
    # Imputed row should have product_name filled and revenue = units * unit_price
    row2 = rep_impute.dataframe.iloc[1]
    assert row2["product_name"] == "Widget A"
    assert row2["units_sold"] == 12.0
    assert row2["revenue"] == 300.0

    rep_drop = validate_and_clean_csv(MISSING_VALUES_CSV, missing_strategy="drop")
    assert rep_drop.valid_rows == 2


def test_empty_csv_rejected():
    with pytest.raises(DatasetValidationError):
        validate_and_clean_csv(b"")
