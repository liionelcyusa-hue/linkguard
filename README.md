# LinkGuard

Full-stack URL fraud and scam detection platform with Node.js API, React (Vite) dashboard, and MySQL database.

## Features

- URL analysis: SSL verification, phishing keywords, suspicious patterns, domain reputation, Google Safe Browsing, ML (Naive Bayes) classification
- User registration & JWT authentication
- Dashboard: scan URLs, fraud scores, history, alerts, analytics charts
- Admin panel: users, reports, API logs, activity logs
- MySQL database `fms` with full audit trail

## Prerequisites

- Node.js 18+
- MySQL 8+ (running locally)

## Setup

### 1. Database

```bash
cd backend
cp .env.example .env
# Edit .env with your MySQL password
npm install
npm run init-db
```

### 2. Backend

```bash
cd backend
npm run dev
```

API: http://localhost:5000

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:5173

## Default accounts

| Role  | Email            | Password   |
|-------|------------------|------------|
| Admin | admin@fms.local  | Admin@123  |
| Demo  | demo@fms.local   | Demo@123   |

## Google Safe Browsing (optional)

Add your API key to `backend/.env`:

```
GOOGLE_SAFE_BROWSING_API_KEY=your_key_here
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register |
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Current user |
| POST | /api/scans/analyze | Analyze URL |
| GET | /api/scans/history | Scan history |
| GET | /api/analytics/dashboard | Dashboard stats |
| GET | /api/alerts | User alerts |
| GET | /api/admin/* | Admin routes |
