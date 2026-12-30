"""Centralized backend configuration loaded from environment variables."""

from __future__ import annotations

import os
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent
DEFAULT_DB_PATH = BASE_DIR / "demandcast.db"

_primary_sample = PROJECT_ROOT / "dataset" / "retail_sales_sample.csv"
_fallback_sample = BASE_DIR / "data" / "retail_sales_sample.csv"
SAMPLE_DATASET_PATH = _primary_sample if _primary_sample.exists() else _fallback_sample

ENV = os.getenv("DEMANDCAST_ENV", "development")

if os.getenv("DEMANDCAST_DB_PATH"):
    DB_PATH = Path(os.environ["DEMANDCAST_DB_PATH"])
elif os.getenv("VERCEL"):
    DB_PATH = Path("/tmp/demandcast.db")
else:
    DB_PATH = DEFAULT_DB_PATH

_raw_origins = os.getenv(
    "DEMANDCAST_CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)
CORS_ORIGINS = [origin.strip() for origin in _raw_origins.split(",") if origin.strip()]
