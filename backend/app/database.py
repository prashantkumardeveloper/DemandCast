"""SQLite persistence layer for DemandCast."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

import pandas as pd

from app.config import DB_PATH


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS datasets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    source_type TEXT NOT NULL,
    row_count INTEGER NOT NULL,
    date_min TEXT NOT NULL,
    date_max TEXT NOT NULL,
    product_count INTEGER NOT NULL,
    category_count INTEGER NOT NULL,
    missing_strategy TEXT NOT NULL DEFAULT 'impute',
    missing_values_handled INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sales_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dataset_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL,
    units_sold REAL NOT NULL,
    unit_price REAL NOT NULL,
    revenue REAL NOT NULL,
    store_id TEXT NOT NULL,
    inventory_level REAL NOT NULL,
    FOREIGN KEY (dataset_id) REFERENCES datasets(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sales_dataset_date ON sales_records(dataset_id, date);
CREATE INDEX IF NOT EXISTS idx_sales_dataset_prod ON sales_records(dataset_id, product_id);
CREATE INDEX IF NOT EXISTS idx_sales_dataset_cat ON sales_records(dataset_id, category);

CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);
"""


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def get_connection(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    path = db_path or DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path | None = None) -> None:
    with get_connection(db_path) as conn:
        conn.executescript(SCHEMA_SQL)


def log_activity(
    event_type: str,
    title: str,
    description: str,
    metadata: dict | None = None,
    db_path: Path | None = None,
) -> None:
    with get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO activity_logs (event_type, title, description, metadata_json, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                event_type,
                title,
                description,
                json.dumps(metadata or {}),
                _utc_now(),
            ),
        )


def get_recent_activity(limit: int = 12, db_path: Path | None = None) -> list[dict]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT id, event_type, title, description, metadata_json, created_at
            FROM activity_logs
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    result = []
    for r in rows:
        result.append(
            {
                "id": r["id"],
                "event_type": r["event_type"],
                "title": r["title"],
                "description": r["description"],
                "metadata": json.loads(r["metadata_json"] or "{}"),
                "created_at": r["created_at"],
            }
        )
    return result


def save_dataset(
    df: pd.DataFrame,
    name: str,
    source_type: str,
    missing_strategy: str,
    missing_values_handled: int,
    db_path: Path | None = None,
) -> dict:
    """Persist validated DataFrame into SQLite and mark it as active."""
    created_at = _utc_now()
    date_min = str(df["date"].min())
    date_max = str(df["date"].max())
    product_count = int(df["product_id"].nunique())
    category_count = int(df["category"].nunique())
    row_count = int(len(df))

    with get_connection(db_path) as conn:
        conn.execute("UPDATE datasets SET is_active = 0")
        cur = conn.execute(
            """
            INSERT INTO datasets (
                name, source_type, row_count, date_min, date_max,
                product_count, category_count, missing_strategy,
                missing_values_handled, is_active, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                name,
                source_type,
                row_count,
                date_min,
                date_max,
                product_count,
                category_count,
                missing_strategy,
                missing_values_handled,
                created_at,
            ),
        )
        dataset_id = cur.lastrowid

        records = [
            (
                dataset_id,
                str(row.date),
                str(row.product_id),
                str(row.product_name),
                str(row.category),
                float(row.units_sold),
                float(row.unit_price),
                float(row.revenue),
                str(row.store_id),
                float(row.inventory_level),
            )
            for row in df.itertuples(index=False)
        ]

        conn.executemany(
            """
            INSERT INTO sales_records (
                dataset_id, date, product_id, product_name, category,
                units_sold, unit_price, revenue, store_id, inventory_level
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            records,
        )

    return get_dataset_by_id(int(dataset_id), db_path=db_path)  # type: ignore[return-value]


def get_dataset_by_id(dataset_id: int, db_path: Path | None = None) -> dict | None:
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM datasets WHERE id = ?", (dataset_id,)
        ).fetchone()
    return dict(row) if row else None


def get_active_dataset_meta(db_path: Path | None = None) -> dict | None:
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM datasets WHERE is_active = 1 ORDER BY id DESC LIMIT 1"
        ).fetchone()
    return dict(row) if row else None


def list_datasets(db_path: Path | None = None) -> list[dict]:
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT * FROM datasets ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]


def activate_dataset(dataset_id: int, db_path: Path | None = None) -> dict | None:
    with get_connection(db_path) as conn:
        row = conn.execute(
            "SELECT id FROM datasets WHERE id = ?", (dataset_id,)
        ).fetchone()
        if not row:
            return None
        conn.execute("UPDATE datasets SET is_active = 0")
        conn.execute("UPDATE datasets SET is_active = 1 WHERE id = ?", (dataset_id,))
    return get_dataset_by_id(dataset_id, db_path=db_path)


def load_active_sales_df(db_path: Path | None = None) -> tuple[dict | None, pd.DataFrame]:
    meta = get_active_dataset_meta(db_path=db_path)
    if not meta:
        return None, pd.DataFrame()
    with get_connection(db_path) as conn:
        df = pd.read_sql_query(
            """
            SELECT date, product_id, product_name, category,
                   units_sold, unit_price, revenue, store_id, inventory_level
            FROM sales_records
            WHERE dataset_id = ?
            ORDER BY date ASC
            """,
            conn,
            params=(meta["id"],),
        )
    return meta, df
