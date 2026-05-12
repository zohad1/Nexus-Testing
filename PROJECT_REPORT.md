═══════════════════════════════════════════════════
# NEXUS — Updated Project Audit Report v2
Generated: 2026-05-07
Compared against: PROJECT_REPORT.md v1 (May 07 2026)
═══════════════════════════════════════════════════

## 1. Executive Summary
- Overall completion percentage: ~38%.
- What changed since last report:
  - `nexus-admin/` was added and is materially more complete than the main frontend in terms of layout polish.
  - Backend file count increased significantly: new models, routes, services, and repositories were added, but most of them are empty scaffolding.
  - Main frontend still builds, but it is still mock-data-first and still not connected to the backend.
- Biggest wins since last audit:
  - A full admin UI now exists with protected client-side routing, axios setup, ApexCharts, and a consistent design system.
  - Both React apps pass `npm run build`.
  - SQLite database exists and contains real rows in `crypto_prices` and `news_articles`.
- Biggest remaining risks:
  - Backend authentication is still dummy-only.
  - AI layer is still mostly empty; `Backend/ai/anomaly.py` is still broken by typos and incomplete functions.
  - Frontend and admin apps make effectively zero real API calls.
  - Most newly added backend models/routes/services/repos are empty and not registered.
- Estimated time to working demo:
  - UI-only mock demo: already possible.
  - Basic integrated demo with real login + live prices/news + a few working pages: ~4-7 working days.
  - Credible full-stack demo with real AI workflows: ~2-3 weeks.

## 2. Frontend (nexus-frontend) — Status Update
- `Frontend/src/pages/LandingPage.jsx` | Route: `/` | Status: Partial | Backend/mock: static + local UI only | Missing: real CTA flow, auth integration, production copy cleanup.
- `Frontend/src/pages/LoginPage.jsx` | Route: `/login` | Status: Partial | Backend/mock: mock only | Missing: real auth call, token storage, protected-route flow; broken navigation to `/forgot-password`.
- `Frontend/src/pages/PortfolioManagerDashboard.jsx` | Route: `/dashboard` | Status: Partial | Backend/mock: mock only (`../data/mockData`) | Missing: live portfolio data, alerts, chart data, refresh behavior.
- `Frontend/src/pages/MarketHubPage.jsx` | Route: `/market-hub` | Status: Partial | Backend/mock: mock only (`../data/mockData`) | Missing: live market feed, real watchlists, real price history; broken navigation to `/decision-challenge`.
- `Frontend/src/pages/SentimentPage.jsx` | Route: `/sentiment` | Status: Partial | Backend/mock: mock only (`../lib/mockData`) | Missing: backend news/sentiment feed, live filters, real article links pipeline.
- `Frontend/src/pages/AnomalyPage.jsx` | Route: `/risk-anomaly` | Status: Partial | Backend/mock: mock only (`../lib/mockData`) | Missing: live anomaly alerts, acknowledge API, model output.
- `Frontend/src/pages/DecisionPage.jsx` | Route: `/decision` | Status: Partial | Backend/mock: mock only (`../lib/mockData`) | Missing: backend-driven trade/decision logic.
- `Frontend/src/pages/OptimizationPage.jsx` | Route: `/optimization` | Status: Partial | Backend/mock: mock only (`../lib/mockData`) | Missing: real optimization request/response, editable holdings persistence.
- `Frontend/src/pages/ForecastPage.jsx` | Route: `/forecast` | Status: Partial | Backend/mock: mock only (`../lib/mockData`) | Missing: real `/forecast/{coin}` integration and forecast visualization from backend data.
- `Frontend/src/pages/TechnicalPage.jsx` | Route: `/technical` | Status: Partial | Backend/mock: mock only (`../lib/mockData`) | Missing: technical indicators API; stray literal `import numpy as np` text is rendered in page content.
- `Frontend/src/pages/PortfolioMgmtPage.jsx` | Route: `/app/portfolio` | Status: Partial | Backend/mock: mock only | Missing: real holdings CRUD, backend portfolio state, trade actions.
- `Frontend/src/pages/ReportsPage.jsx` | Route: `/app/reports` | Status: Partial | Backend/mock: mock only | Missing: generated reports, backend export/report API.
- `Frontend/src/pages/AlertsPage.jsx` | Route: `/app/alerts` | Status: Partial | Backend/mock: placeholder only | Missing: actual alert management UI and API integration.
- `Frontend/src/pages/AuditPage.jsx` | Route: `/app/audit` | Status: Partial | Backend/mock: mock only | Missing: backend audit logs, filters, pagination.
- `Frontend/src/pages/SettingsPage.jsx` | Route: `/app/settings` | Status: Partial | Backend/mock: local UI only | Missing: persisted user/system settings and backend integration.
- `Frontend/src/pages/DashboardPlaceholder.jsx` | Route: none | Status: Placeholder | Backend/mock: none | Missing: not used anywhere.

Specific answers:
- a. Are ALL pages from the sidebar navigation implemented? Yes for the visible sidebar items; no for related links outside the sidebar (`/forgot-password`, `/decision-challenge`, `/app/profile`) which are referenced but not implemented.
- b. Which pages are still showing mock data only? Dashboard, Market Hub, Sentiment, Risk & Anomaly, Decision, Optimization, Forecast, Technical, Portfolio Mgmt, Reports, Audit, Settings, ticker bar, right alerts panel, topbar status.
- c. Is there an axios or fetch API client configured anywhere? No. No `fetch()` usage and no axios dependency/client in `Frontend/`.
- d. Are protected routes implemented? No.
- e. Is the login page calling the real backend? No.
- f. Is the ticker bar showing real prices or mock? Mock (`Frontend/src/components/layout/TickerBar.jsx` uses `mockPrices`).
- g. Are Framer Motion animations applied to all pages? Most pages use Framer Motion; not every component or interaction does.
- h. Is NumberFlow used for all numeric values? No. It is used in some places, not comprehensively.
- i. Are there any broken imports or missing components? No build-breaking import errors in production build, but there are broken route targets: `/forgot-password`, `/decision-challenge`, `/app/profile`.
- j. Does `npm run dev` start without errors? Not in this environment. It fails at Vite config load with Windows `spawn EPERM`. `npm run build` succeeds.

## 3. Admin Panel (nexus-admin) — Full Audit
- `nexus-admin/src/pages/AdminLoginPage.jsx` | Contains polished admin sign-in UI with Zustand auth write to localStorage | Status: Partial | Backend/mock: mock auth only.
- `nexus-admin/src/pages/AdminDashboard.jsx` | Large dashboard with stats, charts, alerts, AI summaries | Status: Partial | Backend/mock: mock only.
- `nexus-admin/src/pages/UsersPage.jsx` | User table/filter actions UI | Status: Partial | Backend/mock: mock only.
- `nexus-admin/src/pages/UserDetailPage.jsx` | Detailed user profile/activity page | Status: Partial | Backend/mock: mock only.
- `nexus-admin/src/pages/DataMonitorPage.jsx` | Data pipeline/system data monitor with tabs/charts | Status: Partial | Backend/mock: mock only.
- `nexus-admin/src/pages/AIModelsPage.jsx` | AI model controls, metrics, retrain/download UI | Status: Partial | Backend/mock: mock only.
- `nexus-admin/src/pages/AlertsAdminPage.jsx` | Centered “Coming soon” placeholder | Status: Placeholder | Backend/mock: none.
- `nexus-admin/src/pages/AuditTrailPage.jsx` | Audit trail table, filters, charts | Status: Partial | Backend/mock: mock only.
- `nexus-admin/src/pages/ReportsPage.jsx` | Report generation/history UI | Status: Partial | Backend/mock: mock only.
- `nexus-admin/src/pages/SystemPage.jsx` | System health/jobs/config UI | Status: Partial | Backend/mock: mock only.
- `nexus-admin/src/pages/NotificationsPage.jsx` | Centered “Coming soon” placeholder | Status: Placeholder | Backend/mock: none.
- `nexus-admin/src/pages/PortfolioAdminPage.jsx` | Centered “Coming soon” placeholder | Status: Placeholder | Backend/mock: none.

Specific answers:
- a. Is the admin login page complete? No. It is visually complete but uses hardcoded demo credentials and no backend auth.
- b. Is the admin dashboard complete with all sections? No. It is broad, but still mock-driven.
- c. Are all 12 admin pages implemented? Twelve page files exist; three are placeholders only.
- d. Are ApexCharts installed and working? Yes. `apexcharts` and `react-apexcharts` are installed and used by chart wrappers. Production build passes.
- e. Is `AdminLayout` with sidebar and topbar complete? Yes structurally; it is polished and usable.
- f. Are protected routes configured in admin app? Yes, client-side only via Zustand/localStorage.
- g. Is the hidden URL configured? No. `VITE_ADMIN_BASE` exists but current `.env` sets `/`, not a hidden route.
- h. Does `npm run dev` start on port 5174 without errors? Not in this environment. It fails with Vite `spawn EPERM`. `npm run build` succeeds.
- i. Are all UI components (`StatCard`, `DataTable`, `Badge`) built? Yes.
- j. Which admin pages are empty or placeholder only? `AlertsAdminPage.jsx`, `NotificationsPage.jsx`, `PortfolioAdminPage.jsx`. Also `src/hooks/useAuth.js` and `src/store/useAdminStore.js` are empty files.

## 4. Backend (Backend/) — Full Audit

### 4a. Existing Files Status
- `Backend/.env` | Status: Partial | Changed since v1: unchanged; still SQLite, secret key set, NewsAPI key present, no PostgreSQL config.
- `Backend/config.py` | Status: Partial | Changed since v1: no meaningful change.
- `Backend/create_db.py` | Status: Broken | Changed since v1: unchanged; still imports only 4 models and misses all new ones.
- `Backend/database.py` | Status: Complete | Changed since v1: no meaningful change.
- `Backend/main.py` | Status: Partial | Changed since v1: still only registers auth/prices/sentiment/anomaly/forecast/portfolio.
- `Backend/requirements.txt` | Status: Partial | Changed since v1: still large and aspirational; includes many AI packages not used by working code.
- `Backend/test_db.py` | Status: Partial | Changed since v1: unchanged; only ad hoc DB inspection script.
- `Backend/ai/anomaly.py` | Status: Broken | Changed since v1: no fix; typos and incomplete functions remain.
- `Backend/ai/forecast.py` | Status: Empty | Changed since v1: unchanged; still empty.
- `Backend/ai/optimization.py` | Status: Empty | Changed since v1: unchanged; still empty.
- `Backend/ai/sentiment.py` | Status: Empty | Changed since v1: unchanged; still empty.
- `Backend/ai/custom/anomaly_detector.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/ai/custom/crypto_lstm.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/ai/custom/evaluator.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/ai/custom/preprocessor.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/ai/custom/trainer.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/data/fetch_news.py` | Status: Partial | Changed since v1: unchanged; real fetch logic exists, no sentiment processing hook.
- `Backend/data/fetch_prices.py` | Status: Partial | Changed since v1: unchanged; real fetch logic exists, historical timestamps not persisted correctly.
- `Backend/data/scheduler.py` | Status: Partial | Changed since v1: unchanged; only price/news jobs.
- `Backend/models/alert.py` | Status: Complete | Changed since v1: unchanged.
- `Backend/models/audit.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/models/holding.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/models/news.py` | Status: Complete | Changed since v1: unchanged.
- `Backend/models/notification.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/models/portfolio.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/models/price.py` | Status: Complete | Changed since v1: unchanged.
- `Backend/models/report.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/models/settings.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/models/user.py` | Status: Complete | Changed since v1: unchanged.
- `Backend/repositories/alert_repo.py` | Status: Complete | Changed since v1: unchanged.
- `Backend/repositories/audit_repo.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/repositories/holding_repo.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/repositories/news_repo.py` | Status: Complete | Changed since v1: unchanged.
- `Backend/repositories/notification_repo.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/repositories/portfolio_repo.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/repositories/price_repo.py` | Status: Complete | Changed since v1: unchanged.
- `Backend/repositories/report_repo.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/repositories/settings_repo.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/repositories/user_repo.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/routes/admin.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/routes/anomaly.py` | Status: Partial | Changed since v1: unchanged; two endpoints only.
- `Backend/routes/auth.py` | Status: Broken | Changed since v1: unchanged; still dummy token.
- `Backend/routes/forecast.py` | Status: Broken | Changed since v1: unchanged; placeholder response only.
- `Backend/routes/indicators.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/routes/portfolio.py` | Status: Partial | Changed since v1: unchanged; summary works, optimize is placeholder.
- `Backend/routes/prices.py` | Status: Complete | Changed since v1: unchanged; returns real DB-backed data.
- `Backend/routes/sentiment.py` | Status: Partial | Changed since v1: unchanged; real DB-backed data but only for already processed articles.
- `Backend/routes/technical.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/routes/users.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/schemas/anomaly.py` | Status: Partial | Changed since v1: new file; not wired into routes.
- `Backend/schemas/audit.py` | Status: Partial | Changed since v1: new file; not wired.
- `Backend/schemas/auth.py` | Status: Partial | Changed since v1: existing/new schema file not used by route.
- `Backend/schemas/indicators.py` | Status: Partial | Changed since v1: new file; not wired.
- `Backend/schemas/notification.py` | Status: Partial | Changed since v1: new file; not wired.
- `Backend/schemas/portfolio.py` | Status: Partial | Changed since v1: new file; not wired.
- `Backend/schemas/price.py` | Status: Partial | Changed since v1: existing/new schema file not used by route.
- `Backend/schemas/report.py` | Status: Partial | Changed since v1: new file; not wired.
- `Backend/schemas/sentiment.py` | Status: Partial | Changed since v1: existing/new schema file not used by route.
- `Backend/schemas/user.py` | Status: Partial | Changed since v1: new file; not wired.
- `Backend/services/anomaly_service.py` | Status: Partial | Changed since v1: unchanged; wraps repo only.
- `Backend/services/audit_service.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/services/forecast_service.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/services/indicator_service.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/services/notification_service.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/services/optimization_service.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/services/portfolio_service.py` | Status: Partial | Changed since v1: unchanged; summary only.
- `Backend/services/price_service.py` | Status: Complete | Changed since v1: unchanged.
- `Backend/services/report_service.py` | Status: Empty | Changed since v1: new file, no content.
- `Backend/services/sentiment_service.py` | Status: Partial | Changed since v1: unchanged; depends on processed articles but no processing pipeline exists.
- `Backend/services/user_service.py` | Status: Empty | Changed since v1: new file, no content.

### 4b. API Endpoints — Complete List
| Method | Path | Schema validation | Real or Placeholder |
|---|---|---|---|
| GET | `/` | No | Real |
| GET | `/health` | No | Real |
| POST | `/auth/login` | No | Placeholder |
| POST | `/auth/logout` | No | Placeholder |
| GET | `/prices/latest` | No explicit Pydantic schema | Real |
| GET | `/prices/history/{coin}` | No explicit Pydantic schema | Real |
| GET | `/sentiment/scores` | No explicit Pydantic schema | Partial real |
| GET | `/sentiment/news/{coin}` | No explicit Pydantic schema | Partial real |
| GET | `/anomaly/alerts` | No explicit Pydantic schema | Real DB-backed, but model generation pipeline missing |
| POST | `/anomaly/alerts/{alert_id}/acknowledge` | No explicit Pydantic schema | Real |
| GET | `/forecast/{coin}` | No | Placeholder |
| GET | `/portfolio/summary` | No explicit Pydantic schema | Partial real |
| GET | `/portfolio/optimize` | No | Placeholder |

Missing endpoints frontend/admin need most:
- Main login page needs real `POST /auth/login` with JWT + role/user payload | Critical.
- Optimization page needs real `POST /portfolio/optimize` returning weights, metrics, efficient frontier | Critical.
- Forecast page needs real `GET /forecast/{coin}` with forecast series/confidence bands | Critical.
- Technical page needs indicator endpoints such as `/technical/{coin}` or `/indicators/{coin}` | Critical.
- Market Hub/dashboard/ticker need stable live prices endpoint plus streaming/polling strategy | Important.
- Alerts page needs list/filter/acknowledge/history endpoints with severity and pagination | Important.
- Audit page needs `/audit` list endpoint | Important.
- Reports page needs report generation/download endpoints | Important.
- Settings page needs persisted user/settings endpoints | Important.
- Admin app needs `/admin/users`, `/admin/system`, `/admin/reports`, `/admin/notifications`, `/admin/audit` | Critical.

### 4c. AI Models Status — Detailed
- `Backend/ai/anomaly.py`
  - Typos fixed? No. Still `StandardScalar` and `AnomlyAlert`.
  - `train_model()` implemented with real code? No. Function stops after a print.
  - `detect_anomaly()` implemented? No.
  - `run_detection_all_coins()` implemented? No.
  - Connected to a route? No direct route integration.
  - Called by scheduler? No.
- `Backend/ai/sentiment.py`
  - FinBERT loaded? No; file is empty.
  - `analyze_text()` implemented? No.
  - `process_unanalyzed_articles()` implemented? No.
  - Connected to a route? No.
  - Called by scheduler? No.
- `Backend/ai/forecast.py`
  - `forecast_coin()` implemented with Prophet? No; file is empty.
  - Reads from database? No.
  - Connected to `/forecast/{coin}`? No. Route returns a hardcoded placeholder.
- `Backend/ai/optimization.py`
  - `get_optimal_weights()` implemented? No; file is empty.
  - Reads price history from database? No.
  - Connected to `/portfolio/optimize`? No. Route returns placeholder text.
- `Backend/ai/custom/crypto_lstm.py`
  - LSTM architecture defined in PyTorch? No; file is empty.
  - Training loop written? No.
  - Inference function written? No.
  - Integrated anywhere? No.
- `Backend/ai/custom/anomaly_detector.py`
  - Custom feature engineering written? No; file is empty.
  - Training pipeline written? No.
  - Evaluation written? No.
- `Backend/ai/custom/trainer.py`
  - Training pipeline complete? No; file is empty.
- `Backend/ai/custom/evaluator.py`
  - Evaluation metrics implemented? No; file is empty.
- `Backend/ai/custom/preprocessor.py`
  - Data preprocessing written? No; file is empty.

### 4d. New Models Added
- `Backend/models/audit.py` — EMPTY.
- `Backend/models/report.py` — EMPTY.
- `Backend/models/notification.py` — EMPTY.
- `Backend/models/settings.py` — EMPTY.
- `Backend/models/portfolio.py` — EMPTY.
- `Backend/models/holding.py` — EMPTY.

### 4e. New Routes Added
- `Backend/routes/technical.py` — EMPTY.
- `Backend/routes/indicators.py` — EMPTY.
- `Backend/routes/admin.py` — EMPTY.
- `Backend/routes/users.py` — EMPTY.

### 4f. New Services Added
- `Backend/services/user_service.py` — EMPTY.
- `Backend/services/audit_service.py` — EMPTY.
- `Backend/services/report_service.py` — EMPTY.
- `Backend/services/notification_service.py` — EMPTY.
- `Backend/services/optimization_service.py` — EMPTY.
- `Backend/services/indicator_service.py` — EMPTY.

### 4g. New Repositories Added
- `Backend/repositories/user_repo.py` — EMPTY.
- `Backend/repositories/audit_repo.py` — EMPTY.
- `Backend/repositories/report_repo.py` — EMPTY.
- `Backend/repositories/portfolio_repo.py` — EMPTY.
- `Backend/repositories/holding_repo.py` — EMPTY.

### 4h. Data Pipeline Status
- Is CoinGecko fetch working? Source code exists and DB contains 60 `crypto_prices` rows, so it has worked at least once.
- Is NewsAPI fetch working? Source code exists and DB contains 111 `news_articles` rows, so article ingestion has worked at least once.
- Is APScheduler running? Configured in `Backend/data/scheduler.py`; runtime not verified here because Python is unavailable.
- Is FinBERT processing articles automatically? No.
- Is Isolation Forest running on schedule? No.
- Are historical prices pre-loaded (90 days)? No evidence of a full 90-day preload. DB only has 60 price rows total. `fetch_historical()` exists but is not scheduled and does not persist actual historical timestamps.

### 4i. Authentication Status
- Is JWT login properly implemented (not dummy)? No.
- Is password hashing with bcrypt working? No evidence in active auth route; no bcrypt logic in working path.
- Are protected routes checking tokens? No backend token checks found.
- Is the admin role check implemented? No backend role enforcement found.

## 5. Frontend ↔ Backend Connection Status
- `Frontend/src/`: no `fetch()` calls, no axios calls.
- `nexus-admin/src/`: no page-level `fetch()` or axios request calls.
- Only API client found: `nexus-admin/src/lib/api.js` creates an axios instance with bearer-token interceptors, but no page imports/use of that client were found.

Actual API calls found:
- None.

Backend endpoints that no frontend is calling yet:
- All of them: `/`, `/health`, `/auth/login`, `/auth/logout`, `/prices/latest`, `/prices/history/{coin}`, `/sentiment/scores`, `/sentiment/news/{coin}`, `/anomaly/alerts`, `/anomaly/alerts/{alert_id}/acknowledge`, `/forecast/{coin}`, `/portfolio/summary`, `/portfolio/optimize`.

## 6. Database Status
- Configured database: SQLite (`DATABASE_URL=sqlite:///./nexus.db` in `Backend/.env`).
- Do all new models have migrations/tables created? No. There is no migration framework in the repo, and `create_db.py` does not import the new models.
- Is `create_db.py` updated with new models? No.
- Are there any missing indexes? Yes for all new planned tables because they do not exist. Existing tables have only:
  - `ix_crypto_prices_symbol_timestamp`
  - `ix_news_articles_coin_processed`
  - `ix_anomaly_alerts_coin_acknowledged`
- Approximate total rows in each table:
  - `users`: 0
  - `crypto_prices`: 60
  - `news_articles`: 111
  - `anomaly_alerts`: 0

## 7. Critical Bugs Found
- `Frontend/src/pages/LoginPage.jsx`: submits by `setTimeout` redirect only; no auth call; broken `/forgot-password` route reference.
- `Frontend/src/pages/MarketHubPage.jsx`: navigates to `/decision-challenge`, but actual route is `/decision`.
- `Frontend/src/components/layout/ProfileDropdown.jsx`: links to `/app/profile`, which does not exist.
- `Frontend/src/pages/TechnicalPage.jsx`: stray literal text `import numpy as np` appears in UI content.
- `Frontend/src/components/layout/RightAlertsPanel.jsx`: hardcoded stock tickers/content instead of crypto domain data.
- `Frontend/src/components/layout/TopBar.jsx`: hardcoded `EST` clock and fake market-open state.
- `Frontend/update_css.py`: hardcoded path to another machine; not usable in this repo.
- `Backend/routes/auth.py`: dummy token, no request schema, no hashing, no JWT.
- `Backend/routes/forecast.py`: hardcoded placeholder response.
- `Backend/routes/portfolio.py`: `optimize` endpoint is placeholder only.
- `Backend/ai/anomaly.py`: import typos (`StandardScalar`, `AnomlyAlert`) would break runtime import; core functions missing.
- `Backend/ai/sentiment.py`: empty.
- `Backend/ai/forecast.py`: empty.
- `Backend/ai/optimization.py`: empty.
- `Backend/data/fetch_prices.py`: `fetch_historical()` ignores historical timestamps and saves rows with default current timestamp.
- `Backend/main.py`: CORS allows `5173` and `3000` only; admin app uses `5174` and is currently blocked.
- `Backend/create_db.py`: new models are not imported, so their tables will never be created.
- `Backend/routes/admin.py`, `technical.py`, `indicators.py`, `users.py`: empty files but implied feature surface exists.

Compare with v1 bugs:
- Fixed since v1:
  - A new admin UI exists and builds.
  - Axios client/interceptor layer now exists in admin app.
  - ApexCharts-based admin chart components exist and build.
- Still present from v1:
  - Main frontend still uses mock data throughout.
  - Backend auth still dummy.
  - Forecast/optimization are still placeholders.
  - AI implementation is still absent/incomplete.
  - No real frontend-backend integration.
- New bugs found:
  - `Backend/main.py` CORS does not include admin port `5174`.
  - New empty backend scaffolding creates false sense of coverage.
  - Admin route `/portfolio` exists but is missing from `AdminSidebar`.
  - Admin login “Back to main app” link is hardcoded to `http://localhost:5173`.

## 8. Missing Critical Items
Priority 1 — Blocks demo completely:
- Real backend authentication with JWT and token validation — without this neither main app nor admin app can truthfully demo auth.
- Real frontend/admin API integration — both UIs are currently disconnected from backend.
- Working optimization endpoint — optimization page is a demo-critical feature and currently placeholder only.
- Working forecast endpoint — predictive analytics page is placeholder-backed.
- Technical indicators endpoints — technical page has no backend.
- Fix `Backend/ai/anomaly.py` import/runtime issues — anomaly pipeline cannot run as written.

Priority 2 — Important but demo can run without:
- Persisted settings, reports, notifications, audit APIs.
- Admin panel data wiring for users/system/reports/audit.
- Historical price preload and cleaner scheduler orchestration.
- Proper CORS update for admin app.

Priority 3 — Nice to have:
- Hidden admin base path in production config.
- Better chunk splitting in both frontends.
- Cleanup of mojibake/encoding artifacts in comments and visible text.

## 9. What I Need to Know (Updated)
- a. Is there a `.env.example` file now? Yes, in `nexus-admin/.env.example`. No backend `.env.example` found.
- b. What environment variables are currently set?
  - `Backend/.env`: `DATABASE_URL`, `SECRET_KEY`, `DEBUG`, `CRYPTOPANIC_TOKEN`, `NEWS_API_KEY`.
  - `nexus-admin/.env`: `VITE_ADMIN_BASE`, `VITE_API_URL`.
  - No frontend `.env` found.
- c. Is there a README with setup instructions? `Frontend/README.md` exists but is the default Vite template. No meaningful project README found for backend or admin.
- d. What port does each service run on?
  - Backend intended default: `8000` (from `VITE_API_URL` and standard `uvicorn` usage).
  - Frontend dev server: Vite default `5173`.
  - Admin dev server: `5174` in `nexus-admin/vite.config.js`.
- e. Are there any circular imports in backend? None obvious by inspection.
- f. Are all new models imported in `create_db.py`? No.
- g. Is `main.py` registering all new routes? No.
- h. Are there any Python syntax errors in any file? Could not execute Python here; no obvious syntax error found by reading, but `Backend/ai/anomaly.py` has runtime-breaking import typos.
- i. Are there any missing npm packages imported but not installed? None detected in either React app; both production builds pass.
- j. Does the backend start with `uvicorn main:app --reload`? Not verified; Python runtime is not available in this environment.
- k. Does Frontend `npm run dev` start without errors? No in this environment; Vite fails with `spawn EPERM`. `npm run build` passes.
- l. Does `nexus-admin` `npm run dev` start without errors? No in this environment; Vite fails with `spawn EPERM`. `npm run build` passes.

## 10. Recommended Next Steps
1. Implement real auth in `Backend/routes/auth.py` and add token verification dependency in backend routes — Why: hard blocker for both apps — Effort: Medium — Dependency: none.
2. Add CORS support for `http://localhost:5174` in `Backend/main.py` — Why: admin app cannot call backend cleanly otherwise — Effort: Easy — Dependency: none.
3. Replace mock login flows in `Frontend/src/pages/LoginPage.jsx` and `nexus-admin/src/pages/AdminLoginPage.jsx` with real API calls via a shared client layer — Why: removes fake auth and enables protected flows — Effort: Medium — Dependency: step 1.
4. Implement real optimization service/route in `Backend/ai/optimization.py`, `Backend/services/optimization_service.py`, `Backend/routes/portfolio.py` — Why: optimization is a headline feature and currently fake — Effort: Hard — Dependency: working historical price data.
5. Implement real forecast service/route in `Backend/ai/forecast.py`, `Backend/services/forecast_service.py`, `Backend/routes/forecast.py` — Why: predictive analytics page is currently empty backend-wise — Effort: Hard — Dependency: working historical price data.
6. Fix and complete anomaly pipeline in `Backend/ai/anomaly.py`, then wire it into `Backend/data/scheduler.py` and `/anomaly` routes — Why: current code cannot run — Effort: Hard — Dependency: historical price data.
7. Implement FinBERT sentiment processing in `Backend/ai/sentiment.py` and schedule article processing in `Backend/data/scheduler.py` — Why: sentiment pages depend on processed article scores — Effort: Hard — Dependency: news ingestion already exists.
8. Build technical indicator endpoints in `Backend/routes/technical.py`, `Backend/routes/indicators.py`, `Backend/services/indicator_service.py` — Why: technical page has no backend — Effort: Medium — Dependency: price history access.
9. Wire main frontend pages to backend endpoints and remove direct `mockData` dependency page by page — Files: most of `Frontend/src/pages/*`, `components/layout/TickerBar.jsx`, `RightAlertsPanel.jsx` — Why: current app is almost entirely synthetic — Effort: Hard — Dependency: steps 1, 4, 5, 6, 7, 8.
10. Either implement or remove empty backend scaffolding for admin/users/reports/audit/settings models/routes/services/repos — Why: current scaffolding inflates perceived coverage and blocks maintainability — Effort: Medium — Dependency: product scope decision.

## 11. What Has Been Completed Since v1
- Genuinely new or improved:
  - `nexus-admin/` app was added with a coherent layout, routing, chart system, auth store, and axios client.
  - New backend scaffolding was added for models/routes/services/repos/schemas.
  - Existing SQLite DB contains real price/news rows and existing data-pipeline code still matches that.
- Planned but not done:
  - Real backend auth.
  - Real AI model execution.
  - Real optimization/forecast/technical endpoints.
  - Real frontend/admin integration.
  - Completion of newly added backend scaffolding.
- Updated completion percentage per area:
  - Frontend: 45%
  - Admin Panel: 55%
  - Backend Routes: 28%
  - AI Models: 5%
  - Integration: 10%
  - Overall: 38%

## 12. Demo Readiness Assessment
- Can the app run end to end right now? No.
- What is the minimum work needed for a demo?
  - Real login, fixed CORS, backend-connected dashboard/ticker/sentiment/anomaly/optimization/forecast subset, and replacement of the most obvious broken routes.
- What would a 5-minute demo look like currently?
  - Main frontend and admin UI running as polished mock interfaces, with backend `/docs` shown separately as a mostly disconnected API skeleton.
- What would an impressive 10-minute demo require?
  - Real auth, live price/news ingestion, processed sentiment, scheduled anomaly alerts, real optimization results, real forecast charts, and admin pages backed by actual backend endpoints.
- Realistic completion timeline for each demo level:
  - UI-only mock walkthrough: available now.
  - Basic integrated demo: 4-7 working days.
  - Impressive integrated demo: 2-3 weeks.
═══════════════════════════════════════════════════
