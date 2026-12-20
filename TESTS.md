# Automated Tests

TokenTrim uses **Vitest** (`vitest.config.ts`). There are **7 test files** containing **19 automated test cases** across the cost engine, AI intake schema/guards, report validation, privacy projection, rate limiting, Mongoose model, and report API route.

## How to run from the repo root

```bash
npm test
```

Full verification commands (matching `.github/workflows/ci.yml`):

```bash
npm ci
npm run lint
npm run typecheck
npm test
```

> **Current local note (2026-12-20):** `npm run lint` and `npm run typecheck` both exit `0` locally. `npm test` currently fails at startup in this environment with `ERR_MODULE_NOT_FOUND: Cannot find package 'vite'` because `node_modules/vite` is missing from the local install. Run `npm ci` to restore `node_modules` before executing the suite.

## Test inventory

### 1. `src/lib/__tests__/cost-engine.test.ts` (9 tests)

Core deterministic pricing engine and catalog tests — includes non-double-counting checks across caching, batching, smart routing, and Meterline's 20% committed-capacity discount:

1. **`includes three models for each of the six providers`** — Confirms `MODEL_CATALOG` has 18 models total (3 per provider across OpenAI, Anthropic, Google, Mistral, DeepSeek, Groq).
2. **`calculates baseline monthly spend from current model rates`** — Verifies baseline monthly spend matches exact `(input + output) / 1,000,000` token math.
3. **`filters downgrade candidates by task-specific quality requirements`** — Confirms `frontier` selects Tier 1, `good_enough` selects Tier ≤ 2, `cheapest` selects Tier ≤ 3, and task-specific tiers work (e.g., GPT-4.1 mini is Tier 1 for classification).
4. **`prices cached prefixes with the downgraded target model's cache rate`** *(non-double-counting)* — Ensures prompt-caching savings are computed on the *downgraded target* model's cache read rate rather than double-counting against the original expensive model's rate.
5. **`has no downgrade, cache, batch, or routing savings when the current model is optimal`** — Confirms optimal baseline (`ministral-3b`, `cheapest`, `code`) yields `0` for downgrade/cache/batch/routing and applies only Meterline's 20% discount.
6. **`applies batch discounts and routes only the remaining non-batched traffic`** *(non-double-counting)* — Verifies smart routing only applies to `1 - batchShare` of traffic so batch and routing discounts never overlap.
7. **`applies Meterline's 20% discount to the post-optimization subtotal`** *(non-double-counting)* — Confirms the 20% committed-capacity discount applies after downgrade, caching, batch, and routing savings.
8. **`aggregates line savings and annualizes the baseline-to-optimized delta`** — Verifies total current/optimized spend, annual savings (`× 12`), and summed lever totals across multiple workloads.
9. **`rejects invalid share values and provider/model mismatches`** — Confirms out-of-range `cachedPrefixShare` (`1.1`) and mismatched `provider`/`modelId` throw errors.

### 2. `src/lib/__tests__/intake-schema.test.ts` (4 tests)

LLM intake output validation, usage accounting, and abuse-guard tests:

1. **`tracks Gemini 2.5 Flash usage at the configured reference rates`** — Confirms `calculateUsageCostNanoUsd` computes exact nano-USD shadow cost at reference input/output rates.
2. **`parses a valid structured workload response`** — Verifies `parseWorkloadCompletion` accepts a valid JSON workload payload including `inferredFields`.
3. **`rejects malformed, out-of-range, and mismatched model payloads`** — Verifies `parseWorkloadCompletion` throws on non-JSON strings, `cachedPrefixShare > 0.95` (`1.1`), and mismatched `provider`/`modelId`.
4. **`enforces description size, hourly IP limits, and the daily spend cap`** — Tests `DESCRIPTION_REQUEST_SCHEMA` max length (`1,500`), `InMemoryIntakeGuardStore` 10 requests/hour/IP limit with `retryAfterSeconds: 3600`, and the `$5.00` daily spend cap.

### 3. `src/lib/__tests__/public-report.test.ts` (1 test)

1. **`selects only public data and never returns lead fields`** — Mocks Mongoose `Report.findOne` and asserts `getPublicReport` uses an explicit `select("slug workload results currentMonthlySpend optimizedMonthlySpend annualSavings")` projection and omits `email`, `companyName`, `role`, and `spendBand`.

### 4. `src/lib/__tests__/report-model.test.ts` (1 test)

1. **`generates a short unique public slug and defaults optional fields`** — Instantiates the Mongoose `Report` model and checks the 10-character slug, unique schema index, `isPriceAlertOnly: false`, and `createdAt` `Date`.

### 5. `src/lib/__tests__/report-rate-limit.test.ts` (1 test)

1. **`allows five submissions per IP per hour and then returns a retry delay`** — Verifies `checkReportRateLimit` allows 5 requests per IP per hour in memory, blocks the 6th with `retryAfterSeconds: 3600`, and resets after the window expires.

### 6. `src/lib/__tests__/report-schema.test.ts` (2 tests)

1. **`accepts valid lead details and matching workload results`** — Verifies `createReportSchema` passes when email, optional lead fields, workload, and computed results match.
2. **`rejects invalid emails and results that do not match the workload`** — Rejects malformed emails and tampered `results.lines` whose IDs do not match the submitted workload.

### 7. `src/app/api/reports/route.test.ts` (1 test)

1. **`saves a report and returns HTTP 200 when email is unconfigured`** — Calls `POST /api/reports` with mocked MongoDB/rate limiter and empty `RESEND_API_KEY`; asserts `200 OK`, returned public URL, `emailSent: false`, database write payload, and masked email (`p***@example.com`) in logs.

## Known coverage gaps

- No automated unit test currently mocks `POST /api/parse-workload` directly (Groq primary path, Gemini fallback path, missing-key `422`, and upstream `404`/`500` handling). Those paths were verified manually with live `curl` probes on 2026-12-20.
- No end-to-end browser (Playwright) tests yet for the UI sliders, `localStorage` persistence, or `/r/[id]` rendering.
