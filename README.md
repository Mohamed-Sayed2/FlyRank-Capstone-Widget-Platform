# FlyRank Capstone Widget Platform

## Overview

FlyRank is an embeddable lead-capture platform. Owners authenticate and manage widgets; customer websites load a public, cached, versioned widget; visitors submit leads cross-origin; submissions are validated, rate-limited, spam-protected, geo-enriched with fallback, persisted with tenant isolation, and followed by a safe background email side effect.

## Architecture

```text
Owner / Admin
  |
  v
Auth API (JWT)
  |
  +--> Widget CRUD --------------------+
  |                                    |
  |                                    v
  |                               PostgreSQL
  |                               (Prisma)
  |
  +--> Dashboard API

Customer website (different origin)
  |
  +--> <script src="http://localhost:3000/widget.js?id=PUBLIC_ID"></script>
          |
          +--> versioned widget.v1.js
          +--> cached public config
          +--> render form + hidden honeypot
          +--> CORS submission
                  |
                  +--> boundary validation
                  +--> rate limiting
                  +--> spam protection
                  +--> geo A -> B -> null
                  +--> transaction: submission + event
                  +--> background worker -> email/retry/failure
```

## Stack

- Node.js + Express
- PostgreSQL + Prisma
- JWT + bcrypt
- Zod
- Jest + Supertest
- Resend for the optional email side effect

## Setup

```bash
npm install
```

Create `.env` from `.env.example` and set a real local `DATABASE_URL` and `JWT_SECRET`.

Apply migrations:

```bash
npx prisma migrate deploy
```

Seed demo data:

```bash
npm run seed
```

Run the API:

```bash
npm run dev
```

Run tests:

```bash
npm test -- --runInBand
```

## Customer second-origin demo

Serve the plain customer page on another origin:

```bash
npx serve customer-site -l 5500
```

Open:

```text
http://localhost:5500
```

Replace the `PUBLIC_ID` in `customer-site/index.html` with the ID printed by `npm run seed`.

## API

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`

### Authenticated widget management

- `POST /api/widgets`
- `GET /api/widgets`
- `GET /api/widgets/:id`
- `PUT /api/widgets/:id`
- `DELETE /api/widgets/:id`
- `GET /api/widgets/:id/embed`

### Public widget delivery

- `GET /api/public/widgets/:publicId/config`
- `GET /widget.js`
- `GET /widget.v1.js`

### Public submission

- `OPTIONS /api/public/submissions`
- `POST /api/public/submissions`

Submission retries can include:

```http
Idempotency-Key: <unique-key>
```

### Dashboard

- `GET /api/dashboard`

Dashboard response includes counts, seven-day timeline, per-widget statistics, geo breakdown, email event status, and recent submissions.

### Submission management

- `GET /api/widgets/:widgetId/submissions`
- `GET /api/widgets/:widgetId/submissions/:submissionId`
- `GET /api/widgets/:widgetId/submissions/export`

## Security / resilience

- Authentication and tenant isolation on owner APIs.
- Dynamic submission validation against the widget's configured fields.
- JSON payload limit with `413` handling.
- Rate limiting with `429` responses.
- Hidden honeypot spam control.
- Geo Provider A -> Provider B -> null fallback.
- Submission persistence is independent from email failure.
- Email processing runs in a background worker with bounded retries.
- Idempotency keys prevent duplicate submissions for retried requests.
- Secrets belong in `.env`; `.env` and `.env.local` are ignored by Git.

## Honest limitations

- The background worker is intentionally lightweight and in-process for the capstone. It is not a durable distributed queue.
- Webhook delivery is implemented as an optional background side effect when `WEBHOOK_URL` is configured. Failed webhook delivery is recorded as a failed event and does not fail the stored submission. Internal notifications remain out of scope.
- The customer site is intentionally a local second-origin demo, not a hosted production site.
- Geo providers are mocked in automated tests; real providers are intended for manual development/demo use.
