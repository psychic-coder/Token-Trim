# Build Log

Six-day build log for TokenTrim (Dec 15–20, 2026), aligned with the git history in this repository.

## Day 1 — 2026-12-15
**Hours worked:** [TODO: fill in your real hours worked]
**Shipped today:** Scaffolded the Next.js 15 App Router project, configured Vitest and GitHub Actions CI (`.github/workflows/ci.yml`), built the 18-model / 6-provider catalog (`src/lib/models.ts`) and deterministic non-double-counting cost engine (`src/lib/cost-engine.ts`) with 9 unit tests, shipped the initial dashboard UI and shadcn components, documented `MODEL_TIERS.md` and `PRICING_SOURCES.md`, and built the guarded AI workload intake (`/api/parse-workload`, `intake-schema.ts`, `intake-guard.ts`, `workload-intake-prompt.ts`, `PROMPTS.md`, 4 tests) plus `WorkloadBuilder.tsx` and `ResultsDashboard.tsx` (commits `5492fd7` through `e3102fa`).
**Learned:** Separating the deterministic pricing math from the LLM intake layer makes the core calculator fast, testable, and safe to fall back to when no AI key is configured.
**Stuck on:** [TODO: fill in anything you got stuck on during Day 1]
**Tomorrow:** Wire `ResultsDashboard` cleanly into `optimizer-dashboard.tsx`, refine visual styling, and add contact/report lead-flow hooks.

## Day 2 — 2026-12-16
**Hours worked:** [TODO: fill in your real hours worked]
**Shipped today:** Integrated `ResultsDashboard` directly into `src/components/optimizer-dashboard.tsx` (removing duplicated rendering code), expanded responsive layout and styling in `src/app/globals.css`, and added `NEXT_PUBLIC_METERLINE_CONTACT_EMAIL` to `.env.example` and `README.md` (commit `367eb5d`).
**Learned:** Keeping the lead-flow CTA tied to savings bands (`> $1,000/mo` high-savings strategy call, `$50–$1,000/mo` standard share, `< $50/mo` lean price alert) makes the UI clearer than a single generic form.
**Stuck on:** [TODO: fill in anything you got stuck on during Day 2]
**Tomorrow:** Build server-side report creation, rate limiting, database persistence, and public shareable `/r/[id]` report pages with OpenGraph images.

## Day 3 — 2026-12-17
**Hours worked:** [TODO: fill in your real hours worked]
**Shipped today:** Implemented `POST /api/reports`, `src/lib/report-rate-limit.ts`, and `src/lib/report-schema.ts`; added initial Prisma/Postgres `Report` schema and migration (`prisma/schema.prisma`, `src/lib/prisma.ts`); and shipped the public report route (`src/app/r/[id]/page.tsx`), `SharedReportView.tsx`, `src/lib/public-report.ts`, and dynamic OpenGraph preview generation (`src/app/r/[id]/opengraph-image.tsx`) (commits `c24d559`, `8c15e0b`, `2d38d75`).
**Learned:** Selecting an explicit projection of public fields when loading `/r/[id]` guarantees that email, company, role, and spend band never leak into shared views or OpenGraph cards.
**Stuck on:** [TODO: fill in anything you got stuck on during Day 3]
**Tomorrow:** Finish wiring the report capture form in `ResultsDashboard.tsx` and add tests for report rate limiting and schema validation.

## Day 4 — 2026-12-18
**Hours worked:** [TODO: fill in your real hours worked]
**Shipped today:** Connected the report capture form and save/share actions inside `src/components/ResultsDashboard.tsx` with updated styling in `src/app/globals.css`, and added unit tests in `src/lib/__tests__/report-rate-limit.test.ts` and `src/lib/__tests__/report-schema.test.ts` (commit `bdb9ba1`).
**Learned:** Validating that submitted report `results.lines` match the submitted `workload` IDs prevents tampered or stale snapshots from being saved to the database.
**Stuck on:** [TODO: fill in anything you got stuck on during Day 4]
**Tomorrow:** Simplify deployment to free-tier services (migrate persistence from Prisma/Postgres to MongoDB Atlas M0, swap workload parser to free-tier Gemini), write `ARCHITECTURE.md`, and add route/model/privacy tests.

## Day 5 — 2026-12-19
**Hours worked:** [TODO: fill in your real hours worked]
**Shipped today:** Migrated report storage from Prisma/Postgres to MongoDB Atlas with Mongoose (`src/lib/mongodb.ts`, `src/models/Report.ts`), removed `prisma/schema.prisma` and `src/lib/prisma.ts`, switched `/api/parse-workload` to Google Gemini (`@google/genai`, `gemini-2.5-flash`) with a $5/day shadow-cost guard, added `ARCHITECTURE.md`, updated `README.md`, `PROMPTS.md`, and `PRICING_SOURCES.md`, and added `public-report.test.ts`, `report-model.test.ts`, and `src/app/api/reports/route.test.ts` (commits `c566364`, `c5db549`).
**Learned:** Caching the Mongoose connection promise on `globalThis` with a conservative `maxPoolSize` is essential on serverless platforms like Vercel to avoid exhausting Atlas M0 connections.
**Stuck on:** [TODO: fill in anything you got stuck on during Day 5]
**Tomorrow:** Add Groq OpenAI-compatible API support as the primary parser with Gemini as fallback, verify live Groq and MongoDB Atlas connectivity, and complete submission docs.

## Day 6 — 2026-12-20
**Hours worked:** [TODO: fill in your real hours worked]
**Shipped today:** Added Groq OpenAI-compatible API support alongside the Gemini fallback in `src/app/api/parse-workload/route.ts` and documented `GROQ_API_KEY` / `GROQ_MODEL` in `.env.example`; diagnosed and fixed a Groq `404 model_not_found` error on `llama-3.3-70b-versatile` by updating the default model to `qwen/qwen3.8-27b`; verified live `200 OK` parsing from `/api/parse-workload` and live MongoDB Atlas connectivity; finalized `README.md` formatting and added the remaining submission Markdown docs (commits `5663e07`, `0037be8`, `2475ccf`).
**Learned:** When an API route maps every upstream failure to a generic `422 AI_PARSER_UNAVAILABLE`, debugging takes longer until you probe the provider directly; also, model deprecation on hosted inference APIs breaks hardcoded defaults even when the key is valid.
**Stuck on:** Local `npm test` currently fails at startup because `vite` is missing from `node_modules` (needs `npm ci` to restore before running Vitest); also finishing real customer interviews and personal reflections marked `[TODO]`.
**Tomorrow:** Run `npm ci && npm test`, finish filling in real interview notes and reflections, commit and push docs, and deploy `token-trim` to Vercel.
