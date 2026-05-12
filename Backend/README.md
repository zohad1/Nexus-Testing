# NEXUS Backend — Setup Guide
## AI-Powered Cryptocurrency Investment Intelligence Platform
## Version 1.0.0

---

## Quick Start

### 1. Install Python dependencies
```bash
cd Backend
pip install -r requirements.txt
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your credentials
```

### 3. Run demo setup (first time only)
```bash
python scripts/setup_demo.py
```
This creates all tables, demo users, and loads 90 days of price history.
Takes 5-10 minutes.

### 4. Start the server
```bash
uvicorn main:app --reload --port 8000
```

### 5. Open API docs
Visit http://localhost:8000/docs

---

## Demo Credentials

| Role    | Email               | Password         |
|---------|---------------------|------------------|
| Admin   | admin@nexus.app     | Admin@2026Nexus  |
| Analyst | demo@nexus.app      | Demo@2026        |
| Trader  | trader@nexus.app    | Trader@2026      |

---

## Environment Variables

Copy `.env.example` to `.env` and fill in:

### Required
```
SECRET_KEY=          # Generate: python -c "import secrets; print(secrets.token_hex(32))"
DATABASE_URL=        # Default: sqlite:///./nexus.db
```

### Email (Gmail SMTP)
```
MAIL_USERNAME=       # your.gmail@gmail.com
MAIL_PASSWORD=       # 16-char App Password (not regular password)
MAIL_FROM=           # same as MAIL_USERNAME
```

Getting Gmail App Password:
1. Enable 2FA on Google account
2. Go to myaccount.google.com/apppasswords
3. Create app password for "Mail"
4. Copy the 16-character password

### SMS (Twilio - Free Trial)
```
TWILIO_ACCOUNT_SID=  # From twilio.com/console
TWILIO_AUTH_TOKEN=   # From twilio.com/console
TWILIO_PHONE_NUMBER= # Free number from Twilio
```

Free trial: twilio.com/try-twilio (no credit card)

### Optional
```
NEWS_API_KEY=        # Free at newsapi.org (100 req/day)
DEBUG=True           # Set False for production
```

---

## Project Structure

```
Backend/
├── main.py              # FastAPI app entry point
├── database.py          # SQLAlchemy database setup
├── config.py            # Environment configuration
├── security.py          # JWT + bcrypt utilities
├── dependencies.py      # FastAPI dependencies
├── requirements.txt     # Python packages
├── .env                 # Your credentials (not in git)
├── .env.example         # Template for .env
├── models/              # SQLAlchemy database models
├── schemas/             # Pydantic request/response schemas
├── repositories/        # Database query functions
├── services/            # Business logic
├── routes/              # API endpoint definitions
├── ai/                  # AI model files
├── data/                # Data fetchers and scheduler
├── middleware/          # Custom middleware
├── scripts/             # Utility scripts
│   ├── setup_demo.py    # Full demo setup
│   ├── create_admin.py  # Create admin user only
│   ├── preload_history.py # Load price history only
│   └── security_check.py  # Check security config
├── docs/                # Documentation
│   ├── API_DOCUMENTATION.md
│   └── GMAIL_SETUP.md
└── logs/                # Application logs (auto-created)
```

---

## API Endpoints Summary

| Method | Path                          | Description         | Auth |
|--------|-------------------------------|---------------------|------|
| POST   | /auth/send-code               | Send verification code | No |
| POST   | /auth/register                | Create account      | No   |
| POST   | /auth/login                   | Login               | No   |
| GET    | /auth/me                      | Get profile         | Yes  |
| GET    | /prices/latest                | Live prices         | Yes  |
| GET    | /sentiment/scores             | AI sentiment        | Yes  |
| GET    | /anomaly/alerts               | Anomaly alerts      | Yes  |
| GET    | /forecast/{coin}              | Price forecast      | Yes  |
| GET    | /portfolio                    | User portfolio      | Yes  |
| POST   | /portfolio/holdings           | Add holding         | Yes  |
| GET    | /technical/{coin}/ohlcv       | Chart data          | Yes  |
| GET    | /technical/{coin}/indicators  | Indicators          | Yes  |
| GET    | /status                       | System status       | No   |
| GET    | /docs                         | API documentation   | No   |

---

## Running Scripts

```bash
# Full setup (run first time)
python scripts/setup_demo.py

# Create admin user only
python scripts/create_admin.py

# Load price history only
python scripts/preload_history.py

# Check security configuration
python scripts/security_check.py

# Test email and SMS
python scripts/test_email_sms.py
```

---

## Ports

| Service         | Port | URL                                            |
|-----------------|------|------------------------------------------------|
| FastAPI Backend | 8000 | http://localhost:8000                          |
| Main Frontend   | 5173 | http://localhost:5173                          |
| Admin Panel     | 5174 | http://localhost:5174/nexus-control-2026       |

---

## Tech Stack

- FastAPI 0.104+ with uvicorn
- SQLAlchemy ORM with SQLite
- JWT authentication (python-jose)
- bcrypt password hashing (passlib)
- Rate limiting (slowapi)
- APScheduler background jobs
- CoinGecko API (no key needed)
- NewsAPI (free tier)
- Twilio SMS (free trial)
- Gmail SMTP
- pandas-ta technical indicators
