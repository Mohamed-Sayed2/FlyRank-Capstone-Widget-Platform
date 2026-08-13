# Build Log

## AI-assisted work

AI was used to audit the existing backend, identify missing requirements, and add the smallest necessary code required by the official capstone document.

## Existing work already present

The project already contained the core backend foundation:

- JWT auth
- bcrypt hashing
- widget CRUD
- public widget config
- public submission API
- geo fallback service
- submission events
- dashboard
- CSV export
- Prisma schema
- CORS and rate limiting

## Changes made

- Added widget embed endpoint and provider-safe snippet generation.
- Added versioned widget asset at `widget.v1.js`.
- Added cache headers for public config and versioned widget script.
- Added project documentation files: `README.md`, `capstone.yaml`, `EVIDENCE.md`, and `BUILDLOG.md`.
- Updated `.env.example` to include all required runtime configuration values.

## Design decisions

- Kept the current architecture intact and added minimal required endpoints/assets.
- Did not add Redis, websockets, or unrelated stretch features.
- The email path remains asynchronous in spirit and fails gracefully without rejecting public submissions.

## Manual verification

The server was started with `npm run dev` and a live HTTP smoke test was run against the app to validate registration, login, widget creation, public config, public submissions, dashboard, list endpoints, detail endpoints, and CSV export.

## Honest note

Real email delivery requires a valid `RESEND_API_KEY` and configured sender domain. Without those credentials, email delivery fails gracefully rather than breaking the submission flow.
