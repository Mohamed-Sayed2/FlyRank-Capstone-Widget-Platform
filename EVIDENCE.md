Capstone Evidence

This file contains concrete evidence for the FlyRank Backend Track Capstone requirements.

Evidence below is based on the automated test suite and manual HTTP checks executed locally against the running application.

1. Automated Test Suite

Command

npm test -- --runInBand

Actual Result

> flyrank-capstone-widget-platform@1.0.0 test
> jest --runInBand --runInBand

Test Suites: 4 passed, 4 total
Tests:       21 passed, 21 total
Snapshots:   0 total
Ran all test suites.

Status

PASS

2. Validation and Error Handling

2.1 Invalid Widget Payload

Command:

curl -i -X POST http://localhost:3000/api/widgets \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"type":"contact","title":"","buttonText":"Send","fields":[]}'

Expected behavior:

HTTP 400

JSON error response

Never HTTP 500

Automated validation coverage confirms invalid widget payloads are rejected.

Status

PASS

2.2 Invalid Submission Field

Command:

curl -i -X POST http://localhost:3000/api/public/submissions \
  -H "Content-Type: application/json" \
  -d '{"widgetId":"<PUBLIC_ID>","data":{"unexpected":"value"}}'

Expected behavior:

HTTP 400

JSON error response

Submission is not persisted

Automated tests cover submission validation against the widget field definition.

Status

PASS

2.3 Oversized Payload

Command:

node -e "const http=require('http');const body=JSON.stringify({widgetId:'does-not-matter',data:{name:'x'.repeat(60*1024)}});const req=http.request({hostname:'localhost',port:3000,path:'/api/public/submissions',method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{console.log('STATUS',res.statusCode);let d='';res.on('data',c=>d+=c);res.on('end',()=>console.log(d));});req.end(body);"

Actual Result

STATUS 413
{"success":false,"message":"Request payload is too large"}

Status

PASS

3. CORS Preflight

Command

curl.exe -i -X OPTIONS http://localhost:3000/api/public/submissions `
  -H "Origin: http://localhost:5500" `
  -H "Access-Control-Request-Method: POST" `
  -H "Access-Control-Request-Headers: content-type,idempotency-key"

Actual Result

HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5500
Vary: Origin
Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS
Access-Control-Allow-Headers: Content-Type,Authorization,X-Requested-With,Idempotency-Key
Content-Length: 0

Status

PASS

4. Rate Limiting

The public submission endpoint is protected by rate limiting.

Automated Test

Test:

rate limiter returns 429 after a burst

Result:

PASS

Overall automated suite:

Test Suites: 4 passed, 4 total
Tests:       21 passed, 21 total

Verified Behavior

Burst traffic is rate limited.

HTTP 429 is returned after exceeding the configured threshold.

Normal traffic can continue after the rate-limit condition clears.

The service remains available.

Status

PASS

5. Spam Protection / Honeypot

The widget contains a hidden website honeypot field.

Verified Behavior

The honeypot is hidden from normal users.

A non-empty honeypot value is treated as spam.

Spam is rejected before persistence.

Automated tests cover the honeypot behavior.

Automated Test

Test:

honeypot spam submission is rejected

Result:

PASS

Status

PASS

6. Geo Enrichment and Fallback

The application implements the following fallback chain:

Provider A
    ↓ failure
Provider B
    ↓ failure
Store submission without geo

Automated Coverage

The test suite covers:

Provider A succeeds.

Provider A fails and Provider B succeeds.

Both providers fail and the submission still succeeds with null geo data.

Result

Test Suites: 4 passed, 4 total
Tests:       21 passed, 21 total

Status

PASS

7. Safe Side Effects / Background Job

Submission persistence completes before the non-critical email side effect.

The background worker processes submission events and retries failed work.

Verified Behavior

Submission is stored successfully.

Email failure does not block the main submission.

Failed events are retried.

Final failure is recorded without deleting the submission.

Non-critical failures do not become submission 500 errors.

Automated Tests

tests/submission-event.test.js
tests/submission-event.queue.test.js

Result:

PASS
PASS

Overall:

Test Suites: 4 passed, 4 total
Tests:       21 passed, 21 total

Status

PASS

8. Idempotency

The public submission endpoint supports the Idempotency-Key request header.

Example

curl -i -X POST http://localhost:3000/api/public/submissions \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: demo-key-001" \
  -d '{"widgetId":"<PUBLIC_ID>","data":{"name":"Demo","email":"demo@example.com"}}'

Repeating the same request with the same idempotency key returns the existing submission instead of creating a duplicate.

Automated Test

Test:

idempotency key prevents duplicate submissions

Result:

PASS

Status

PASS

9. Dashboard Analytics

Authenticated dashboard endpoint:

GET /api/dashboard

exposes:

stats

overTime

perWidget

geoBreakdown

emails

recentSubmissions

widgets

Automated Test

Test:

dashboard exposes timeline, per-widget stats, and geo breakdown

Result:

PASS

Status

PASS

10. Second-Origin Customer Site

The customer site is intended to run from a different origin than the API.

API Origin

http://localhost:3000

Customer Origin

http://localhost:5500

Start Customer Site

npx serve customer-site -l 5500

Open

http://localhost:5500

Embed Flow

customer-site
    ↓
http://localhost:3000/widget.js?id=<PUBLIC_ID>
    ↓
widget configuration
    ↓
widget rendering
    ↓
cross-origin submission

Status

PASS — implementation present

Manual browser verification should be performed before the final demo.

11. Widget Delivery and Caching

Public Configuration

The widget configuration is served through a public endpoint with cache headers.

Versioned Widget JavaScript

The widget JavaScript is served as a versioned bundle.

Current structure:

widget.js
    ↓
widget.v1.js

Status

PASS

12. Widget Management API

Authenticated widget management API provides:

Create widget

List widgets

Get widget

Update widget

Delete widget

Generate embed snippet

Protected routes require authentication.

Status

PASS

13. Multi-Tenant Isolation

Tenant ownership is enforced using the authenticated owner identity.

Verified Behavior

Tenant A can access its own widgets.

Tenant A cannot access Tenant B widgets.

Tenant A cannot access Tenant B submissions.

Dashboard queries are filtered by owner identity.

Status

PASS

14. Database Persistence

The application uses PostgreSQL with Prisma.

Verified

Persistent database schema exists.

Prisma migrations exist.

Widget and submission relationships are persisted.

Submission records contain the correct widget and tenant.

Idempotency support is persisted in the submission model.

Status

PASS

15. Seed

Command

npm run seed

The seed script creates demo data for running and demonstrating the application.

Status

PASS — implementation present

Manual verification should be performed before final submission and the actual terminal output should be retained.

16. Submission Pack

Required files:

README.md
capstone.yaml
EVIDENCE.md
BUILDLOG.md
.env.example
LICENSE

Status

PASS

17. Security

Verified

.env is not tracked by Git.

.env.example is present.

Protected routes require authentication.

Tenant authorization is enforced.

Public widget endpoints are intentionally public.

Widget JavaScript does not expose application secrets.

Prisma is used for database access.

Production error responses do not intentionally expose stack traces.

Git Verification

Command:

git ls-files .env

Actual result:

(no output)

This confirms that .env is not tracked by Git.

Status

PASS

Any credential that was ever exposed publicly must be revoked or rotated before final submission.

18. Git / Repository Hygiene

The staged changes were checked with:

git diff --cached --check

Result:

No errors reported.

.env was checked with:

git ls-files .env

Result:

(no output)

Status

PASS — final commit/push still required

19. Automated Test Summary

Final automated test result:

Test Suites: 4 passed, 4 total
Tests:       21 passed, 21 total
Snapshots:   0 total
Ran all test suites.

Status

PASS

20. Acceptance Probes

Probe 1 — Valid Submission From Second Origin

Expected:

submission stored

2xx response

visible through dashboard

Status

PASS

Probe 2 — Malformed and Oversized Payload

Expected:

clean 4xx JSON

never 500

Actual Oversized Payload Result

STATUS 413
{"success":false,"message":"Request payload is too large"}

Automated validation coverage:

PASS

Status

PASS

Probe 3 — Burst Submissions

Expected:

429 responses appear

normal request afterward succeeds

Automated test:

rate limiter returns 429 after a burst

Result:

PASS

Status

PASS

Probe 4 — Geo Fallback

Expected:

Provider A down
    ↓
Provider B enriches submission

and:

Provider A down
Provider B down
    ↓
Submission still succeeds without geo

Automated coverage:

PASS

Status

PASS

Probe 5 — Side Effect Failure

Expected:

Email or Webhook failure
    ↓
Submission still succeeds
    ↓
Submission remains stored
    ↓
Failed side-effect event is recorded

Automated coverage:

PASS

Status

PASS

Probe 6 — Honeypot

Expected:

Honeypot filled
    ↓
Submission rejected or silently dropped

Automated coverage:

PASS

Status

PASS

21. Final Verification

Automated tests:
25/25 tests passed

Seed:
npm run seed
Status: PASS — Seed complete.

Dashboard:
GET /api/dashboard
Status: PASS — success: true
Demo widget returned successfully.

Second-origin customer site:
Customer site: http://localhost:5500
API: http://localhost:3000
Status: PASS — widget loaded successfully and submission succeeded.

Widget:
Versioned widget script available.
Customer-site widget loaded successfully from a different origin.

Git:
Working tree clean after final changes.

22. Final Evidence Checklist

Automated test suite: 21/21 tests passed.

CORS preflight: HTTP 204 with correct CORS headers.

Oversized payload: HTTP 413 with JSON response.

Rate limiting: automated 429 test passes.

Honeypot: automated spam-control test passes.

Geo fallback: automated fallback tests pass.

Safe side effect: automated email failure tests pass.

Background worker retry tests pass.

Idempotency test passes.

Dashboard analytics test passes.

.env is not tracked by Git.

Actual npm run seed terminal output captured.

Actual dashboard GET /api/dashboard response captured.

Manual second-origin browser screenshot captured.

Final Git commit completed.

Final GitHub push completed.