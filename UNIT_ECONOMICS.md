# Unit Economics

TokenTrim is a free top-of-funnel estimator designed to convert qualified engineering teams into Meterline committed-capacity customers. All revenue and cost figures below are illustrative modeling assumptions—replace with Meterline's actual finance data when available.

## Value of a converted customer to Meterline

Assume the target customer (Seed–Series B startup) has **$15,000/month** in post-optimization LLM spend routed through Meterline's committed-capacity offering:

- **Monthly spend under management:** `$15,000/mo` (`$180,000/yr` gross token volume)
- **Meterline net take rate / gross margin assumption:** **12%** of committed volume (or equivalent spread between Meterline wholesale capacity and customer discounted rate after infrastructure costs)
- **Annual gross profit / ARR per converted customer:** `$180,000 × 12% = $21,600/yr` (`$1,800/mo`)
- **Net annual retention assumption:** `100%` (conservative; expansion offsets churn)
- **Expected average lifetime:** `30 months` (2.5 years)
- **Illustrative LTV (gross profit basis):** `$1,800 × 30 = $54,000`

*(If Meterline recognizes gross pass-through spend or charges a flat platform fee instead of a 12% margin, adjust LTV proportionally. For a lean `$5,000/mo` customer at 12% margin, annual value is `$7,200/yr`; for a `$30,000/mo` customer, `$43,200/yr`.)*

## Customer acquisition cost (CAC) by GTM channel

Variable hosting and AI intake cost for TokenTrim itself is near zero on free tiers (guarded by the `$5/day` shadow-cost cap on `/api/parse-workload` and Atlas M0 storage). Real CAC is founder/AE time plus sales effort:

| Channel | Est. cost per saved report | Est. customer CAC (blended) | Notes |
| --- | ---: | ---: | --- |
| Organic communities / Show HN / SEO | `$0–$2` (infra + content amortized) | `$1,200` | Mostly AE discovery & onboarding time |
| Shared `/r/[id]` viral Slack loop | `$0` | `$800` | Warm internal referrals |
| Targeted outbound (trigger-based) | `$25–$40` | `$2,800` | SDR/founder research + call time |
| Paid search / sponsored AI newsletters | `$60–$120` | `$5,500` | Add only after organic funnel proves conversion |

All four channels clear a strong **LTV:CAC ratio** (from `~9.8×` on paid up to `> 40×` on organic/viral) at the `$54,000` illustrative LTV.

## Required funnel conversion rates for profitability

Using a target maximum CAC of **`$10,800`** (5:1 LTV:CAC, ~6-month payback on gross profit) and **`$150`–`$300`** of blended marketing + sales cost per qualified report:

- **Illustrative healthy funnel:**
  - `report → call booked`: **12%** (higher for `> $1,000/mo` savings band; near 0% for `< $50/mo` lean band)
  - `call booked → paying customer`: **20%**
  - **Combined `report → paying customer`:** **2.4%** (`~42` saved reports per closed customer)
- **Break-even floor (at `$1,800/mo` gross profit, 12-month payback ceiling = `$21,600` max CAC):**
  - If cost per report is `$200`, minimum combined conversion is `$200 / $21,600 = 0.93%` (e.g., `10%` report→call and `10%` call→close).
  - Below `~1%` combined conversion, sales time must focus strictly on the `> $1,000/mo` savings tier while smaller reports self-serve or enter the price-alert email flow.

## Math to reach $1M ARR in 18 months

At **`$21,600` ARR per converted customer** (Meterline net margin basis):

- **Customers needed:** `$1,000,000 / $21,600 ≈ 47 paying customers` (average **~2.6 new customers/month** over 18 months).
- **Calls booked needed** (at 20% close rate): `47 / 0.20 = 235 calls` (**~13 calls/month**).
- **Saved reports needed** (at 12% report→call rate): `235 / 0.12 ≈ 1,960 saved reports` (**~109 saved reports/month**).
- **Calculator sessions needed** (assuming 15% of sessions save a report): `1,960 / 0.15 ≈ 13,070 sessions` (**~725 sessions/month**).

Because TokenTrim targets high-intent teams facing acute LLM bills, **$1M net ARR in 18 months does not require massive consumer traffic**—roughly 750 targeted sessions and ~110 saved reports per month sustain the funnel once `report → call → close` holds.
