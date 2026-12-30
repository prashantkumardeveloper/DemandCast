<div align="center">
  <img src="docs/images/banner.jpg" alt="DemandCast — AI-Powered Retail Sales & Demand Forecasting Platform" width="100%" />
</div>

# DemandCast — AI-Powered Retail Sales & Demand Forecasting Platform

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-4F46E5?style=for-the-badge&logo=vercel&logoColor=white)](https://demandcast-orpin.vercel.app)
[![Backend API](https://img.shields.io/badge/Backend_API-FastAPI_on_Vercel-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://demandcast-api.vercel.app/api/health)

[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![SQLite](https://img.shields.io/badge/SQLite-Local_Persistence-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](LICENSE)

**DemandCast** is an end-to-end retail sales analytics and time-series demand forecasting platform built from scratch with **React, TypeScript, Tailwind CSS, Recharts, FastAPI, Python, Scikit-learn, Statsmodels, and SQLite**. It enables retail planners to inspect historical sales velocity, uncover weekly and seasonal patterns, generate multi-horizon SKU/category forecasts with confidence intervals, prevent stockouts and overstocking, and evaluate forecasting models without data leakage.

---

## Live Demo

[![Vercel Production](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)](https://demandcast-orpin.vercel.app)

- **Live Frontend Application**: [https://demandcast-orpin.vercel.app](https://demandcast-orpin.vercel.app)
- **Production Backend API**: [https://demandcast-api.vercel.app](https://demandcast-api.vercel.app)
- **API Health Check**: [https://demandcast-api.vercel.app/api/health](https://demandcast-api.vercel.app/api/health)

> **Architecture Note**: The React + Vite frontend (`demandcast`) and the Python + FastAPI forecasting engine (`demandcast-api`) are deployed as **two separate Vercel projects** from this monorepo (`frontend/` and `backend/`), backed by **Neon PostgreSQL** (`demandcast-db` via `DATABASE_URL`) for durable multi-instance persistence of uploaded CSV datasets, snapshots, and activity logs.

---

## Table of Contents

- [Live Demo](#live-demo)
- [Project Overview & Problem Statement](#project-overview--problem-statement)
- [Key Features](#key-features)
- [Application Screenshots](#application-screenshots)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Forecasting Methodology & Leakage Prevention](#forecasting-methodology--leakage-prevention)
- [Dataset Description](#dataset-description)
- [Evaluation Metrics](#evaluation-metrics)
- [Project Structure](#project-structure)
- [Local Installation & Setup](#local-installation--setup)
- [Environment Configuration](#environment-configuration)
- [API Documentation](#api-documentation)
- [Testing & Quality Checks](#testing--quality-checks)
- [Vercel Deployment Readiness & Backend Hosting](#vercel-deployment-readiness--backend-hosting)
- [Future Improvements](#future-improvements)
- [Developer & Contact Support](#developer--contact-support)

---

## Project Overview & Problem Statement

Retail businesses frequently lose margin to two opposing inventory failures:
1. **Stockouts** during seasonal surges or weekend spikes, resulting in lost sales and customer churn.
2. **Overstocking** on slower-moving SKUs, tying up working capital and increasing warehousing or markdown costs.

Spreadsheet-based averages ignore trend momentum, day-of-week buying cycles, and calendar seasonality. **DemandCast** solves this by uniting a rigorous Python time-series forecasting pipeline with an interactive SaaS analytics workspace backed by SQLite persistence.

---

## Key Features

- **Executive Dashboard**: Tracks Total Revenue, Total Units Sold, Average Daily Sales, 30-Day Forecasted Demand, 30-Day Sales Growth, Revenue Trend charts, Out-of-Sample Actual vs. Predicted comparison, Top-Selling Products, Category Performance, and an audit trail of Recent Activity.
- **Multi-Horizon Demand Forecasting**: Select Category, Product, Model Engine, and Horizon (`7`, `14`, `30`, `60`, or `90` days) to visualize historical demand alongside future predictions, 95% confidence interval bands, peak/low demand summaries, and daily predicted schedules.
- **Sales Analytics**: Inspect resampled **Daily, Weekly, and Monthly** sales revenue and period-over-period growth, Day-of-Week seasonality, Monthly seasonal trends, and SKU-level revenue share with 30-day momentum.
- **Inventory Insights**: Forecast-driven inventory planning calculating Safety Stock, Reorder Point, Days of Cover, Stockout Risk warnings, Overstock warnings, and Recommended Replenishment Quantities with configurable policy parameters and transparent formulas.
- **Dataset Management**: Upload custom retail CSV files with strict schema validation, row-level error reporting, configurable missing-value handling (`impute`, `drop`, `zero`), SQLite dataset snapshot switching, live table previews, and one-click loading of the built-in synthetic sample dataset.
- **Model Performance & Benchmarking**: Side-by-side out-of-sample evaluation (`MAE`, `RMSE`, `MAPE`) across **Holt-Winters Exponential Smoothing**, **Seasonal Lag Ridge Regression**, **Seasonal Naive Baseline** (plus **Prophet** when installed), with multi-model Actual vs. Predicted comparison charts.

---

## Application Screenshots

### Executive Dashboard Preview
![DemandCast Dashboard](docs/images/dashboard.png)

### Demand Forecast & 95% Confidence Interval Visualization
![DemandCast Demand Forecast](docs/images/forecast.png)

### Sales Analytics & Seasonal Trends
![DemandCast Sales Analytics](docs/images/analytics.png)

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React, React Router |
| **Backend API** | Python 3.11+, FastAPI, Uvicorn, Pydantic |
| **Time-Series & ML** | Pandas, NumPy, Statsmodels (`ExponentialSmoothing`), Scikit-learn (`Ridge`, `StandardScaler`), Prophet (optional with automatic fallback) |
| **Database** | SQLite (`datasets`, `sales_records`, `activity_logs`) |
| **Testing & Tooling** | Pytest, HTTPX ASGI Transport, Vitest, React Testing Library, ESLint, TypeScript (`tsc`) |

---

## System Architecture

```mermaid
flowchart LR
    U["Retail Planner (Browser)"] --> FE["React + TypeScript + Tailwind UI"]
    FE -->|"VITE_API_BASE_URL /api/*"| API["FastAPI REST API"]
    API --> VAL["CSV Validator & Cleaner"]
    API --> ANL["Analytics & Inventory Engine"]
    API --> FC["Forecasting Engine (Holt-Winters / Ridge / Prophet / Baseline)"]
    VAL --> DB[("SQLite Database")]
    ANL --> DB
    FC --> DB
```

- **Centralized Frontend Config**:
  - `frontend/src/config/site.ts` controls all application branding, developer attribution, email/phone links, and copyright notices.
  - `frontend/src/config/api.ts` centralizes API base URL resolution via `VITE_API_BASE_URL` with zero hardcoded `localhost` calls inside components.

---

## Forecasting Methodology & Leakage Prevention

Every forecast request follows a strict leakage-free pipeline implemented in `backend/app/forecasting.py`:

1. **Date Parsing & Sorting**: Parses dates chronologically and aggregates daily demand (`units_sold` and `revenue`) for the selected scope.
2. **Missing Date Handling**: Reindexes the series to a continuous daily calendar (`freq="D"`) between min and max dates, zero-filling non-trading/missing dates.
3. **Chronological Train/Test Split**: Splits strictly by time (no random shuffling). Never trains and evaluates on the same observations.
4. **Candidate Models Evaluated**:
   - **Holt-Winters Exponential Smoothing (`statsmodels`)**: Captures level, damped additive trend, and 7-day weekly seasonality (`seasonal_periods=7`).
   - **Seasonal Lag Ridge Regression (`scikit-learn`)**: Uses shifted lags (`t-1`, `t-7`, `t-14`), trailing 7-day rolling mean, cyclical day-of-week/day-of-year harmonics, and linear time index. Multi-step predictions are rolled forward autoregressively one day at a time without peeking at future values.
   - **Prophet (Optional)**: Used automatically if installed and compatible in the Python runtime; otherwise falls back seamlessly to Statsmodels / Scikit-learn with a transparent UI notice.
   - **Seasonal Naive Baseline**: Repeats the trailing 7-day cycle as an honest benchmark.
5. **Model Selection & Refit**: Models are ranked strictly by out-of-sample holdout RMSE (tie-break MAE). Only after evaluation metrics are recorded is the winning architecture refit on 100% of available history to project `7, 14, 30, 60, or 90` future days with 95% confidence bands.

---

## Dataset Description

The repository includes a deterministic synthetic dataset generator (`dataset/generate_sample_dataset.py`) and pre-generated CSV (`dataset/retail_sales_sample.csv`).

> **Disclaimer**: All built-in sample records are **synthetically generated** for demonstration and time-series evaluation purposes. They do not represent real business transactions.

- **Rows**: `26,280` daily store-SKU records (`730` days from `2024-12-01` to `2026-11-30`)
- **Products**: `12` SKUs across `4` retail categories (`Electronics`, `Apparel`, `Home & Kitchen`, `Personal Care`) and `3` stores (`STR-01`, `STR-02`, `STR-03`)
- **Patterns Embedded**: Long-term product growth trends, Friday–Sunday weekend demand peaks, Q4 holiday surges, summer seasonality, promotional price dips, and realistic stock depletion/replenishment cycles.
- **Required CSV Columns**:
  `Date`, `Product ID`, `Product Name`, `Category`, `Units Sold`, `Unit Price`, `Revenue`, `Store ID`, `Inventory Level`

---

## Evaluation Metrics

All metrics are computed strictly on the held-out chronological test window:

- **MAE (Mean Absolute Error)**: $\frac{1}{n}\sum |y_i - \hat{y}_i|$ — average absolute unit deviation per day.
- **RMSE (Root Mean Squared Error)**: $\sqrt{\frac{1}{n}\sum (y_i - \hat{y}_i)^2}$ — penalizes large forecast spikes more heavily.
- **MAPE (Mean Absolute Percentage Error)**: $\frac{100}{k}\sum_{y_i > 0} \frac{|y_i - \hat{y}_i|}{y_i}$ — computed over non-zero actual demand days to avoid division-by-zero distortion.

---

## Project Structure

```text
DemandCast/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── analytics.py       # Dashboard KPIs, sales analytics & inventory insights
│   │   ├── config.py          # Environment-driven configuration
│   │   ├── database.py        # SQLite schema & persistence repository
│   │   ├── forecasting.py     # Time-series pipeline & model benchmarks
│   │   ├── main.py            # FastAPI routes & lifespan startup
│   │   └── validation.py      # CSV validation & missing value handling
│   ├── tests/
│   │   ├── test_api.py
│   │   ├── test_forecasting.py
│   │   └── test_validation.py
│   ├── .env.example
│   ├── pytest.ini
│   └── requirements.txt
├── dataset/
│   ├── generate_sample_dataset.py
│   └── retail_sales_sample.csv
├── docs/
│   └── images/
│       ├── analytics.png
│       ├── banner.jpg
│       ├── dashboard.png
│       └── forecast.png
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── config/
│   │   │   ├── api.ts         # Centralized VITE_API_BASE_URL wrapper
│   │   │   └── site.ts        # Centralized developer branding & support config
│   │   ├── pages/             # Home, Dashboard, Forecast, Analytics, Inventory, Datasets, Models, About
│   │   ├── test/
│   │   ├── types/
│   │   └── utils/
│   ├── .env.example
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── .gitignore
├── LICENSE
└── README.md
```

---

## Local Installation & Setup

### Prerequisites
- **Python 3.11+**
- **Node.js 20+** and **npm**

### 1. Backend Setup (FastAPI + SQLite)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

On first startup, the backend initializes `demandcast.db` and automatically loads `dataset/retail_sales_sample.csv` if no active dataset exists.

*(Optional)* Regenerate the synthetic dataset at any time:
```bash
python dataset/generate_sample_dataset.py
```

### 2. Frontend Setup (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests to `http://127.0.0.1:8000` during local development.

---

## Environment Configuration

### Backend (`backend/.env.example`)
```env
DEMANDCAST_ENV=development
# Set DATABASE_URL for durable PostgreSQL persistence (Neon Postgres in production)
# Leave empty locally to use SQLite at DEMANDCAST_DB_PATH
DATABASE_URL=
DEMANDCAST_DB_PATH=./demandcast.db
DEMANDCAST_CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
DEMANDCAST_HOST=0.0.0.0
DEMANDCAST_PORT=8000
```

### Frontend (`frontend/.env.example`)
```env
VITE_API_BASE_URL=
```
Set `VITE_API_BASE_URL` to your deployed FastAPI origin (for example `https://your-api.onrender.com`) when deploying the frontend separately on Vercel.

---

## API Documentation

Interactive Swagger UI is available locally at `http://127.0.0.1:8000/docs` when the backend server is running.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check, Prophet availability, active dataset name |
| `GET` | `/api/filters` | Active dataset metadata, category list, and SKU list |
| `GET` | `/api/dashboard` | Executive KPIs, revenue trend, test actual vs predicted, top products, recent activity |
| `POST` | `/api/forecast` | Run `7/14/30/60/90`-day forecast for SKU/category with model selection & 95% CI |
| `GET` | `/api/analytics` | Daily/weekly/monthly time series, growth %, day-of-week & monthly seasonality |
| `GET` | `/api/inventory` | Stockout/overstock alerts, days of cover, reorder points, replenishment quantities |
| `GET` | `/api/models/performance` | Holdout MAE/RMSE/MAPE benchmarks & methodology details |
| `GET` | `/api/datasets` | List persisted SQLite datasets |
| `GET` | `/api/datasets/preview` | Preview latest rows from the active dataset |
| `POST` | `/api/datasets/load-sample` | Reload the built-in synthetic sample dataset |
| `POST` | `/api/datasets/upload` | Validate & ingest a CSV file with missing-value strategy (`impute`/`drop`/`zero`) |
| `POST` | `/api/datasets/{id}/activate` | Switch active dataset snapshot |

---

## Testing & Quality Checks

### Backend Tests (Pytest)
```bash
cd backend
.\.venv\Scripts\pytest.exe -v
```

### Frontend Tests, TypeScript, ESLint & Build
```bash
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
```

---

## Vercel Deployment Readiness & Backend Hosting

### Production Architecture (Live on Vercel + Neon PostgreSQL)
- **Frontend (`demandcast`)**: Deployed from `frontend/` using the **Vite** framework preset (`npm run build` -> `dist/`), with `frontend/vercel.json` handling SPA client-side route rewrites and `VITE_API_BASE_URL` pointing to `https://demandcast-api.vercel.app`.
- **Backend (`demandcast-api`)**: Deployed from `backend/` using Vercel's **FastAPI** Python runtime (`backend/vercel.json`), with `DEMANDCAST_CORS_ORIGINS` restricted to the production frontend origins and `DATABASE_URL` connected to **Neon PostgreSQL**.
- **Durable Database (`demandcast-db`)**: Managed **Neon PostgreSQL** provisioned via Vercel Marketplace. On startup, `backend/app/database.py` safely initializes the schema (`datasets`, `sales_records`, `activity_logs`) using a PostgreSQL advisory lock (`pg_advisory_xact_lock`) and seeds the 26,280-row synthetic sample dataset if empty via `COPY ... FROM STDIN`.

### Database Setup & Storage Persistence
- **Production (PostgreSQL)**: When `DATABASE_URL` (or `POSTGRES_URL`) is present, all uploaded CSV datasets, active snapshot switches, and audit logs are stored durably in PostgreSQL and survive serverless cold starts and multi-instance scaling.
- **Local Development & Offline Tests (SQLite)**: When `DATABASE_URL` is unset locally, `backend/app/database.py` falls back to SQLite at `DEMANDCAST_DB_PATH` (`./demandcast.db`), allowing offline development and isolated `pytest` runs with zero external dependencies.
- **CORS**: Keep `DEMANDCAST_CORS_ORIGINS` configured with your production frontend URL(s).

---

## Future Improvements

- Multi-store comparative heatmaps and store-level replenishment transfers.
- External regressor support (holidays, weather, promotional spend calendars).
- Automated scheduled retraining pipelines and forecast drift alerting.
- Role-based authentication and PostgreSQL multi-tenant storage for enterprise teams.

---

## Developer & Contact Support

- **Developed by**: Prashant Kumar
- **Email**: [developer.prashant.kumar@gmail.com](mailto:developer.prashant.kumar@gmail.com)
- **Mobile**: [+91 8102985206](tel:+918102985206)
- **License**: [MIT License](LICENSE)

© 2026 Prashant Kumar. All rights reserved.
