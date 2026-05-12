# NEXUS Selenium Test Suite

160+ tests across 18 sections covering the full NEXUS platform.

## Prerequisites

```bash
pip install selenium webdriver-manager pytest pytest-html
```

Chrome must be installed. ChromeDriver is managed automatically by `webdriver-manager`.

## Running Tests

```bash
# From the Backend/ directory

# All tests (headed browser)
python tests/run_tests.py

# Headless (CI-friendly)
python tests/run_tests.py --headless

# API tests only (no browser)
python tests/run_tests.py --api-only

# Filter by name
python tests/run_tests.py -k dashboard
python tests/run_tests.py -k "admin or upgrade"

# HTML report
python tests/run_tests.py --html

# Custom URLs
python tests/run_tests.py --url http://localhost:5173 --admin-url http://localhost:5174/nexus-control-2026
```

## Environment Variables

| Variable           | Default                                      | Description          |
|--------------------|----------------------------------------------|----------------------|
| `NEXUS_URL`        | `http://localhost:5179`                      | Frontend URL         |
| `NEXUS_ADMIN_URL`  | `http://localhost:5178/nexus-control-2026`   | Admin panel URL      |
| `NEXUS_API_URL`    | `http://localhost:8000`                      | Backend API URL      |
| `NEXUS_ADMIN_EMAIL`| `uhad@nexus.app`                             | Admin login email    |
| `NEXUS_ADMIN_PASS` | `Nexus@2026`                                 | Admin login password |
| `NEXUS_DEMO_EMAIL` | `demo@nexus.app`                             | Demo analyst email   |
| `NEXUS_DEMO_PASS`  | `Demo@2026`                                  | Demo analyst password|

## Test Sections

| Section | Class                   | Tests | Description                          |
|---------|-------------------------|-------|--------------------------------------|
| 1       | Fixtures                | —     | Browser and auth setup               |
| 2       | TestBackendHealth       | 10    | API health, routes, CORS             |
| 3       | TestLandingPage         | 15    | Navbar, hero, pricing, footer        |
| 4       | TestAuthentication      | 18    | Login, signup flow, API auth         |
| 5       | TestDashboard           | 12    | Sidebar, KPIs, navigation            |
| 6       | TestMarketHub           | 6     | Asset list, prices, search           |
| 7       | TestSentimentPage       | 4     | Gauge, social data                   |
| 8       | TestAnomalyMonitor      | 8     | Table, severity, pagination          |
| 9       | TestFeatureLock         | 10    | Analyst locked from trader features  |
| 10      | TestPortfolioPage       | 7     | Holdings, PnL, chart                 |
| 11      | TestTechnicalAnalysis   | 14    | Chart, indicators, chatbot           |
| 12      | TestSettingsPage        | 8     | Profile, plan, password              |
| 13      | TestGetStartedFlow      | 10    | Plan selection, OTP, validation      |
| 14      | TestAdminPanel          | 12    | Dashboard, users, upgrade requests   |
| 15      | TestAPIIntegration      | 18    | Full API coverage via requests       |
| 16      | TestRateLimiting        | 2     | Login and send-code rate limits      |
| 17      | TestResponsiveDesign    | 3     | Mobile, tablet, desktop              |
| 18      | TestNavigationFlow      | 5     | Routing, protected routes, 404       |

## Results

Results are saved to `tests/test_results.json` after each run with pass/fail/skip counts.

## Notes

- Tests that depend on a demo user (`demo@nexus.app`) will `SKIP` if the user doesn't exist.
  Create one: `python scripts/create_demo_user.py`
- OTP/email verification tests are marked `SKIP` — they require real email delivery.
- The `TestFeatureLock` section requires the demo user to be `analyst` role.
