# Encore — Event Ticket Booking

Encore is a full-stack event ticket booking application. Users can discover upcoming events, book seats, and manage their bookings; administrators can manage event details and seat inventory.

## Features

- Register and sign in with JWT authentication.
- Browse and search events by name, venue, category, date range, and price range.
- Book one or more tickets, with availability and total price shown before confirmation.
- View personal bookings and cancel eligible bookings.
- Administer events: create, edit, add seats, and delete after confirmation.
- Display event times in India Standard Time (IST).
- Seed repeatable sample events without deleting existing data.

## Tech stack

- **Backend:** NestJS, TypeScript, Prisma, PostgreSQL
- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Tests:** Jest for the backend; Vitest and React Testing Library for the frontend
- **CI:** GitHub Actions, including a PostgreSQL service for backend integration tests

## Repository structure

```text
.
├── backend/
│   ├── prisma/                 # Prisma schema and database migrations
│   ├── scripts/                # Event seed and admin-promotion scripts
│   └── src/
│       ├── auth/               # Registration, login, and JWT
│       ├── bookings/           # Booking and cancellation
│       └── events/             # Event routes and administration
├── frontend/
│   └── src/
│       ├── auth/               # Client-side session and role data
│       ├── bookings/           # Booking response types
│       ├── components/         # Shared layout and UI
│       ├── events/             # Event cards and types
│       ├── lib/                # API and formatting helpers
│       └── pages/              # Auth, events, bookings, and admin screens
├── docs/
│   ├── screenshots/
│   └── test-report.md
├── docker-compose.yml          # Local PostgreSQL service
└── .github/workflows/ci.yml
```

## Setup from a fresh clone

### Prerequisites

- Git
- Docker with the Compose plugin
- Node.js **20.19+ on the 20.x line, or 22.12+** and npm (the backend and Vite declare these supported ranges)

The local Compose service listens on host port `5433` and creates the `event_ticket_booking` database. The example database credentials are for local development only.

### Windows (PowerShell)

```powershell
git clone https://github.com/bhawana26/event-ticket-booking-system.git
Set-Location event-ticket-booking-system
docker compose up -d postgres
Copy-Item backend\.env.example backend\.env
notepad backend\.env
```

Set `JWT_SECRET` in `backend\.env` to a randomly generated value. Generate one with:

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

In a backend terminal, install dependencies, generate the Prisma client, apply the checked-in migrations, and optionally seed sample events:

```powershell
Set-Location backend
npm.cmd ci
npm.cmd run prisma:generate
npx.cmd prisma migrate deploy
npm.cmd run seed:events
npm.cmd run start:dev
```

In a separate terminal, start the frontend:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open the local URL printed by Vite (by default, `http://localhost:5173`). Vite proxies `/api` requests to the backend at `http://127.0.0.1:3000`.

### macOS and Linux

```sh
git clone https://github.com/bhawana26/event-ticket-booking-system.git
cd event-ticket-booking-system
docker compose up -d postgres
cp backend/.env.example backend/.env
${EDITOR:-vi} backend/.env
```

Set `JWT_SECRET` in `backend/.env` to a randomly generated value. Generate one with:

```sh
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

In a backend terminal:

```sh
cd backend
npm ci
npm run prisma:generate
npx prisma migrate deploy
npm run seed:events
npm run start:dev
```

In a separate terminal:

```sh
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite (by default, `http://localhost:5173`). Vite proxies `/api` requests to the backend at `http://127.0.0.1:3000`.

### Create an administrator

Register an account through the frontend first. Then, from `backend/`, promote that existing account:

```powershell
npm.cmd run user:promote-admin -- admin@example.com
```

On macOS or Linux, use `npm run user:promote-admin -- admin@example.com`. Replace the example address with the registered account's email. The user must sign in again to receive a token with the updated role.

### Sample events

`npm run seed:events` creates the sample events if their stable demo codes are absent and updates only the scheduled time of matching seeded events. It does not delete existing data. The same command works on Windows as `npm.cmd run seed:events`.

## Deployment

### Backend on Render

Create a Render web service with `backend/` as its root directory:

- **Build command:** `npm ci && npm run prisma:generate && npm run build`
- **Start command:** `npm run start:prod`

Set `DATABASE_URL` and `JWT_SECRET` in the Render service's environment settings. Apply Prisma migrations to the production database with `npx prisma migrate deploy` before serving traffic. The backend listens on Render's `PORT` environment variable, falling back to port `3000` for local development.

### Frontend on Vercel

Set the Vercel project's root directory to `frontend/`, build command to `npm run build`, and output directory to `dist`. Before deploying, replace `https://your-render-service.onrender.com` in [vercel.json](./frontend/vercel.json) with the actual Render service origin. The rewrites send `/api/*` requests to Render and route other paths to the SPA entry point.

## Live Demo 

Frontend: https://event-ticket-booking-system-gold-kappa.vercel.app
Backend API: https://event-ticket-booking-system-1-ey59.onrender.com/api

Hosted on free plans, so the first request may take about a minute.
The free database expires 30 days after creation.

## API

The API base path is `/api`. Send `Authorization: Bearer <access-token>` for protected routes. Registration and login are public; event and booking routes require a JWT. Admin event mutations are also guarded by the backend's admin-role guard.

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register with `{ "email": "...", "password": "..." }` |
| `POST` | `/api/auth/login` | Public | Sign in with `{ "email": "...", "password": "..." }`; returns `accessToken` |
| `GET` | `/api/events` | JWT | List upcoming events |
| `GET` | `/api/events/search` | JWT | Search with optional `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice` |
| `GET` | `/api/events/:id` | JWT | Get an event |
| `POST` | `/api/events` | Admin | Create an event using the `CreateEventDto` fields |
| `PUT` | `/api/events/:id` | Admin | Replace event details using the `CreateEventDto` fields |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats with `{ "seats": 1 }` |
| `POST` | `/api/events/:id/book` | JWT | Book tickets with `{ "tickets": 1 }` |
| `GET` | `/api/bookings/me` | JWT | List the signed-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | JWT | Cancel an eligible booking owned by the signed-in user |

`CreateEventDto` fields are `code`, `name`, `venue`, `category`, `ticketPrice`, `availableSeats`, and ISO-8601 `startsAt`. The frontend event form accepts a date and time in IST and converts it to the correct ISO instant. Event and booking responses include their event dates as ISO strings.

## Design decisions

- **Preventing overselling:** booking decrements seats with an atomic conditional database update inside a Prisma transaction. A booking is created only when the event is in the future and has enough seats.
- **Price accuracy:** booking totals are calculated with Prisma decimal arithmetic and stored at booking time.
- **Cancellation safety:** only the booking owner can cancel before the event starts. The status transition and seat restoration run transactionally, and the conditional status update prevents a second cancellation from restoring seats twice.
- **Deletion safety:** the event-to-booking relation uses restrictive deletion. The API returns `409 Conflict` when an event has bookings rather than deleting booking history.
- **Admin security:** the frontend uses the JWT role claim to show or hide admin UI. This is only a UI convenience; the backend guards admin mutations independently.
- **Time zones:** event timestamps are stored as instants in PostgreSQL. Admin-entered wall times are interpreted as IST (`UTC+05:30`) and event times are displayed in IST.

## Screenshots

**Sign in and create an account**

![Login screen](docs/screenshots/login.png)

**Search and filter upcoming events**

![Events page with search filters and event cards](docs/screenshots/events-page.png)

**Browse event cards and ticket availability**

![Event cards with booking controls and availability badges](docs/screenshots/booking.png)

**Review bookings and cancellation status**

![My bookings page](docs/screenshots/my-bookings.png)

**Create and manage events as an administrator**

![Admin event management page](docs/screenshots/admin-events.png)

## Tests

See [the test report](docs/test-report.md) for the backend and frontend test results and coverage from the recorded run.

For local backend integration tests, the `BOOKING_TEST_DATABASE_URL` must point to a dedicated PostgreSQL database whose name ends in `_test`. The Compose file creates only the development database. To create and migrate the test database:

```sh
docker compose exec postgres psql -U ticket_user -d event_ticket_booking -c "CREATE DATABASE event_ticket_booking_test;"
```

From `backend/`, apply migrations to that database. On PowerShell:

```powershell
$env:DATABASE_URL = "postgresql://ticket_user:ticket_password@localhost:5433/event_ticket_booking_test?schema=public"
npx.cmd prisma migrate deploy
Remove-Item Env:DATABASE_URL
```

On macOS or Linux:

```sh
DATABASE_URL="postgresql://ticket_user:ticket_password@localhost:5433/event_ticket_booking_test?schema=public" npx prisma migrate deploy
```

Then run the full backend suite from `backend/` (the preload reads `backend/.env`, including `JWT_SECRET` and `BOOKING_TEST_DATABASE_URL`):

```sh
node -r dotenv/config ./node_modules/jest/bin/jest.js --coverage --runInBand
```

Run the frontend suite with coverage from `frontend/`:

```sh
npm test -- --coverage
```

The normal frontend checks are `npm run lint`, `npm test`, and `npm run build`.

## My AI Usage

- GitHub Copilot

**My reflection:**
**Tools**
- **GitHub Copilot (VS Code):** generated most of the code and tests, and helped debug.

**How I worked**
For each backend feature, I asked for failing tests first, then the implementation. I ran the commands and committed each step.

**What went wrong and was fixed**
- The first database schema was missing required fields, which we caught by checking it against the brief.
- Editing an already applied migration (on Claude's advice) caused a registration error. An additive migration fixed it.
- Copilot added a test-only switch to the app code, which was removed.
- Tests passed while the real app had a doubled `/api` route, found by calling the running API.

**Reflection**
AI made me much faster, especially with NestJS and React, which were new to me. It also made mistakes, so passing tests were not enough: I had to run the real app and check the results.

