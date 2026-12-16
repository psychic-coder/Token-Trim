"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CircleHelp,
  Sparkles,
  Zap,
} from "lucide-react";
import { ResultsDashboard } from "@/components/ResultsDashboard";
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

export function OptimizerDashboard() {
  const [workloads, setWorkloads] = useState(INITIAL_WORKLOADS);
  const result = useMemo(() => optimizeWorkloads(workloads), [workloads]);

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

      <ResultsDashboard result={result} workloads={workloads} />

      <section className="main-grid">
        <div className="workloads-section" id="workloads">
          <WorkloadBuilder
            workloads={workloads}
            results={result.lines}
            onWorkloadsChange={setWorkloads}
          />
        </div>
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
