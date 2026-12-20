# Landing Copy

## Hero

**Headline** (6 words):
> Keep the answers. Trim the tokens.

**Subheadline** (21 words):
> Compare 18 models across six providers, stack caching, batch, and routing savings, and uncover your real monthly LLM bill in seconds.

**Primary CTA copy:**
- Primary hero action: **`Tune your workloads →`**
- AI intake action: **`Extract Workload`** *(label: `Optional · free`)*
- Results-band report CTAs:
  - High savings (`> $1,000/mo`): **`Save Report & Book Strategy Call`**
  - Standard savings (`$50–$1,000/mo`): **`Save & Share Report`**
  - Lean savings (`< $50/mo`): **`Get Price-Drop Alerts`**

## Social proof *(MOCKED — replace with real verified customer quotes before launch)*

> **[MOCKED PLACEHOLDER DATA — NOT REAL CUSTOMERS]**
>
> - *"We thought prompt caching alone would fix our support bill. TokenTrim showed us 60% of the savings was actually moving classification off GPT-4.1."* — **Jordan L.**, Head of Engineering, *Northwind Ops (Mocked)*
> - *"Pasted a Slack summary of our stack, shared the clean `/r/` link with our CFO, and got approval to run evals the same afternoon."* — **Priya S.**, Founding Engineer, *SignalDesk (Mocked)*
> - *"First LLM cost calculator I've seen that doesn't lazily double-count batch and routing discounts on top of each other."* — **Devon R.**, Staff ML Engineer, *FreightFlow AI (Mocked)*

## FAQ

### 1. Is my data stored?
Only if you choose to save a report. Editing workloads in the calculator stores them locally in your browser (`localStorage`) so they persist across refreshes. When you use the optional plain-English AI intake parser, your description (up to 1,500 characters) is sent to our server-side LLM provider (Groq, or Gemini as fallback) solely to extract structured JSON and is not saved to our database. If you explicitly submit the **Save & Share Report** form, we store the workload, computed estimate, and optional contact fields in MongoDB—and **public `/r/[id]` share links never expose your email, company name, role, or spend band**.

### 2. How accurate is this?
TokenTrim uses indicative public list pricing (USD per 1M tokens) across 18 models and 6 providers documented in `PRICING_SOURCES.md`, plus explicit, non-double-counting math in `src/lib/cost-engine.ts`. Actual invoices vary based on tokenizer differences, cache hit/write behavior, custom enterprise discounts, regional pricing, and provider rate changes. Treat every estimate as a starting benchmark—verify against your provider's current pricing page and run quality evaluations before migrating production traffic.

### 3. Does the optimizer double-count savings?
No. Each savings lever is applied sequentially to the remaining eligible spend: model downgrade happens first, prompt caching uses the downgraded target model's cache read rate, batch discounts apply to eligible asynchronous usage, smart routing applies only to the remaining non-batched traffic (`1 - batchShare`), and Meterline's flat 20% committed-capacity discount applies to the post-optimization subtotal.

### 4. Do I need an API key or account to use TokenTrim?
No. The calculator, all 18 model comparisons, and the live savings waterfall work in your browser with no sign-up and no API keys. The optional plain-English AI parser also degrades gracefully to the manual form whenever no server key is configured or a provider is unavailable.

### 5. How do the quality tiers work?
Each model is assigned a task-specific tier (`1` Frontier, `2` Strong Mid-Tier, `3` Fast/Lightweight) across `chat`, `classification`, `summarisation`, `code`, `rag`, and `agentic` workloads (documented in `MODEL_TIERS.md`). Selecting **Frontier only**, **Strong mid-tier or better**, or **Any quality tier** restricts recommendations to models meeting or exceeding that tier—always validate on your own evaluation set before switching production workloads.
