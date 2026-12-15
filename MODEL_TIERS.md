# Model quality tiers

Quality tiers are task-specific estimates used to filter model choices. They
are starting judgments for the calculator, not a claim that one model wins on
every benchmark. Validate the assignments against your workload's evaluation
set before routing production traffic.

## Tier definitions

| Tier | Label              | Intended use                                                  |
| ---: | ------------------ | ------------------------------------------------------------- |
|    1 | Frontier           | Highest-quality options for difficult or high-stakes requests |
|    2 | Strong Mid-Tier    | Capable general-purpose models for most production workloads  |
|    3 | Fast / Lightweight | Low-cost models for routine, constrained, or easy requests    |

Task columns are `chat`, `classification`, `summarisation`, `code`, `rag`, and
`agentic`, in that order. The exact model names, prices, and capabilities are
subject to provider changes. Benchmark references are placeholders to populate
with the evaluation dataset and public benchmark best suited to each workload.

## Assignments

| Provider             | Model                   | Chat | Classification | Summarisation | Code | RAG | Agentic | Benchmark URL placeholder    |
| -------------------- | ----------------------- | ---: | -------------: | ------------: | ---: | --: | ------: | ---------------------------- |
| OpenAI               | GPT-4.1                 |    1 |              1 |             1 |    1 |   1 |       1 | Add task-specific evaluation |
| OpenAI               | GPT-4.1 mini            |    2 |              1 |             2 |    2 |   2 |       2 | Add task-specific evaluation |
| OpenAI               | GPT-4.1 nano            |    3 |              2 |             3 |    3 |   3 |       3 | Add task-specific evaluation |
| Anthropic            | Claude Opus 4.1         |    1 |              1 |             1 |    1 |   1 |       1 | Add task-specific evaluation |
| Anthropic            | Claude Sonnet 4.5       |    1 |              1 |             1 |    1 |   1 |       1 | Add task-specific evaluation |
| Anthropic            | Claude Haiku 4.5        |    2 |              2 |             2 |    2 |   2 |       2 | Add task-specific evaluation |
| Google               | Gemini 2.5 Pro          |    1 |              1 |             1 |    1 |   1 |       1 | Add task-specific evaluation |
| Google               | Gemini 2.5 Flash        |    2 |              2 |             2 |    2 |   2 |       2 | Add task-specific evaluation |
| Google               | Gemini 2.5 Flash-Lite   |    3 |              2 |             3 |    3 |   3 |       3 | Add task-specific evaluation |
| Mistral              | Mistral Large 2         |    1 |              1 |             1 |    1 |   1 |       1 | Add task-specific evaluation |
| Mistral              | Mistral Small 3.1       |    2 |              2 |             2 |    2 |   2 |       2 | Add task-specific evaluation |
| Mistral              | Ministral 3B            |    3 |              3 |             3 |    3 |   3 |       3 | Add task-specific evaluation |
| DeepSeek             | DeepSeek R1             |    1 |              2 |             1 |    1 |   1 |       1 | Add task-specific evaluation |
| DeepSeek             | DeepSeek V3             |    2 |              2 |             2 |    2 |   2 |       2 | Add task-specific evaluation |
| DeepSeek             | DeepSeek V3 Lite        |    3 |              3 |             3 |    3 |   3 |       3 | Add task-specific evaluation |
| Groq (Llama hosting) | Llama 3.3 70B Versatile |    2 |              2 |             2 |    2 |   2 |       2 | Add task-specific evaluation |
| Groq (Llama hosting) | Llama 3.1 8B Instant    |    3 |              3 |             3 |    3 |   3 |       3 | Add task-specific evaluation |
| Groq (Llama hosting) | Llama 3.2 3B            |    3 |              3 |             3 |    3 |   3 |       3 | Add task-specific evaluation |

The calculator selects the lowest estimated monthly token cost among models
whose tier meets the line's requested quality. Smart routing separately sends
35% of eligible easy, non-batched chat, RAG, and classification traffic to the
lowest-cost Tier 3 option; this split is an explicit modeling assumption, not a
quality guarantee.
