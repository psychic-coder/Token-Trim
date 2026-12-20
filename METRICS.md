# Metrics

## North Star metric

**Weekly Saved Reports with ≥ $1,000/mo Estimated Savings (and Shared Viewers)** — specifically, count of unique `/r/[id]` reports created each week whose estimated monthly savings exceed `$1,000` *and* receive at least one external/teammate view.

**Why this instead of DAU:** TokenTrim is a periodic audit tool, not a daily habit app. Measuring DAU or page views rewards curiosity clicks from students and hobbyists who never buy committed capacity. A saved high-savings report that gets opened by a second person proves three real things at once: (1) the user had meaningful LLM spend, (2) they trusted TokenTrim's non-double-counting output enough to attach their email, and (3) the artifact traveled internally to a CTO, VP Engineering, or finance buyer.

## Three input metrics that drive it

1. **Workload completion rate** (`sessions that edit a workload or succeed on /api/parse-workload ÷ total calculator sessions`) — Measures whether visitors actually personalize the sample stack instead of bouncing after seeing the hero. Target: **≥ 40%**.
2. **AI intake success & review rate** (`HTTP 200 extractions ÷ total extraction attempts`, plus % of extracted workloads edited before saving) — Tracks whether the plain-English parser lowers friction without causing silent `422` drop-offs or untrusted guesses. Target: **≥ 90% success rate**.
3. **Report save-to-booking conversion** (`strategy call clicks / bookings ÷ saved reports with > $1,000/mo savings`) — Directly links calculator trust to Meterline revenue pipeline. Target: **≥ 12%**.

## What to instrument first

Avoid heavy third-party analytics upfront. Start with lightweight, privacy-safe server/client event logging (e.g., PostHog free tier or structured server logs) capturing just six events—never logging raw user prompt text or emails in analytics payloads:

1. `calculator_loaded` (referrer, utm source)
2. `intake_attempted` & `intake_succeeded` / `intake_failed` (status code, provider `groq`/`gemini`, latency ms, workload count)
3. `workload_edited` (manual change vs extracted)
4. `report_saved` (slug, lead case `high`/`standard`/`lean`, savings band)
5. `report_shared_clicked` (copy link vs Web Share)
6. `shared_report_viewed` (is owner vs returning/second viewer via anonymous session token, CTA clicked)

## Pivot / direction-change trigger

If after **300+ targeted Seed–Series B calculator sessions** (from engineering communities and outbound):
- **Report save rate is `< 5%`** *and* **`> $1,000/mo` report → call-booked rate is `< 4%`**, **pivot the entry point** from a self-serve estimator to a **CSV / API-key usage-log uploader** (importing actual OpenAI/Anthropic billing exports). Low save and booking rates signal that teams don't trust manual/estimated token averages enough to bring them to a budget meeting.
