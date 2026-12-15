"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Cpu,
  Plus,
  Radar,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  MODEL_CATALOG,
  TASK_TYPES,
  getModelById,
  qualityTierLabel,
  type QualityRequirement,
  type TaskType,
} from "@/lib/models";
import { optimizeWorkloads, type WorkloadLine } from "@/lib/cost-engine";

const INITIAL_WORKLOADS: WorkloadLine[] = [
  {
    id: "support-chat",
    name: "Customer support chat",
    provider: "OpenAI",
    modelId: "gpt-4.1",
    requestsPerMonth: 180_000,
    avgInputTokens: 1_600,
    avgOutputTokens: 280,
    taskType: "chat",
    qualityRequirement: "good_enough",
    cachedPrefixShare: 0.3,
    batchShare: 0.2,
  },
  {
    id: "code-assistant",
    name: "Code assistant",
    provider: "Anthropic",
    modelId: "claude-sonnet-4-5",
    requestsPerMonth: 42_000,
    avgInputTokens: 3_800,
    avgOutputTokens: 1_200,
    taskType: "code",
    qualityRequirement: "frontier",
    cachedPrefixShare: 0.2,
    batchShare: 0.1,
  },
  {
    id: "document-triage",
    name: "Document triage",
    provider: "Google",
    modelId: "gemini-2.5-flash",
    requestsPerMonth: 95_000,
    avgInputTokens: 2_400,
    avgOutputTokens: 180,
    taskType: "classification",
    qualityRequirement: "good_enough",
    cachedPrefixShare: 0.15,
    batchShare: 0.45,
  },
];

const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification",
  summarisation: "Summarisation",
  code: "Code",
  rag: "RAG",
  agentic: "Agentic",
};

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Frontier only",
  good_enough: "Strong mid-tier or better",
  cheapest: "Any quality tier",
};

const formatMoney = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);

const formatCompactMoney = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);

const meterlineContactUrl = process.env.NEXT_PUBLIC_METERLINE_CONTACT_URL;

function WorkloadCard({
  line,
  result,
  onChange,
  onRemove,
}: {
  line: WorkloadLine;
  result: ReturnType<typeof optimizeWorkloads>["lines"][number];
  onChange: (patch: Partial<WorkloadLine>) => void;
  onRemove: () => void;
}) {
  const selectedModel = getModelById(line.modelId);
  const numberField = (
    label: string,
    value: number,
    setValue: (nextValue: number) => void,
  ) => (
    <label className="field-label">
      <span>{label}</span>
      <span className="input-wrap">
        <Input
          type="number"
          min={0}
          step={1}
          value={value}
          onChange={(event) => {
            const parsed = Number(event.currentTarget.value);
            setValue(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
          }}
          aria-label={label}
        />
      </span>
    </label>
  );

  return (
    <Card className="workload-card">
      <CardHeader className="workload-card-header">
        <div className="flex min-w-0 items-center gap-3">
          <div className="workload-icon">
            <Cpu size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <Input
              aria-label="Workload name"
              className="workload-name"
              value={line.name}
              onChange={(event) =>
                onChange({ name: event.currentTarget.value })
              }
            />
            <p className="workload-caption">
              {line.provider} · {selectedModel.name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge className="tier-badge">
            Tier {result.targetQualityTier} target
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${line.name}`}
            onClick={onRemove}
            className="remove-button"
          >
            <Trash2 size={16} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="workload-content">
        <div className="field-grid">
          <label className="field-label">
            <span>Current model</span>
            <span className="select-wrap">
              <select
                value={line.modelId}
                onChange={(event) => {
                  const model = getModelById(event.currentTarget.value);
                  onChange({ modelId: model.id, provider: model.provider });
                }}
              >
                {MODEL_CATALOG.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.provider} · {model.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>
          <label className="field-label">
            <span>Task type</span>
            <span className="select-wrap">
              <select
                value={line.taskType}
                onChange={(event) =>
                  onChange({ taskType: event.currentTarget.value as TaskType })
                }
              >
                {TASK_TYPES.map((task) => (
                  <option key={task} value={task}>
                    {TASK_LABELS[task]}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>
          <label className="field-label">
            <span>Quality floor</span>
            <span className="select-wrap">
              <select
                value={line.qualityRequirement}
                onChange={(event) =>
                  onChange({
                    qualityRequirement: event.currentTarget
                      .value as QualityRequirement,
                  })
                }
              >
                {Object.entries(QUALITY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>
          {numberField("Requests / month", line.requestsPerMonth, (value) =>
            onChange({ requestsPerMonth: value }),
          )}
          {numberField("Input tokens / request", line.avgInputTokens, (value) =>
            onChange({ avgInputTokens: value }),
          )}
          {numberField(
            "Output tokens / request",
            line.avgOutputTokens,
            (value) => onChange({ avgOutputTokens: value }),
          )}
        </div>

        <div className="share-grid">
          {(
            [
              ["Cached prefix", "cachedPrefixShare"],
              ["Batch eligible", "batchShare"],
            ] as const
          ).map(([label, key]) => (
            <label key={key} className="share-control">
              <span className="share-label">
                {label}
                <strong>{Math.round(line[key] * 100)}%</strong>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(line[key] * 100)}
                onChange={(event) =>
                  onChange({ [key]: Number(event.currentTarget.value) / 100 })
                }
                aria-label={`${label} share`}
              />
            </label>
          ))}
        </div>

        <div className="workload-result">
          <div>
            <span className="result-label">Optimized model</span>
            <strong>{result.targetModelName}</strong>
            <span className="result-provider">
              {result.targetProvider} ·{" "}
              {qualityTierLabel(result.targetQualityTier)}
            </span>
          </div>
          <div className="result-cost">
            <span>{formatMoney(result.currentMonthlySpend)} current</span>
            <strong>{formatMoney(result.optimizedMonthlySpend)}/mo</strong>
          </div>
        </div>

        {result.alternatives.length > 0 && (
          <details className="alternatives">
            <summary>Compare 3 alternatives</summary>
            <div className="alternative-list">
              {result.alternatives.map((alternative) => (
                <div key={alternative.modelId} className="alternative-row">
                  <div>
                    <strong>{alternative.modelName}</strong>
                    <span>
                      {alternative.provider} · Tier {alternative.qualityTier}
                    </span>
                    <p>{alternative.tradeOff}</p>
                  </div>
                  <span>{formatMoney(alternative.monthlyCost)}/mo</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

export function OptimizerDashboard() {
  const [workloads, setWorkloads] = useState(INITIAL_WORKLOADS);
  const result = useMemo(() => optimizeWorkloads(workloads), [workloads]);
  const leverItems = [
    {
      label: "Right-size the model",
      detail: "Keep each task above its quality floor",
      amount: result.leverTotals.modelDowngrade,
      icon: <Cpu size={16} />,
      color: "mint",
    },
    {
      label: "Cache repeated prompts",
      detail: "Steady-state savings on reusable prefixes",
      amount: result.leverTotals.promptCaching,
      icon: <Zap size={16} />,
      color: "blue",
    },
    {
      label: "Batch async work",
      detail: "Discounts only on eligible, non-cached usage",
      amount: result.leverTotals.batchPricing,
      icon: <ArrowDownRight size={16} />,
      color: "violet",
    },
    {
      label: "Route easy requests",
      detail: "35% of eligible non-batched traffic to Tier 3",
      amount: result.leverTotals.smartRouting,
      icon: <Radar size={16} />,
      color: "orange",
    },
    {
      label: "Meterline committed capacity",
      detail: "Flat 20% off the remaining monthly spend",
      amount: result.leverTotals.meterlineCommittedCapacity,
      icon: <Check size={16} />,
      color: "green",
    },
  ];
  const largestLever = Math.max(
    1,
    ...leverItems.map(({ amount }) => Math.max(0, amount)),
  );
  const savingsRate =
    result.currentMonthlySpend > 0
      ? (1 - result.optimizedMonthlySpend / result.currentMonthlySpend) * 100
      : 0;

  function updateWorkload(id: string, patch: Partial<WorkloadLine>) {
    setWorkloads((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
  }

  function addWorkload() {
    const id = `workload-${crypto.randomUUID()}`;
    setWorkloads((current) => [
      ...current,
      { ...INITIAL_WORKLOADS[0]!, id, name: "New workload" },
    ]);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="TokenTrim home">
          <span className="brand-mark">
            <Zap size={18} fill="currentColor" />
          </span>
          <span>TokenTrim</span>
          <span className="brand-by">by Meterline</span>
        </a>
        <div className="topbar-right">
          <span className="free-pill">
            <span className="status-dot" />
            Free optimizer
          </span>
          <a className="top-link" href="#how-it-works">
            How it works <ArrowRight size={14} />
          </a>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <Sparkles size={14} />
            LLM COST OPTIMIZER
          </div>
          <h1>
            Keep the answers.
            <br />
            <span>Trim the tokens.</span>
          </h1>
          <p>
            Find the savings hiding in your model mix. Compare 18 models across
            six providers, then stack caching, batch, routing, and committed-use
            discounts.
          </p>
          <a className="hero-link" href="#workloads">
            Tune your workloads <ArrowRight size={16} />
          </a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit-core">
            <Zap size={42} fill="currentColor" />
          </div>
          <span className="orbit-token token-one">$</span>
          <span className="orbit-token token-two">T</span>
          <span className="orbit-token token-three">↘</span>
        </div>
        <div className="hero-note">
          <CircleHelp size={15} />
          Estimates use public list pricing. Your actual rates may vary.
        </div>
      </section>

      <section className="summary-grid" aria-label="Estimated savings summary">
        <Card className="summary-card summary-current">
          <CardContent>
            <span className="summary-label">Current monthly spend</span>
            <strong>{formatMoney(result.currentMonthlySpend)}</strong>
            <span className="summary-foot">
              Across {workloads.length} workload
              {workloads.length === 1 ? "" : "s"}
            </span>
          </CardContent>
        </Card>
        <Card className="summary-card summary-optimized">
          <CardContent>
            <span className="summary-label">Optimized monthly spend</span>
            <strong>{formatMoney(result.optimizedMonthlySpend)}</strong>
            <span className="summary-foot">
              {savingsRate.toFixed(1)}% estimated reduction
            </span>
          </CardContent>
        </Card>
        <Card className="summary-card summary-savings">
          <CardContent>
            <div className="summary-sparkle">
              <Sparkles size={16} />
              ANNUAL SAVINGS
            </div>
            <strong>{formatCompactMoney(result.annualSavings)}</strong>
            <span className="summary-foot">Projected at current usage</span>
          </CardContent>
        </Card>
      </section>

      <section className="main-grid">
        <div className="workloads-section" id="workloads">
          <div className="section-heading">
            <div>
              <span className="section-kicker">YOUR TOKEN MIX</span>
              <h2>Workloads</h2>
              <p>Adjust any input to recalculate your estimate instantly.</p>
            </div>
            <Button type="button" variant="outline" onClick={addWorkload}>
              <Plus size={16} />
              Add workload
            </Button>
          </div>
          <div className="workload-list">
            {workloads.map((line, index) => (
              <WorkloadCard
                key={line.id}
                line={line}
                result={result.lines[index]!}
                onChange={(patch) => updateWorkload(line.id, patch)}
                onRemove={() =>
                  setWorkloads((current) =>
                    current.filter((entry) => entry.id !== line.id),
                  )
                }
              />
            ))}
            {workloads.length === 0 && (
              <Card className="empty-state">
                <CardContent>
                  <p>No workloads yet. Add one to start estimating.</p>
                  <Button type="button" onClick={addWorkload}>
                    <Plus size={16} />
                    Add your first workload
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        <aside className="plan-column">
          <Card className="plan-card">
            <CardHeader className="plan-header">
              <span className="section-kicker">SAVINGS STACK</span>
              <CardTitle>Where the savings come from</CardTitle>
              <p>Applied in order, without counting the same token twice.</p>
            </CardHeader>
            <CardContent className="lever-list">
              {leverItems.map((item, index) => (
                <div className="lever-row" key={item.label}>
                  <span className={`lever-icon ${item.color}`}>
                    {item.icon}
                  </span>
                  <div className="lever-main">
                    <div className="lever-title">
                      <strong>{item.label}</strong>
                      <span>{formatMoney(item.amount)}</span>
                    </div>
                    <p>{item.detail}</p>
                    <div className="lever-track">
                      <span
                        className={item.color}
                        style={{
                          width: `${Math.max(0, (item.amount / largestLever) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  {index < leverItems.length - 1 && (
                    <span className="lever-step">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  )}
                </div>
              ))}
            </CardContent>
            <div className="plan-total">
              <span>Estimated monthly reduction</span>
              <strong>
                {formatMoney(
                  result.currentMonthlySpend - result.optimizedMonthlySpend,
                )}
              </strong>
            </div>
          </Card>

          <Card className="meterline-card" id="how-it-works">
            <div className="meterline-glow" />
            <CardHeader>
              <Badge className="meterline-badge">
                <Zap size={12} fill="currentColor" />
                METERLINE ADVANTAGE
              </Badge>
              <CardTitle>One gateway. Better economics.</CardTitle>
              <p>
                Meterline routes each request to the right model and adds a flat
                20% discount on committed-use LLM capacity.
              </p>
            </CardHeader>
            <CardContent>
              <div className="meterline-points">
                <span>
                  <Check size={15} /> Smart model routing
                </span>
                <span>
                  <Check size={15} /> 20% committed-use discount
                </span>
                <span>
                  <Check size={15} /> One API across providers
                </span>
              </div>
              <a
                className="meterline-cta"
                href={meterlineContactUrl || "#workloads"}
              >
                {meterlineContactUrl
                  ? "Get a routing review"
                  : "Revisit my estimate"}
                <ArrowRight size={15} />
              </a>
            </CardContent>
          </Card>
          <p className="disclaimer">
            Planning estimate only. Confirm live rates, model availability, and
            quality on your own evaluation set before changing production
            traffic.
          </p>
        </aside>
      </section>

      <footer className="footer">
        <a className="footer-brand" href="#">
          <Zap size={14} fill="currentColor" /> TokenTrim
        </a>
        <span>Free tool for teams building with LLMs.</span>
        <span>Built with Meterline</span>
      </footer>
    </main>
  );
}
