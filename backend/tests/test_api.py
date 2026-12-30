"""Integration tests for FastAPI endpoints and SQLite persistence."""

from __future__ import annotations

import asyncio
from pathlib import Path

import httpx
import pytest

from app import config, database, main
from dataset.generate_sample_dataset import generate_dataset


class SyncASGIClient:
    """Minimal synchronous wrapper around httpx.ASGITransport for FastAPI routes."""

    def __init__(self, app):
        self.app = app

    def request(self, method: str, url: str, **kwargs) -> httpx.Response:
        async def _call() -> httpx.Response:
            transport = httpx.ASGITransport(app=self.app)
            async with httpx.AsyncClient(
                transport=transport, base_url="http://testserver"
            ) as async_client:
                return await async_client.request(method, url, **kwargs)

        return asyncio.run(_call())

    def get(self, url: str, **kwargs) -> httpx.Response:
        return self.request("GET", url, **kwargs)

    def post(self, url: str, **kwargs) -> httpx.Response:
        return self.request("POST", url, **kwargs)


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> SyncASGIClient:
    db_file = tmp_path / "test_demandcast.db"
    sample_csv = tmp_path / "sample.csv"
    generate_dataset(sample_csv, start_date="2026-06-01", num_days=120, seed=7)

    monkeypatch.setattr(config, "DATABASE_URL", "")
    monkeypatch.setattr(database, "DATABASE_URL", "")
    monkeypatch.setattr(config, "DB_PATH", db_file)
    monkeypatch.setattr(database, "DB_PATH", db_file)
    monkeypatch.setattr(config, "SAMPLE_DATASET_PATH", sample_csv)
    monkeypatch.setattr(main, "SAMPLE_DATASET_PATH", sample_csv)

    database.init_db(db_file)
    main._ensure_sample_loaded_if_empty()
    return SyncASGIClient(main.app)


def test_health_and_auto_loaded_sample(client: SyncASGIClient):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["active_dataset"] is not None


def test_dashboard_analytics_inventory_and_models(client: SyncASGIClient):
    dash = client.get("/api/dashboard")
    assert dash.status_code == 200
    dash_json = dash.json()
    assert dash_json["has_data"] is True
    assert dash_json["kpis"]["total_revenue"] > 0
    assert len(dash_json["top_products"]) > 0

    fcst = client.post(
        "/api/forecast",
        json={"product_id": "ALL", "category": "ALL", "horizon": 14, "model_preference": "auto"},
    )
    assert fcst.status_code == 200
    fcst_json = fcst.json()
    assert len(fcst_json["forecast"]) == 14
    assert fcst_json["metrics"]["rmse"] >= 0

    analytics = client.get("/api/analytics?granularity=weekly")
    assert analytics.status_code == 200
    assert analytics.json()["has_data"] is True

    inventory = client.get("/api/inventory")
    assert inventory.status_code == 200
    inv_json = inventory.json()
    assert inv_json["has_data"] is True
    assert inv_json["summary"]["total_skus"] == 12

    perf = client.get("/api/models/performance")
    assert perf.status_code == 200
    assert len(perf.json()["benchmarks"]) >= 3


def test_csv_upload_validation_and_persistence(client: SyncASGIClient):
    bad_resp = client.post(
        "/api/datasets/upload",
        files={"file": ("bad.csv", b"Date,Product ID\n2026-01-01,SKU-1\n", "text/csv")},
        data={"missing_strategy": "impute"},
    )
    assert bad_resp.status_code == 400
    assert "Missing required column" in bad_resp.json()["detail"]["message"]

    lines = [
        "Date,Product ID,Product Name,Category,Units Sold,Unit Price,Revenue,Store ID,Inventory Level"
    ]
    for day in range(1, 46):
        dt = f"2026-01-{day:02d}" if day <= 31 else f"2026-02-{day - 31:02d}"
        lines.append(
            f"{dt},SKU-UP-1,Uploaded Item,Apparel,{10 + (day % 7)},30.00,,STR-01,150"
        )
    csv_bytes = "\n".join(lines).encode("utf-8")

    good_resp = client.post(
        "/api/datasets/upload",
        files={"file": ("custom_retail.csv", csv_bytes, "text/csv")},
        data={"missing_strategy": "impute"},
    )
    assert good_resp.status_code == 200
    body = good_resp.json()
    assert body["validation"]["valid_rows"] == 45
    assert body["validation"]["missing_values_handled"] == 45

    preview = client.get("/api/datasets/preview?limit=10")
    assert preview.status_code == 200
    assert preview.json()["total_rows"] == 45
