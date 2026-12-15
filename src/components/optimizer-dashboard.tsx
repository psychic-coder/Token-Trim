"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  CircleHelp,
  Cpu,
  Radar,
  Sparkles,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WorkloadBuilder } from "@/components/WorkloadBuilder";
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
          <WorkloadBuilder
            workloads={workloads}
            results={result.lines}
            onWorkloadsChange={setWorkloads}
          />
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
