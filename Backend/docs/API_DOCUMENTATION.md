# NEXUS API Documentation
## Version 1.0.0

Base URL: `http://localhost:8000`

---

## Authentication

All protected endpoints require a Bearer token in the header:

```
Authorization: Bearer <access_token>
```

### Get Token via Login
`POST /auth/login`

```json
Body:     { "identifier": "email@example.com", "password": "yourpassword" }
Response: { "access_token": "...", "refresh_token": "...", "role": "analyst" }
```

---

## Signup Flow (3 Steps)

### Step 1 — Send Verification Code
`POST /auth/send-code`

```
Params: full_name, identifier (email or phone), method (email or sms)
Response: { "message": "Code sent", "expires_in_minutes": 10 }
```

### Step 2 — Verify Code + Create Account
`POST /auth/register`

```json
Body: {
    "full_name":   "John Doe",
    "identifier":  "john@example.com",
    "password":    "Pass@123",
    "role":        "analyst",
    "verify_code": "123456"
}
Response: { "access_token": "...", "refresh_token": "..." }
```

### Step 3 — Login
`POST /auth/login`

```json
Body:     { "identifier": "john@example.com", "password": "Pass@123" }
Response: { "access_token": "...", "role": "analyst" }
```

---

## Prices

### Get Latest Prices
`GET /prices/latest`

```json
Response: [
    {
        "symbol":           "BTC",
        "price":            95000.00,
        "volume_24h":       42000000000,
        "price_change_24h": 2.4,
        "market_cap":       1870000000000,
        "timestamp":        "2026-05-08T12:00:00"
    }
]
```

### Get Price History
`GET /prices/history/{coin}?days=30`

```json
Response: [
    { "price": 94500.00, "timestamp": "2026-04-08T12:00:00" }
]
```

---

## Sentiment

### Get Sentiment Scores
`GET /sentiment/scores`

```json
Response: [
    {
        "coin":              "BTC",
        "sentiment_label":   "positive",
        "sentiment_score":   0.72,
        "articles_analyzed": 48
    }
]
```

### Get Sentiment News for Coin
`GET /sentiment/news/{coin}?limit=20`

```json
Response: [
    {
        "id":              1,
        "title":           "Bitcoin hits new high...",
        "url":             "https://...",
        "source":          "CoinDesk",
        "sentiment_label": "positive",
        "sentiment_score": 0.85,
        "published_at":    "2026-05-08T10:00:00"
    }
]
```

---

## Anomaly Detection

### Get Anomaly Alerts
`GET /anomaly/alerts`

```json
Response: [
    {
        "id":           1,
        "coin":         "BTC",
        "score":        0.91,
        "severity":     "high",
        "description":  "Unusual price movement detected",
        "acknowledged": false,
        "created_at":   "2026-05-08T09:00:00"
    }
]
```

### Acknowledge Alert
`POST /anomaly/alerts/{id}/acknowledge`

```json
Response: { "message": "Alert acknowledged" }
```

---

## Forecast

### Get Price Forecast
`GET /forecast/{coin}?days=14`

```json
Response: [
    {
        "date":            "2026-05-09",
        "predicted_price": 96200.00,
        "lower_bound":     93000.00,
        "upper_bound":     99400.00
    }
]
```

---

## Portfolio

### Get Portfolio
`GET /portfolio`

```json
Response: {
    "total_value": 125000.00,
    "total_pnl":   12500.00,
    "holdings": [
        {
            "id":          1,
            "symbol":      "BTC",
            "quantity":    0.85,
            "entry_price": 52000,
            "current_price": 95000,
            "pnl":         36550.00
        }
    ]
}
```

### Add Holding
`POST /portfolio/holdings`

```json
Body:     { "symbol": "BTC", "quantity": 0.5, "entry_price": 52000 }
Response: { "id": 1, "symbol": "BTC", "quantity": 0.5 }
```

### Update Holding
`PUT /portfolio/holdings/{id}`

```json
Body:     { "quantity": 1.0 }
Response: { "id": 1, "symbol": "BTC", "quantity": 1.0 }
```

### Delete Holding
`DELETE /portfolio/holdings/{id}`

```json
Response: { "message": "Holding deleted" }
```

### Optimize Portfolio
`GET /portfolio/optimize`

```json
Response: {
    "weights": { "BTC": 0.45, "ETH": 0.30, "SOL": 0.25 },
    "sharpe_ratio":          1.84,
    "expected_annual_return": 0.42
}
```

### Get Portfolio Metrics
`GET /portfolio/metrics`

```json
Response: {
    "sharpe_ratio":   1.84,
    "volatility_pct": 18.5,
    "avg_return_pct": 34.2
}
```

---

## Technical Analysis

### Get OHLCV Data
`GET /technical/{symbol}/ohlcv?days=90`

```json
Response: {
    "timestamps": ["2026-02-08", "2026-02-09"],
    "ohlcv": {
        "open":   [91000, 92500],
        "high":   [93000, 94200],
        "low":    [90500, 91800],
        "close":  [92500, 93700],
        "volume": [42000000000, 38000000000]
    }
}
```

### Get Technical Indicators
`GET /technical/{symbol}/indicators?indicators=sma,ema,rsi,macd,bb&days=90`

```json
Response: {
    "sma":  { "sma_20": [...], "sma_50": [...] },
    "ema":  { "ema_12": [...], "ema_26": [...] },
    "rsi":  { "rsi_14": [...] },
    "macd": { "macd": [...], "signal": [...], "histogram": [...] },
    "bb":   { "upper": [...], "middle": [...], "lower": [...] }
}
```

### Custom Indicator
`POST /technical/custom-indicator`

```json
Body: {
    "symbol":  "BTC",
    "formula": "result = close.rolling(20).mean()",
    "days":    90
}
Response: { "result": [...] }
```

---

## Users

### Get Current User
`GET /users/me`

```json
Response: {
    "id":          1,
    "email":       "user@example.com",
    "full_name":   "John Doe",
    "role":        "analyst",
    "is_active":   true,
    "is_verified": true,
    "created_at":  "2026-01-01T00:00:00"
}
```

### Update Current User
`PUT /users/me?full_name=NewName`

```json
Response: { "id": 1, "full_name": "NewName" }
```

### Admin Only

```
GET  /users/?role=analyst&is_active=true&page=1   — List all users
GET  /users/{id}                                   — Get user detail
PUT  /users/{id}/role?new_role=trader              — Change role
PUT  /users/{id}/toggle-status                     — Enable / disable account
```

---

## Admin Panel

All admin endpoints require `role: admin`. Prefix: `/admin`

| Method | Path                            | Description                  |
|--------|---------------------------------|------------------------------|
| GET    | /admin/dashboard-stats          | Summary counts and KPIs      |
| GET    | /admin/users                    | Paginated user list          |
| GET    | /admin/users/{id}               | User detail + audit history  |
| PUT    | /admin/users/{id}/role          | Change user role             |
| PUT    | /admin/users/{id}/toggle-status | Enable / disable account     |
| GET    | /admin/audit-logs               | System audit trail           |
| GET    | /admin/ai-models/status         | AI model status              |
| POST   | /admin/ai-models/retrain        | Trigger model retraining     |
| GET    | /admin/system/health            | CPU, memory, DB, scheduler   |
| POST   | /admin/system/trigger-job       | Trigger a scheduler job      |
| GET    | /admin/data/prices              | Paginated price records      |
| GET    | /admin/data/news                | Paginated news articles      |
| GET    | /admin/data/alerts              | Paginated anomaly alerts     |

---

## Health

### Health Check
`GET /health`

```json
Response: { "status": "healthy", "service": "NEXUS API", "version": "1.0.0" }
```

### System Status
`GET /status`

```json
Response: {
    "api":          "NEXUS v1.0.0",
    "status":       "running",
    "database":     "healthy",
    "prices_in_db": 390,
    "scheduler":    { "running": true, "jobs": 5 }
}
```

---

## Error Responses

All errors follow this format:

```json
{ "detail": "Human readable error message" }
```

Validation errors (422) return structured field errors:

```json
{
    "detail": "Validation failed",
    "errors": [
        { "field": "identifier", "message": "Field required" }
    ]
}
```

### Status Codes

| Code | Meaning               |
|------|-----------------------|
| 200  | OK                    |
| 201  | Created               |
| 400  | Bad Request           |
| 401  | Unauthorized          |
| 403  | Forbidden             |
| 404  | Not Found             |
| 422  | Validation Error      |
| 429  | Too Many Requests     |
| 500  | Internal Server Error |

---

## Demo Credentials

| Email              | Password        | Role    |
|--------------------|-----------------|---------|
| admin@nexus.app    | Admin@2026Nexus | admin   |
| demo@nexus.app     | Demo@2026       | analyst |
| trader@nexus.app   | Trader@2026     | trader  |

---

## Interactive Docs

- Swagger UI: `http://localhost:8000/docs`
- ReDoc:       `http://localhost:8000/redoc`
- OpenAPI JSON:`http://localhost:8000/openapi.json`
