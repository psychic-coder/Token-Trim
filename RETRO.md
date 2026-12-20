# Retrospective

## 1. Hardest bug hit and how I found it

The hardest bug hit during the week was the AI workload parser silently returning `AI parser unavailable — switched to manual calculator` in the UI even after setting a valid `GROQ_API_KEY` in `.env`. Because `src/app/api/parse-workload/route.ts` intentionally converts every upstream failure, non-2xx HTTP status, timeout, and Zod rejection into HTTP `422 { error: "AI_PARSER_UNAVAILABLE" }` with no error body or server log, the browser gave no clue about which layer failed.

My first suspicion was that Next.js had not reloaded `.env`, or that the key had whitespace or formatting issues. I verified the env key name and length (without printing the secret) and sent a direct `POST` request to `http://localhost:3000/api/parse-workload` with `curl`, which confirmed an immediate `422`. Next, I wrote a quick Node probe against `https://api.groq.com/openai/v1/chat/completions` using the same payload shape as `route.ts`. That immediately revealed the real root cause: Groq returned `HTTP 404` with `model_not_found` for `llama-3.3-70b-versatile`. Listing `GET /openai/v1/models` showed the active models on the account. After testing `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, and `qwen/qwen3.8-27b` against the full three-workload prompt and JSON schema, `qwen/qwen3.8-27b` was the fastest (~1.1s), used zero reasoning tokens out of the 1,200 `max_tokens` cap, and produced exact schema-compliant JSON. Updating `DEFAULT_GROQ_MODEL` fixed the endpoint to `200 OK`.

[TODO: add any additional personal note about how this felt or another bug you hit personally]

## 2. A decision reversed during the week

The biggest architectural reversal happened on Day 5 (commit `c5db549`): moving away from Prisma + PostgreSQL to MongoDB Atlas M0 (via Mongoose), and moving away from a single paid-default provider model toward free-tier LLM intake (first Gemini `2.5 Flash` via `@google/genai`, then Groq's OpenAI-compatible API with Gemini as fallback on Day 6).

Initially, Prisma + Postgres felt like the standard Next.js choice for storing reports, and the schema (`prisma/schema.prisma`) plus migration were already committed on Day 3. What changed my mind was deployment friction and free-tier sustainability: the app only stores a single document-shaped `Report` entity containing nested `workload` arrays and computed `results` snapshots, with no relational joins. Maintaining Prisma migrations and a hosted Postgres database added setup overhead when MongoDB Atlas M0 stores those JSON-like snapshots natively with a simple `MONGODB_URI`, cached on `globalThis` inside `src/lib/mongodb.ts`. Similarly, switching the intake parser from a single hardcoded model to `GROQ_API_KEY` (configurable `GROQ_MODEL`, defaulting to `qwen/qwen3.8-27b`) with `GEMINI_API_KEY` fallback made it far easier to run the demo on free-tier quotas while keeping the manual calculator working cleanly when no key is set.

[TODO: add your personal perspective on whether you would reverse anything else]

## 3. How the intake prompt evolved

The intake prompt in `src/lib/workload-intake-prompt.ts` started with a clear separation between trusted system instructions and untrusted user input wrapped in `<workload_description>...</workload_description>`. Early on, two practical failure modes shaped both the prompt and server-side validation. First, natural-language descriptions almost always omit parameters such as average input/output tokens, caching share, or batchability, which can cause a model to silently invent numbers that look authoritative. To fix that, we added explicit conservative defaults (`10,000` requests/month, `1,000` input tokens, `300` output tokens, `good_enough`, `0` cache/batch) and required an `inferredFields` array so the UI displays `Inferred — verify` badges on every estimated value.

Second, a concrete input like describing `"a Google model"` alongside `"GPT-4.1"` or writing `"cached 110%"` / `"40%"` instead of a decimal (`0.4`) breaks naive JSON parsing because JSON Schema subsets supported by LLM providers cannot enforce cross-field consistency. Our Zod schema in `src/lib/intake-schema.ts` solves that by enforcing `cachedPrefixShare` in `[0, 0.95]`, `batchShare` in `[0, 1]`, unique workload IDs, and a `superRefine` check verifying `model.provider === line.provider`. When adding Groq's `response_format: { type: "json_object" }` mode (which does not take a `responseJsonSchema` field like Gemini), we appended the serialized `WORKLOAD_RESPONSE_JSON_SCHEMA` to the system message so Groq knows the exact enums and wrapper shape.

[TODO: replace or supplement with any other real prompt test input that broke an early version during your testing]

## 4. How I used AI coding tools

I used AI coding assistance throughout the build to accelerate boilerplate, tighten TypeScript/Zod schemas, draft the unit test scaffolding, refactor `route.ts` to support Groq alongside Gemini, and run systematic checks against the codebase. [TODO: list the exact AI tools you personally used, e.g. Antigravity, Cursor, Copilot, etc.]

What I intentionally did not blindly trust AI with: live provider availability, database connectivity, and real pricing/benchmark accuracy. Every external claim had to be verified by actually running code, probing the real API, or checking official provider pages (which is why `PRICING_SOURCES.md` and `MODEL_TIERS.md` explicitly flag indicative rates and benchmark placeholders). One concrete example where AI output was wrong and I caught it by testing live: the initial Groq integration defaulted to `llama-3.3-70b-versatile` (widely assumed to be the standard Groq default), which failed immediately against the live API with `404 model_not_found`. Testing against Groq's live `/models` endpoint revealed `qwen/qwen3.8-27b` was the right default. I also didn't assume `npm test` passed after installing dependencies—running it exposed a missing `vite` package in `node_modules` that still needs `npm ci`.

[TODO: add one personal example of an AI suggestion you rejected or rewrote]

## 5. Self-rating (1–10)

> [TODO: adjust these draft ratings and sentences so they reflect your real self-assessment]

- **Discipline:** `[TODO: X/10]` — Daily progress stayed visible across six straight days of commits with clear separation between deterministic engine code, guarded API routes, and docs, though finalizing interviews and restoring `node_modules` waited until the end.
- **Code quality:** `[TODO: X/10]` — Strong Zod validation, strict public-report field projection, atomic Upstash Lua scripts, and clean `eslint`/`tsc --noEmit` passes, held back slightly by silent error swallowing inside `/api/parse-workload` and no route-level test for that endpoint yet.
- **Design sense:** `[TODO: X/10]` — The dashboard leads directly with monthly savings, clear lever breakdowns, and explicit `Inferred — verify` badges instead of cluttering the user with raw token math up front.
- **Problem-solving:** `[TODO: X/10]` — Probing the live Groq endpoint and Atlas cluster directly instead of guessing around `.env` reload issues quickly exposed the deprecated `llama-3.3-70b-versatile` model and got both integrations verified end-to-end.
- **Product thinking:** `[TODO: X/10]` — Segmenting CTAs by savings band (`> $1,000/mo` strategy call vs standard share vs `< $50/mo` price alert) and keeping manual entry fully functional without any API keys reflects realistic user adoption and lead qualification.
