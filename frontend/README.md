# Encore frontend

The React, TypeScript, Vite, and Tailwind app contains account registration,
sign-in, client-side sign-out, and a protected upcoming-events page.
Registration calls `POST /api/auth/register`; sign-in calls
`POST /api/auth/login` and stores its `accessToken` in local storage. The
shared API client attaches that token as a bearer token. The events page uses
`GET /api/events` and `GET /api/events/search` with the backend's name, venue,
category, date, and price query fields. Expired sessions are cleared and sent
back to sign-in. Booking and admin screens are not included yet.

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
