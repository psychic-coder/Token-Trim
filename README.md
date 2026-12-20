# Token Trim

TokenTrim is a free LLM cost optimizer for Meterline. It estimates monthly
spend across six providers and applies model selection, prompt caching, batch
pricing, smart routing, and Meterline's flat 20% committed-capacity discount
without counting a token-saving lever twice.

## Requirements

- Node.js 22.12+, 24+, or 26+
- npm

## Run locally

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Edit the sample workloads
to recalculate the estimate, add or remove workloads, and compare model
alternatives.

Copy `.env.example` to `.env.local`. Set `GEMINI_API_KEY` to enable
plain-English intake through Gemini 2.5 Flash. The parser enforces a 1,500
character input limit, validates structured output, and applies a daily usage
cap. Google AI Studio's free quota and model availability are subject to
Google's current terms and limits.

Set `MONGODB_URI` to a MongoDB Atlas connection string on the free M0 cluster.
For compatibility with an existing deployment, the connection helper also
accepts `DATABASE_URL` as a fallback. Reports are saved with a short public
slug; public report queries do not select email, company, role, or spend-band
fields.

`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are optional. When
both are configured, rate and daily usage limits are shared through Upstash
Redis. When both are empty, rate and daily limits fall back to process-local
memory and are not shared across instances.

Set `RESEND_API_KEY` to send report links and savings summaries with Resend.
`RESEND_FROM_EMAIL` is optional and defaults to `onboarding@resend.dev` for
testing. Without a Resend key, report saving still succeeds and a redacted
recipient plus non-sensitive report summary is logged. Set
`NEXT_PUBLIC_APP_URL` to the canonical deployment URL for absolute links in
email and social previews. `NEXT_PUBLIC_METERLINE_CONTACT_URL` and
`NEXT_PUBLIC_METERLINE_CONTACT_EMAIL` are optional Meterline lead-flow
settings.

These services have free tiers, but quotas, eligibility, and terms can change.
See [ARCHITECTURE.md](./ARCHITECTURE.md) for the free-tier setup and service
boundaries.

`NEXT_PUBLIC_METERLINE_CONTACT_URL` connects the strategy-call action, and
`NEXT_PUBLIC_METERLINE_CONTACT_EMAIL` enables the low-savings price-alert
mailto flow. No email is submitted automatically; the visitor must send the
prefilled email themselves.

## Verify changes

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The GitHub Actions workflow runs lint, typecheck, and tests for pushes and pull
requests to `main`.

## Estimator and catalog

- [`src/lib/models.ts`](./src/lib/models.ts) contains the typed 18-model catalog
  and task-specific quality tiers.
- [`src/lib/cost-engine.ts`](./src/lib/cost-engine.ts) is a deterministic,
  side-effect-free calculator; it makes no model or network calls.
- [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) lists the editable prices and
  official provider pricing references. Verify prices and cache/batch
  assumptions before using estimates in customer materials.
- [`MODEL_TIERS.md`](./MODEL_TIERS.md) records tier assignments and benchmark
  placeholders. Validate them against the workload's own quality evaluations.

All catalog prices and tier assignments are indicative examples, not provider
quotes or quality guarantees.
