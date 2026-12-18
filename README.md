# TokenTrim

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

Copy `.env.example` to `.env.local`. Set `OPENAI_API_KEY` to enable plain-English
intake. For shared rate and spend limits across serverless instances, also set
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`; without them the API
uses an in-memory guard scoped to the current server instance. Set
`DATABASE_URL` to a PostgreSQL connection string for report storage. Reports
are saved with a generated public slug; personal lead details are never
selected or rendered on the public report page. Set `RESEND_API_KEY` and a
verified `RESEND_FROM_EMAIL` to deliver report links and savings summaries.
Without a Resend API key in development, delivery is skipped and a redacted
recipient plus non-sensitive report summary is logged. Set
`NEXT_PUBLIC_APP_URL` to the canonical deployment URL for absolute links in
email and social previews. Run `npm run db:deploy` after deploying schema
migrations; `npm run db:migrate` creates migrations during development. Set
`NEXT_PUBLIC_METERLINE_CONTACT_URL` to Meterline's lead form or contact page to
connect the strategy-call action. Set `NEXT_PUBLIC_METERLINE_CONTACT_EMAIL` to
enable the low-savings price-alert mailto flow. No email is submitted
automatically; the visitor must send the prefilled email themselves.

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
