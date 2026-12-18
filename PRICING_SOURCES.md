# Pricing sources and verification notes

TokenTrim's catalog uses indicative USD prices per 1 million tokens. Prices are
provided as an editable starting point for the estimator, not a live quote.
Provider prices, model availability, cache semantics, and batch eligibility can
change; verify them against the provider's current API page before publishing
customer-facing estimates.

## Provider pricing references

| Provider      | Official pricing source                                             | Official benchmark / model reference                                                                                                             |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| OpenAI        | [API pricing](https://openai.com/api/pricing/)                      | [Models](https://platform.openai.com/docs/models) — benchmark URL placeholder: add the chosen public evaluation                                  |
| Anthropic     | [API pricing](https://www.anthropic.com/pricing#api)                | [Models overview](https://docs.anthropic.com/en/docs/about-claude/models/overview) — benchmark URL placeholder: add the chosen public evaluation |
| Google Gemini | [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) | [Model versions](https://ai.google.dev/gemini-api/docs/models) — benchmark URL placeholder: add the chosen public evaluation                     |
| Mistral       | [La Plateforme pricing](https://mistral.ai/technology/#pricing)     | [Models](https://docs.mistral.ai/getting-started/models/) — benchmark URL placeholder: add the chosen public evaluation                          |
| DeepSeek      | [API pricing](https://api-docs.deepseek.com/quick_start/pricing)    | [Models and features](https://api-docs.deepseek.com/) — benchmark URL placeholder: add the chosen public evaluation                              |
| Groq          | [Cloud pricing](https://groq.com/pricing)                           | [Supported models](https://console.groq.com/docs/models) — benchmark URL placeholder: add the chosen public evaluation                           |

## Catalog values

`cache write` and `cache read` prices are per million tokens; `—` means the
catalog treats the feature as unsupported or does not model a separate price.
Batch discount is represented as a percentage of eligible non-cached usage.
The current estimator assumes steady-state cache hits, so it prices repeated
prefixes at the read rate and does not add a one-time cache-write charge.

| Provider  | Model ID                  | Input $/1M | Output $/1M | Cache write $/1M | Cache read $/1M | Batch discount |
| --------- | ------------------------- | ---------: | ----------: | ---------------: | --------------: | -------------: |
| OpenAI    | `gpt-4.1`                 |       2.00 |        8.00 |                — |            0.50 |            50% |
| OpenAI    | `gpt-4.1-mini`            |       0.40 |        1.60 |                — |            0.10 |            50% |
| OpenAI    | `gpt-4.1-nano`            |       0.10 |        0.40 |                — |           0.025 |            50% |
| Anthropic | `claude-opus-4-1`         |      15.00 |       75.00 |            18.75 |            1.50 |            50% |
| Anthropic | `claude-sonnet-4-5`       |       3.00 |       15.00 |             3.75 |            0.30 |            50% |
| Anthropic | `claude-haiku-4-5`        |       1.00 |        5.00 |             1.25 |            0.10 |            50% |
| Google    | `gemini-2.5-pro`          |       1.25 |       10.00 |             1.25 |           0.125 |            50% |
| Google    | `gemini-2.5-flash`        |       0.30 |        2.50 |             0.30 |           0.030 |            50% |
| Google    | `gemini-2.5-flash-lite`   |       0.10 |        0.40 |             0.10 |           0.010 |            50% |
| Mistral   | `mistral-large-2`         |       2.00 |        6.00 |                — |               — |            50% |
| Mistral   | `mistral-small-3-1`       |       0.10 |        0.30 |                — |               — |            50% |
| Mistral   | `ministral-3b`            |       0.04 |        0.04 |                — |               — |            50% |
| DeepSeek  | `deepseek-r1`             |       0.55 |        2.19 |                — |            0.14 |             0% |
| DeepSeek  | `deepseek-v3`             |       0.27 |        1.10 |                — |            0.07 |             0% |
| DeepSeek  | `deepseek-v3-lite`        |       0.14 |        0.28 |                — |           0.035 |             0% |
| Groq      | `llama-3.3-70b-versatile` |       0.59 |        0.79 |                — |               — |             0% |
| Groq      | `llama-3.1-8b-instant`    |       0.05 |        0.08 |                — |               — |             0% |
| Groq      | `llama-3.2-3b`            |       0.06 |        0.06 |                — |               — |             0% |

Prices and cache assumptions correspond to the entries in
[`src/lib/models.ts`](./src/lib/models.ts). The named model IDs and every rate
above require a final check against the linked official pricing page before a
production launch .
