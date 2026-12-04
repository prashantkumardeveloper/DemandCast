"""Centralized backend configuration loaded from environment variables."""

from __future__ import annotations

import os
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent
DEFAULT_DB_PATH = BASE_DIR / "demandcast.db"
SAMPLE_DATASET_PATH = PROJECT_ROOT / "dataset" / "retail_sales_sample.csv"

ENV = os.getenv("DEMANDCAST_ENV", "development")
DB_PATH = Path(os.getenv("DEMANDCAST_DB_PATH", str(DEFAULT_DB_PATH)))

_raw_origins = os.getenv(
    "DEMANDCAST_CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)
CORS_ORIGINS = [origin.strip() for origin in _raw_origins.split(",") if origin.strip()]
