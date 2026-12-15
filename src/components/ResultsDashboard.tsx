"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowDown, ArrowRight, Download, Mail, Share2, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getModelById,
  qualityTierLabel,
  type QualityRequirement,
  type TaskType,
} from "@/lib/models";
import type {
  LineBreakdown,
  OptimizationResult,
  WorkloadLine,
} from "@/lib/cost-engine";

const formatMoney = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);

const TASK_LABELS: Record<TaskType, string> = {
  chat: "chat",
  classification: "classification",
  summarisation: "summarisation",
  code: "code",
  rag: "RAG",
  agentic: "agentic",
};

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "frontier-only",
  good_enough: "strong-mid-tier-or-better",
  cheapest: "any-tier",
};

const LEVERS = [
  {
    key: "modelDowngrade",
    label: "Model Downgrade",
    color: "#37835b",
  },
  {
    key: "promptCaching",
    label: "Prompt Caching",
    color: "#658eaf",
  },
  {
    key: "batchPricing",
    label: "Batch Pricing",
    color: "#8c76aa",
  },
  {
    key: "smartRouting",
    label: "Smart Routing",
    color: "#c08948",
  },
  {
    key: "meterlineCommittedCapacity",
    label: "Meterline Committed Capacity (20% off)",
    color: "#268254",
  },
] as const;

interface ResultsDashboardProps {
  result: OptimizationResult;
  workloads: readonly WorkloadLine[];
}

export function ResultsDashboard({
  result,
  workloads,
}: ResultsDashboardProps) {
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const monthlySavings =
    result.currentMonthlySpend - result.optimizedMonthlySpend;
  const reductionPct =
    result.currentMonthlySpend > 0
      ? (monthlySavings / result.currentMonthlySpend) * 100
      : 0;
  const leadCase =
    monthlySavings > 1_000
      ? "high"
      : monthlySavings < 50
        ? "lean"
        : "standard";

  function downloadReport() {
    const report = {
      product: "TokenTrim",
      generatedAt: new Date().toISOString(),
      workloads,
      totals: {
        currentMonthlySpend: result.currentMonthlySpend,
        optimizedMonthlySpend: result.optimizedMonthlySpend,
        monthlySavings,
        annualSavings: result.annualSavings,
      },
      leverTotals: result.leverTotals,
      lineBreakdown: result.lines,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tokentrim-report-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }

  async function shareReport() {
    downloadReport();
    const shareText = `TokenTrim estimate: ${formatMoney(monthlySavings)} estimated monthly savings (${formatMoney(result.annualSavings)} annualized).`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "My TokenTrim LLM savings estimate",
          text: shareText,
          url: window.location.href,
        });
        setActionMessage("Report downloaded and shared.");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          setActionMessage("Report downloaded. Sharing was cancelled.");
        } else {
          setActionMessage(
            "Report downloaded, but sharing failed. You can share the file manually.",
          );
        }
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(
        `${shareText}\n${window.location.href}`,
      );
      setActionMessage("Report downloaded and a share summary was copied.");
    } catch {
      setActionMessage(
        "Report downloaded. This browser cannot copy a share summary; share the file manually.",
      );
    }
  }

  function requestPriceAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const contactEmail = process.env.NEXT_PUBLIC_METERLINE_CONTACT_EMAIL;
    if (!contactEmail) {
      setActionMessage(
        "Email alerts are not connected yet. Configure NEXT_PUBLIC_METERLINE_CONTACT_EMAIL to enable signup.",
      );
      return;
    }

    const subject = encodeURIComponent(
      "Notify me when LLM model prices change",
    );
    const body = encodeURIComponent(
      `Please notify ${email} when model prices change for this stack.\n\nStack:\n${workloads
        .map((workload) => `- ${workload.name}: ${workload.provider} / ${workload.modelId}`)
        .join("\n")}`,
    );
    window.location.href = `mailto:${contactEmail}?subject=${subject}&body=${body}`;
    setActionMessage(
      "Your email app should open with the alert request. Send the email to complete signup.",
    );
  }

  return (
    <section
      className="results-dashboard"
      aria-labelledby="results-dashboard-title"
      id="how-it-works"
    >
      <h2 id="results-dashboard-title" className="sr-only">
        Optimization results
      </h2>

      <section className="results-summary" aria-label="Savings summary">
        <Card className="results-metric-card">
          <CardContent>
            <span className="results-metric-label">Current Monthly Spend</span>
            <strong>{formatMoney(result.currentMonthlySpend)}</strong>
            <span className="results-metric-foot">
              {workloads.length} workload{workloads.length === 1 ? "" : "s"}
            </span>
          </CardContent>
        </Card>
        <Card className="results-metric-card results-metric-optimized">
          <CardContent>
            <span className="results-metric-label">
              Optimised Monthly Spend
            </span>
            <div className="results-optimized-value">
              <strong>{formatMoney(result.optimizedMonthlySpend)}</strong>
              <Badge
                className={
                  monthlySavings >= 0
                    ? "reduction-badge"
                    : "increase-badge"
                }
              >
                {monthlySavings >= 0 ? "↓" : "↑"}{" "}
                {Math.abs(reductionPct).toFixed(1)}%
              </Badge>
            </div>
            <span className="results-metric-foot">
              {monthlySavings >= 0 ? "estimated reduction" : "estimated increase"}
            </span>
          </CardContent>
        </Card>
        <Card className="results-metric-card results-metric-annual">
          <CardContent>
            <span className="results-metric-label">
              Total Annual Savings
            </span>
            <strong>{formatMoney(result.annualSavings)}</strong>
            <span className="results-metric-foot">
              Annualized from current usage
            </span>
          </CardContent>
        </Card>
      </section>

      <div className="results-analysis-grid">
        <Card className="lever-chart-card">
          <CardHeader className="results-card-header">
            <div>
              <span className="section-kicker">SAVINGS ANALYSIS</span>
              <CardTitle>Savings by lever</CardTitle>
              <p>
                Positive bars reduce spend; negative bars show where a quality
                requirement adds cost.
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="lever-chart-legend">
              {LEVERS.map((lever) => {
                const amount = result.leverTotals[lever.key];
                return (
                  <div className="lever-chart-row" key={lever.key}>
                    <span className="lever-chart-name">
                      <span
                        className="lever-color-dot"
                        style={{ backgroundColor: lever.color }}
                      />
                      {lever.label}
                    </span>
                    <strong
                      className={
                        amount < 0 ? "lever-amount-negative" : undefined
                      }
                    >
                      {formatMoney(amount)}
                    </strong>
                  </div>
                );
              })}
            </div>
            <ContributionChart result={result} />
            <p className="chart-caption">
              Each lever is applied in order. Cached input is excluded from
              batch savings, and routing only applies to non-batched eligible
              traffic.
            </p>
          </CardContent>
        </Card>

        <LeadGenCard
          leadCase={leadCase}
          monthlySavings={monthlySavings}
          annualSavings={result.annualSavings}
          email={email}
          onEmailChange={setEmail}
          onAlertSubmit={requestPriceAlert}
          onDownload={downloadReport}
          onShare={shareReport}
        />
      </div>

      <section className="line-results" aria-labelledby="line-results-heading">
        <div className="section-heading results-section-heading">
          <div>
            <span className="section-kicker">LINE-BY-LINE</span>
            <h2 id="line-results-heading">Recommended model mix</h2>
            <p>
              Compare the current baseline with the recommended model and
              selected savings levers.
            </p>
          </div>
        </div>
        <div className="line-result-list">
          {result.lines.map((line) => {
            const workload = workloads.find(
              (candidate) => candidate.id === line.id,
            );
            if (!workload) {
              return null;
            }
            return (
              <WorkloadResultCard
                key={line.id}
                line={line}
                workload={workload}
              />
            );
          })}
          {result.lines.length === 0 && (
            <Card className="no-results-card">
              <CardContent>
                Add a workload below to see model recommendations and
                per-line savings.
              </CardContent>
            </Card>
          )}
        </div>
      </section>

      {actionMessage && (
        <p className="results-action-message" role="status" aria-live="polite">
          {actionMessage}
        </p>
      )}
    </section>
  );
}

function ContributionChart({ result }: { result: OptimizationResult }) {
  const values = LEVERS.map((lever) => ({
    ...lever,
    amount: result.leverTotals[lever.key],
  }));
  const maxMagnitude = Math.max(
    1,
    ...values.map(({ amount }) => Math.abs(amount)),
  );
  const axisX = 160;
  const maxBarWidth = 142;

  return (
    <svg
      className="contribution-chart"
      viewBox="0 0 320 158"
      role="img"
      aria-labelledby="contribution-chart-title contribution-chart-description"
      preserveAspectRatio="xMidYMid meet"
    >
      <title id="contribution-chart-title">Savings contribution by lever</title>
      <desc id="contribution-chart-description">
        Horizontal bars compare the dollar amount saved or added by each
        optimization lever. Bars to the right save money; bars to the left add
        cost.
      </desc>
      <line
        x1={axisX}
        y1="4"
        x2={axisX}
        y2="154"
        className="contribution-axis"
      />
      {values.map((lever, index) => {
        const width = (Math.abs(lever.amount) / maxMagnitude) * maxBarWidth;
        const y = 10 + index * 29;
        return (
          <rect
            key={lever.key}
            x={lever.amount >= 0 ? axisX : axisX - width}
            y={y}
            width={width}
            height="14"
            rx="5"
            fill={lever.amount >= 0 ? lever.color : "#bd5b55"}
          />
        );
      })}
    </svg>
  );
}

function WorkloadResultCard({
  line,
  workload,
}: {
  line: LineBreakdown;
  workload: WorkloadLine;
}) {
  const currentModel = getModelById(line.currentModelId);
  const monthlySavings =
    line.currentMonthlySpend - line.optimizedMonthlySpend;
  const modelOptions = [
    {
      modelName: line.targetModelName,
      provider: line.targetProvider,
      monthlyCost: line.targetMonthlySpend,
      qualityTier: line.targetQualityTier,
      tradeOff: "Recommended for this task and quality requirement.",
    },
    ...line.alternatives.slice(0, 2),
  ];

  return (
    <Card className="line-result-card">
      <CardHeader className="line-result-header">
        <div>
          <span className="section-kicker">{workload.name}</span>
          <CardTitle>{TASK_LABELS[workload.taskType]}</CardTitle>
        </div>
        <Badge
          className={
            monthlySavings >= 0
              ? "line-savings-badge"
              : "line-savings-badge line-savings-negative"
          }
        >
          {formatMoney(monthlySavings)} / mo savings
        </Badge>
      </CardHeader>
      <CardContent className="line-result-content">
        <div className="model-flow">
          <div className="model-flow-item">
            <span>Current model</span>
            <strong>{currentModel.name}</strong>
            <b>{formatMoney(line.currentMonthlySpend)}/mo</b>
          </div>
          <ArrowRight
            className="model-flow-arrow"
            size={18}
            aria-hidden="true"
          />
          <div className="model-flow-item recommended-flow">
            <span>Recommended model</span>
            <strong>{line.targetModelName}</strong>
            <b>{formatMoney(line.optimizedMonthlySpend)}/mo optimized</b>
          </div>
        </div>
        <p className="recommendation-reason">
          {line.targetModelName} is Tier {line.targetQualityTier} (
          {qualityTierLabel(line.targetQualityTier)}) for{" "}
          {TASK_LABELS[workload.taskType]} and meets your{" "}
          {QUALITY_LABELS[workload.qualityRequirement]} quality requirement.
        </p>

        <details className="model-options">
          <summary>
            Compare top 3 model options
            <ArrowDown size={14} aria-hidden="true" />
          </summary>
          <p className="comparison-note">
            Token costs before caching, batching, routing, and committed-use
            discounts.
          </p>
          <div
            className="comparison-table-wrap"
            role="region"
            aria-label={`Model comparison for ${workload.name}`}
            tabIndex={0}
          >
            <table className="comparison-table">
              <caption className="sr-only">
                Top model options for {workload.name}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">Monthly cost</th>
                  <th scope="col">Quality tier</th>
                  <th scope="col">Trade-off</th>
                </tr>
              </thead>
              <tbody>
                {modelOptions.map((option) => (
                  <tr key={`${option.provider}-${option.modelName}`}>
                    <th scope="row">
                      {option.modelName}
                      <span>{option.provider}</span>
                    </th>
                    <td>{formatMoney(option.monthlyCost)}</td>
                    <td>
                      Tier {option.qualityTier}
                      <span>{qualityTierLabel(option.qualityTier)}</span>
                    </td>
                    <td>{option.tradeOff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function LeadGenCard({
  leadCase,
  monthlySavings,
  annualSavings,
  email,
  onEmailChange,
  onAlertSubmit,
  onDownload,
  onShare,
}: {
  leadCase: "high" | "lean" | "standard";
  monthlySavings: number;
  annualSavings: number;
  email: string;
  onEmailChange: (email: string) => void;
  onAlertSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onDownload: () => void;
  onShare: () => void;
}) {
  const contactUrl = process.env.NEXT_PUBLIC_METERLINE_CONTACT_URL;

  if (leadCase === "high") {
    return (
      <Card className="lead-card lead-card-high" id="how-it-works">
        <CardHeader>
          <Badge className="lead-overline">
            <Zap size={12} fill="currentColor" />
            METERLINE ADVANTAGE
          </Badge>
          <CardTitle>
            You&apos;re leaving {formatMoney(annualSavings)}/yr on the table.
          </CardTitle>
          <p>
            Lock in 20% committed capacity plus automated routing with
            Meterline.
          </p>
        </CardHeader>
        <CardContent>
          {contactUrl ? (
            <a
              className="lead-primary-action"
              href={contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onDownload}
            >
              <Download size={15} />
              Save Report &amp; Book Strategy Call
            </a>
          ) : (
            <Button
              type="button"
              className="lead-primary-action"
              onClick={onDownload}
            >
              <Download size={15} />
              Save Report &amp; Book Strategy Call
            </Button>
          )}
          {!contactUrl && (
            <p className="lead-configuration-note">
              The report will download. Set NEXT_PUBLIC_METERLINE_CONTACT_URL
              to connect the booking link.
            </p>
          )}
          <p className="lead-supporting-note">
            This estimate is based on your current workload inputs and public
            list prices.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (leadCase === "lean") {
    return (
      <Card className="lead-card lead-card-lean">
        <CardHeader>
          <span className="section-kicker">HONEST BY DESIGN</span>
          <CardTitle>
            {monthlySavings < 0
              ? "This quality floor would increase estimated spend."
              : "Your stack is already lean."}
          </CardTitle>
          <p>
            {monthlySavings < 0
              ? "There are no savings to claim while keeping your current quality requirement."
              : "We won&apos;t invent fake savings. Get a note when model prices change for this stack."}
          </p>
        </CardHeader>
        <CardContent>
          <form className="price-alert-form" onSubmit={onAlertSubmit}>
            <label htmlFor="price-alert-email">Email address</label>
            <div className="price-alert-controls">
              <Input
                id="price-alert-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => onEmailChange(event.currentTarget.value)}
                placeholder="you@company.com"
              />
              <Button type="submit" className="price-alert-button">
                <Mail size={15} />
                Notify me
              </Button>
            </div>
            <span className="price-alert-description">
              Notify me when model prices drop for my stack.
            </span>
          </form>
          <p className="lead-supporting-note">
            {process.env.NEXT_PUBLIC_METERLINE_CONTACT_EMAIL
              ? "Your email app will open with a request; send it to finish signup."
              : "Email alerts need NEXT_PUBLIC_METERLINE_CONTACT_EMAIL configured before signup can be completed."}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="lead-card lead-card-standard">
      <CardHeader>
        <span className="section-kicker">YOUR ESTIMATE IS READY</span>
        <CardTitle>Keep this analysis handy.</CardTitle>
        <p>
          Save a report or share your {formatMoney(monthlySavings)}/mo estimate
          with your team.
        </p>
      </CardHeader>
      <CardContent>
        <Button
          type="button"
          className="lead-primary-action"
          onClick={onShare}
          aria-label="Save and share TokenTrim report"
        >
          <Share2 size={15} />
          Save &amp; Share Report
        </Button>
      </CardContent>
    </Card>
  );
}
