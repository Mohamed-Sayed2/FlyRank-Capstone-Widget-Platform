FlyRank Capstone Widget Platform

Overview

FlyRank is an embeddable lead-capture platform. Owners authenticate and manage widgets; customer websites load a public, cached, versioned widget; visitors submit leads cross-origin; submissions are validated, rate-limited, spam-protected, geo-enriched with fallback, persisted with tenant isolation, and followed by a safe background email side effect.

Architecture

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

Stack

Node.js + Express

PostgreSQL + Prisma

JWT + bcrypt

Zod

Jest + Supertest

Resend for the optional email side effect

Setup

npm install

Create .env from .env.example and set a real local DATABASE_URL and JWT_SECRET.

Apply migrations:

npx prisma migrate deploy

Seed demo data:

npm run seed

Run the API:

npm run dev

Run tests:

npm test -- --runInBand

Demo credentials

After running npm run seed, the seed script prints the demo admin credentials and the public widget ID.

Current demo credentials:

Email: demo@flyrank.local
Password: FlyRankDemo123!

The password is for local/demo use only and should not be used as a production credential.

Opening the Dashboard / Authenticated API

The backend currently exposes the dashboard through the API endpoint:

GET http://localhost:3000/api/dashboard

The endpoint requires the JWT token returned by the login endpoint.

1. Start the API

npm run dev

The API should be available at:

http://localhost:3000

2. Login and get the token

PowerShell:

$login = Invoke-RestMethod -Method Post `
  -Uri "http://localhost:3000/api/auth/login" `
  -ContentType "application/json" `
  -Body '{"email":"demo@flyrank.local","password":"FlyRankDemo123!"}'

$token = $login.data.token

$token

You can also check the returned object:

$login | Format-List *

3. Open the dashboard API

Use the token:

$dashboard = Invoke-RestMethod -Method Get `
  -Uri "http://localhost:3000/api/dashboard" `
  -Headers @{ Authorization = "Bearer $token" }

$dashboard | Format-List *

You can also test the widgets endpoint:

$widgets = Invoke-RestMethod -Method Get `
  -Uri "http://localhost:3000/api/widgets" `
  -Headers @{ Authorization = "Bearer $token" }

$widgets | Format-List *

Note: /api/dashboard is an API endpoint. If a separate frontend dashboard page is provided in the project, run that frontend according to its own instructions and use the same JWT authentication flow.

Customer second-origin demo

Serve the plain customer page on another origin:

npx serve customer-site -l 5500

Open:

http://localhost:5500

Replace the PUBLIC_ID in customer-site/index.html with the public widget ID printed by npm run seed.

Example:

http://localhost:3000/widget.js?id=YOUR_PUBLIC_ID

The public ID is different from the internal widget database ID.

Creating and testing a widget

Authenticated widget creation requires a valid JWT token.

Example PowerShell body:

$widgetBody = @{
    title = "Test Widget"
    type = "FORM"
    buttonText = "Submit"
    fields = @(
        @{
            name = "name"
            label = "Name"
            type = "text"
            required = $true
        },
        @{
            name = "email"
            label = "Email"
            type = "email"
            required = $true
        }
    )
} | ConvertTo-Json -Depth 5

$widget = Invoke-RestMethod -Method Post `
  -Uri "http://localhost:3000/api/widgets" `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType "application/json" `
  -Body $widgetBody

$widget.data | Format-List *

Use the returned publicId for the public widget configuration endpoint:

GET /api/public/widgets/:publicId/config

For submissions, the public submission endpoint expects the widget's internal id as widgetId, not the publicId.

Example:

$submissionBody = @{
    widgetId = $widget.data.id
    data = @{
        name = "Mohamed"
        email = "mohamed241sayed@gmail.com"
    }
} | ConvertTo-Json -Depth 5

$submission = Invoke-RestMethod -Method Post `
  -Uri "http://localhost:3000/api/public/submissions" `
  -ContentType "application/json" `
  -Body $submissionBody

$submission | Format-List *

Submission retries can include:

Idempotency-Key: <unique-key>

Email configuration (Resend)

Email sending is an optional background side effect.

The project uses Resend for email delivery. For local/demo testing, configure the Resend variables in .env according to .env.example.

Example:

RESEND_API_KEY=your_resend_api_key
RESEND_FROM=onboarding@resend.dev

Important: Resend testing restriction

With a Resend account that has not verified a sending domain, Resend may allow testing only to the account owner's verified/testing email address. An arbitrary address such as:

example.com

may be rejected.

If another person wants to run the project:

Create/use their own Resend account.

Generate their own API key.

Put the API key in their local .env.

Set the recipient/testing email to an address allowed by their Resend account.

For production or sending to arbitrary recipients, verify a domain in Resend and use a from address belonging to that verified domain.

Never commit the API key to GitHub or put it directly in source code.

Example local .env:

RESEND_API_KEY=re_xxxxxxxxxxxxxxxxx
RESEND_FROM=onboarding@resend.dev

The exact allowed testing recipient and sender configuration depend on the Resend account. If the API returns a message saying that only the account's own email can receive testing emails, use that account email for the test or verify a sending domain.

API

Authentication

POST /api/auth/register

POST /api/auth/login

Authenticated widget management

POST /api/widgets

GET /api/widgets

GET /api/widgets/:id

PUT /api/widgets/:id

DELETE /api/widgets/:id

GET /api/widgets/:id/embed

Public widget delivery

GET /api/public/widgets/:publicId/config

GET /widget.js

GET /widget.v1.js

Public submission

OPTIONS /api/public/submissions

POST /api/public/submissions

Dashboard

GET /api/dashboard

Dashboard response includes counts, seven-day timeline, per-widget statistics, geo breakdown, email event status, and recent submissions.

Submission management

GET /api/widgets/:widgetId/submissions

GET /api/widgets/:widgetId/submissions/:submissionId

GET /api/widgets/:widgetId/submissions/export

Security / resilience

Authentication and tenant isolation on owner APIs.

Dynamic submission validation against the widget's configured fields.

JSON payload limit with 413 handling.

Rate limiting with 429 responses.

Hidden honeypot spam control.

Geo Provider A -> Provider B -> null fallback.

Submission persistence is independent from email failure.

Email processing runs in a background worker with bounded retries.

Idempotency keys prevent duplicate submissions for retried requests.

Secrets belong in .env; .env and .env.local are ignored by Git.

Honest limitations

The background worker is intentionally lightweight and in-process for the capstone. It is not a durable distributed queue.

Webhook delivery is implemented as an optional background side effect when WEBHOOK_URL is configured. Failed webhook delivery is recorded as a failed event and does not fail the stored submission. Internal notifications remain out of scope.

The customer site is intentionally a local second-origin demo, not a hosted production site.

Geo providers are mocked in automated tests; real providers are intended for manual development/demo use.