# Encore frontend

The React, TypeScript, Vite, and Tailwind app contains account registration,
sign-in, client-side sign-out, a protected upcoming-events page, booking and
cancellation flows, a My Bookings page, and an admin event-management page.
Registration calls `POST /api/auth/register`; sign-in calls
`POST /api/auth/login` and stores its `accessToken` in local storage. The
shared API client attaches that token as a bearer token. The events page uses
`GET /api/events` and `GET /api/events/search` with the backend's name, venue,
category, date, and price query fields. The admin screen reads the role claim
from the access token to control visibility; backend guards still enforce
authorization. Event date and time entry and display use IST. Expired sessions
are cleared and sent back to sign-in.

## Local development

1. Start the backend from `backend/` with `npm run start:dev`.
2. From `frontend/`, install dependencies and start Vite:

   ```sh
   npm ci
   npm run dev
   ```

Vite proxies `/api` requests to `http://127.0.0.1:3000`, so the backend and
frontend can run on separate local ports without enabling backend CORS.

## Checks

```sh
npm run lint
npm test
npm run build
```

Frontend coverage is available with:

```sh
npm test -- --coverage
```
