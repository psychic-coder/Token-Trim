import { ArrowRight, Zap } from "lucide-react";
import Link from "next/link";
import { getModelById, qualityTierLabel } from "@/lib/models";
import type { OptimizationResult, WorkloadLine } from "@/lib/cost-engine";

const formatMoney = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);

const LEVERS = [
  ["modelDowngrade", "Model downgrade"],
  ["promptCaching", "Prompt caching"],
  ["batchPricing", "Batch pricing"],
  ["smartRouting", "Smart routing"],
  ["meterlineCommittedCapacity", "Meterline committed capacity"],
] as const;

export function SharedReportView({
  workloads,
  results,
}: {
  workloads: WorkloadLine[];
  results: OptimizationResult;
}) {
  return (
    <main className="shared-report-shell">
      <header className="shared-report-header">
        <Link
          className="shared-report-brand"
          href="/"
          aria-label="TokenTrim home"
        >
          <span>
            <Zap size={17} fill="currentColor" />
          </span>
          TokenTrim
        </Link>
        <Link className="shared-report-run-link" href="/">
          Run Your Own Stack <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </header>

      <section className="shared-report-hero" aria-labelledby="shared-title">
        <span className="section-kicker">SHARED SAVINGS REPORT</span>
        <h1 id="shared-title">LLM spend optimization estimate</h1>
        <p>
          A workload-level estimate based on public list prices and the
          optimization settings saved by the report owner.
        </p>
        <div className="shared-report-metrics">
          <article>
            <span>Current monthly spend</span>
            <strong>{formatMoney(results.currentMonthlySpend)}</strong>
          </article>
          <article>
            <span>Optimized monthly spend</span>
            <strong>{formatMoney(results.optimizedMonthlySpend)}</strong>
          </article>
          <article className="shared-report-savings">
            <span>Estimated annual savings</span>
            <strong>{formatMoney(results.annualSavings)}</strong>
          </article>
        </div>
      </section>

      <section
        className="shared-report-lines"
        aria-labelledby="shared-lines-title"
      >
        <div className="shared-report-section-title">
          <div>
            <span className="section-kicker">WORKLOAD BREAKDOWN</span>
            <h2 id="shared-lines-title">Recommended model mix</h2>
          </div>
          <span>{workloads.length} workload lines</span>
        </div>
        {results.lines.map((line) => {
          const workload = workloads.find((entry) => entry.id === line.id);
          if (!workload) {
            return null;
          }
          const currentModel = getModelById(line.currentModelId);
          const monthlySavings =
            line.currentMonthlySpend - line.optimizedMonthlySpend;

          return (
            <article className="shared-line-card" key={line.id}>
              <div className="shared-line-heading">
                <div>
                  <span>{workload.taskType}</span>
                  <h3>{workload.name || "Unnamed workload"}</h3>
                </div>
                <strong>
                  {formatMoney(monthlySavings)}/mo estimated savings
                </strong>
              </div>
              <div className="shared-line-models">
                <div>
                  <span>Current</span>
                  <b>{currentModel.name}</b>
                  <small>{formatMoney(line.currentMonthlySpend)}/mo</small>
                </div>
                <ArrowRight size={18} aria-hidden="true" />
                <div>
                  <span>Recommended</span>
                  <b>{line.targetModelName}</b>
                  <small>
                    Tier {line.targetQualityTier} ·{" "}
                    {qualityTierLabel(line.targetQualityTier)}
                  </small>
                </div>
              </div>
              <div className="shared-line-volumes">
                <span>
                  <b>{workload.requestsPerMonth.toLocaleString("en-US")}</b>{" "}
                  requests / month
                </span>
                <span>
                  <b>{workload.avgInputTokens.toLocaleString("en-US")}</b> avg.
                  input tokens
                </span>
                <span>
                  <b>{workload.avgOutputTokens.toLocaleString("en-US")}</b> avg.
                  output tokens
                </span>
              </div>
            </article>
          );
        })}
      </section>

      <section
        className="shared-report-levers"
        aria-labelledby="shared-levers-title"
      >
        <span className="section-kicker">SAVINGS CONTRIBUTION</span>
        <h2 id="shared-levers-title">Breakdown by optimization lever</h2>
        <dl>
          {LEVERS.map(([key, label]) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{formatMoney(results.leverTotals[key])}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="shared-report-footer">
        <p>
          Planning estimate only. Confirm current provider prices and validate
          quality on your own evaluation set before changing production traffic.
        </p>
        <Link href="/">
          Run Your Own Stack <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </footer>
    </main>
  );
}
