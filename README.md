# Inventory Control Web App

Next.js web dashboard for the Inventory Control assessment. It uses the Express API in `../inventory_backend`.

## Requirements

- Node.js 20.9 or newer and npm
- PostgreSQL 14 or newer

## Run locally

### 1. Configure and start the API

From the repository root:

```bash
cd inventory_backend
npm ci
cp .env.example .env
```

Edit `inventory_backend/.env` for your local PostgreSQL connection. Set `DATABASE_URL` to the database to migrate and seed, and replace `JWT_SECRET` with a private random value. Then run:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

The API listens on `http://localhost:4000` by default. The seed creates local demo accounts:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@inventory.local` | `Admin@123` |
| Staff | `staff@inventory.local` | `Staff@123` |

Use these credentials only with a local development database.

### 2. Configure and start the web app

In a second terminal, from the repository root:

```bash
cd inventory_web
npm ci
cp .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_API_URL` in `.env.local` to the API origin (default: `http://localhost:4000`). Open [http://localhost:3000](http://localhost:3000).

For production builds, `NEXT_PUBLIC_API_URL` must be set to the deployed API origin. Do not commit `.env`, `.env.local`, or production secrets.

## Checks

Run these from `inventory_web`:

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

The web tests are Vitest and React Testing Library unit tests. Backend API integration tests are in `inventory_backend` and can be run there with `npm run test:integration` after configuring `TEST_DATABASE_URL`.

## Main routes

- `/` — dashboard summary
- `/products` — searchable and filterable product catalog
- `/products/new` and `/products/[id]/edit` — Admin product forms
- `/inventory` — stock adjustments and movement ledger
- `/sales` — sales history
- `/sales/new` — multi-product sale creation
- `/sales/[id]` — sale details and Admin cancellation

The API's OpenAPI documentation is served by the backend. See `inventory_backend/src/config/openapi.ts` for the documented endpoints.
