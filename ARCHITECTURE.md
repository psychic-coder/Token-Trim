# Architecture and free-tier deployment

TokenTrim is a Next.js App Router application with server-only integrations for
workload parsing, report persistence, and optional report email delivery. The
application has no requirement for paid npm packages or paid service tiers;
the free-service limits below still apply and can change.

## Free-tier service configuration

| Capability                | Service                               | Configuration                                                | Behavior without configuration                                     |
| ------------------------- | ------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ |
| Workload parsing          | Google Gemini API, `gemini-2.5-flash` | `GEMINI_API_KEY`                                             | Parser returns `422`; manual workload entry remains available      |
| Report persistence        | MongoDB Atlas M0                      | `MONGODB_URI`                                                | Report creation and shared-report reads return a server error      |
| Distributed rate limiting | Upstash Redis                         | Both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` | Uses process-local in-memory rate and daily usage limits           |
| Transactional email       | Resend                                | `RESEND_API_KEY`; optional `RESEND_FROM_EMAIL`               | Saves the report and logs a redacted recipient plus report summary |
| Canonical links           | Deployment URL                        | `NEXT_PUBLIC_APP_URL`                                        | Uses the incoming request origin for report links                  |

Use the provider's free tier when provisioning each service. Availability,
quotas, model names, and eligibility can vary by region and change over time;
review current provider terms before deployment. `DATABASE_URL` is accepted as
a compatibility fallback for `MONGODB_URI`, but new deployments should use
`MONGODB_URI`.

## Database and public report privacy

`src/lib/mongodb.ts` caches the Mongoose connection promise on `globalThis` so
warm serverless invocations reuse a MongoDB client. Each instance has a
conservative five-connection maximum, no pre-opened idle connections, and a
30-second idle timeout to limit connection usage on Atlas M0. Revisit these
settings only after measuring concurrency and Atlas connection usage.

`src/models/Report.ts` stores a Nano ID public slug, the workload and computed
results, estimate totals, and optional lead fields. The public report loader
queries only the slug, workload, result, and total fields. It never selects
email, company name, role, or spend band for `/r/[id]` or its social image.

## Workload intake and abuse limits

The parser uses `@google/genai` on the server only. Requests are capped at
1,500 description characters, one model request has a 10-second timeout, and
the response must pass the shared Zod workload schema before returning to the
browser. A daily $5 shadow-cost guard tracks Gemini usage using the current
`gemini-2.5-flash` reference token rates; this keeps the request cap meaningful
even when the API call is served by a no-charge free quota.

Both Upstash variables enable atomic, shared Redis rate and daily usage
controls. If neither is configured, `InMemoryIntakeGuardStore` keeps limits
within the current server process. This fallback is suitable for local
development and single-process deployments, but it does not enforce a global
limit across serverless instances. Supplying only one Upstash variable is a
configuration error rather than silently weakening protection.

## Email delivery

When `RESEND_API_KEY` is configured, the server sends the report URL and
savings summary through Resend. `RESEND_FROM_EMAIL` defaults to
`onboarding@resend.dev` for testing. Without the API key, the report remains
available and the server logs only a masked recipient, report URL, and
non-sensitive estimate totals in development.

## Deploy and operate

1. Copy `.env.example` to `.env.local` and configure the service variables.
2. Create a MongoDB Atlas M0 database and allow the deployed app to reach it.
3. Configure the Gemini key and optional Upstash and Resend credentials.
4. Set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS origin.
5. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and
   `npm run build`.

Monitor MongoDB Atlas connection counts and request failures as traffic grows.
The process-local rate limiter is intentionally not a substitute for shared
Redis controls on horizontally scaled deployments.
