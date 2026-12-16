# rydr admin

Next.js operations console for rydr. It uses the existing admin APIs exposed through the Spring Cloud Gateway.

## Features

- Admin sign-in with the `ROLE_ADMIN` account
- Overview dashboard with users, drivers, trips, and payments statistics
- Paginated users list and user detail
- Driver list with verification filters and verify/unverify actions
- Paginated trips list with status, customer, and driver filters
- Trip detail view
- Paginated payments list with stats, payment detail, and provider references

## Requirements

- Node.js 20+
- rydr gateway running at `http://localhost:8080`
- Bootstrap admin account created by `user-service` (`AdminInitializer`)

## Setup

```bash
cd admin
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

On Windows PowerShell:

```powershell
cd admin
npm install
Copy-Item .env.example .env.local
npm run dev
```

## Environment

```text
NEXT_PUBLIC_API_URL=http://localhost:8080
```

If `NEXT_PUBLIC_API_URL` is omitted, the app defaults to `http://localhost:8080`.

## Scripts

```bash
npm run dev      # development server
npm run build    # production build and type check
npm run start    # serve the production build
npm run lint     # ESLint
```

## Authentication

- Login calls `POST /api/auth/login`
- The app checks `GET /api/users/me` and requires `ROLE_ADMIN`
- Access and refresh tokens are stored in browser `localStorage`
- Expired access tokens are refreshed automatically through `POST /api/auth/refresh`
- Non-admin accounts are rejected

## Pages

```text
/login
/                    Overview
/users               Users list
/users/[id]          User detail
/drivers             Driver verification
/trips               Trips with filters
/trips/[id]          Trip detail
/payments            Payments and stats
/payments/[id]       Payment detail
```

## Tech stack

- Next.js 16 App Router
- React 19
- TypeScript
- TanStack Query
- Plain CSS with the rydr monochrome light design tokens
