# Go-To-Market Plan (GTM)

## Target user

**Primary buyer:** Head of Engineering, VP of Engineering, or Staff/Founding ML Engineer at a **Seed to Series B B2B SaaS or AI-native startup** (15–120 employees) spending roughly **$5,000–$50,000/month** across OpenAI, Anthropic, and Google Gemini APIs.

**Trigger moment:** The moment their monthly LLM invoice unexpectedly jumps 2–3× after a launch, customer rollout, or new agentic workflow—right before a board update, pricing review, or quarterly cloud-cost audit. At that moment they Google queries like *"reduce OpenAI API bill"*, *"GPT-4.1 vs Gemini Flash cost calculator"*, or *"LLM prompt caching batch savings estimator"*, because they need a defensible savings number fast without wiring a proxy into production.

## Where they hang out

- **Communities & Discords:** Latent Space Discord, OpenAI Developer Community forum, Anthropic Discord, LangChain Discord, r/LocalLLaMA, r/SaaS, and Hacker News ("Show HN" threads on AI infra costs).
- **Newsletters:** *Latent Space*, *TLDR AI*, *Ben's Bites*, *The Batch*, *Import AI*, and *AlphaSignal*.
- **X / Twitter lists:** AI engineering practitioners, FinOps operators, and founders sharing "we cut our LLM bill by X%" teardown threads (plus indie/seed CTO circles).

## First 100 users in 30 days ($0 paid budget)

- **Days 1–7 (Seed & teardown posts):** Publish a **Show HN** post and a concise X/LinkedIn teardown showing a real 3-workload SaaS example (support chat, code assistant, document triage) with the exact non-double-counting waterfall—no gating on the calculator itself. Cross-post the transparent pricing table (`PRICING_SOURCES.md`) to r/LLMDevs and r/SaaS asking engineers to critique any stale rates.
- **Days 8–16 (Direct outreach to high-signal triggers):** Message 30 engineering leads who recently posted about high OpenAI/Anthropic bills, latency/cost trade-offs, or migrating to Haiku/Flash/Groq. Offer to run their rough stack through TokenTrim and send back a shareable `/r/[id]` link with zero call required.
- **Days 17–24 (Community utility & micro-partnerships):** Reply helpfully in Discord/forum cost-optimization threads with specific numbers plus a pre-filled estimate link. Pitch 5 AI newsletters (free tool spotlight blurb) and 2 dev-tool creators who cover AI unit economics.
- **Days 25–30 (Loop via shared reports):** Every user who saves a report gets a clean, PII-free `/r/[id]` URL and dynamic OpenGraph preview card designed to drop directly into Slack `#eng-infra` or CFO threads—turning one engineer's estimate into 2–3 internal teammates visiting TokenTrim.

## Meterline's unfair distribution channel

**Meterline's own committed-capacity customer base and renewal/invoice pipeline.** No generic spreadsheet calculator can pair a free cost estimate with an immediate, actionable **20% flat committed-capacity discount** on the same screen. Meterline can send TokenTrim links directly inside quarterly business reviews, usage-spike alerts, and outbound follow-ups to prospects comparing single-provider enterprise commits—turning an abstract "we can save you money" pitch into a self-serve savings artifact with one-click booking when monthly savings exceed $1,000.

## Good Week-1 numbers

- **150+ unique calculator sessions** with **≥ 40%** interacting with at least one workload or running the AI intake parser.
- **25+ completed workload builds** (manual edit or successful `/api/parse-workload` extraction).
- **10+ saved/shared reports** (`/r/[id]`), with **≥ 30%** opened by a second viewer (internal Slack sharing signal).
- **2–4 qualified high-savings leads** (`> $1,000/mo` estimated savings) clicking through to book a strategy call.
