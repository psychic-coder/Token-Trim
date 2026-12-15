"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Copy,
  LoaderCircle,
  Plus,
  Sparkles,
  Trash2,
  ChevronDown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  INFERABLE_WORKLOAD_FIELDS,
  MAX_DESCRIPTION_LENGTH,
  persistedWorkloadStateSchema,
  workloadExtractionResponseSchema,
  type InferableWorkloadField,
} from "@/lib/intake-schema";
import {
  MODEL_CATALOG,
  PROVIDERS,
  TASK_TYPES,
  getModelById,
  qualityTierLabel,
  type QualityRequirement,
  type TaskType,
} from "@/lib/models";
import {
  workloadLineSchema,
  type LineBreakdown,
  type WorkloadLine,
} from "@/lib/cost-engine";

const STORAGE_KEY = "tokentrim-workload-builder-v1";
const EXAMPLE_DESCRIPTIONS = [
  "Support bot on GPT-4o, 40k chats/mo with long system prompt + nightly ticket tagger",
  "RAG assistant answering 12k questions a month, about 2k context tokens and 300-token replies",
  "Nightly ticket classification for 150k support tickets; jobs can finish within 24 hours",
];

const DEFAULT_MANUAL_WORKLOAD: Omit<WorkloadLine, "id"> = {
  name: "New workload",
  provider: "OpenAI",
  modelId: "gpt-4.1-mini",
  requestsPerMonth: 10_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 300,
  taskType: "chat",
  qualityRequirement: "good_enough",
  cachedPrefixShare: 0,
  batchShare: 0,
};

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

function isInferableField(field: string): field is InferableWorkloadField {
  return (INFERABLE_WORKLOAD_FIELDS as readonly string[]).includes(field);
}

function FieldTitle({
  children,
  field,
  inferredFields,
}: {
  children: React.ReactNode;
  field: InferableWorkloadField;
  inferredFields: readonly InferableWorkloadField[];
}) {
  return (
    <span className="field-title-row">
      <span>{children}</span>
      {inferredFields.includes(field) && (
        <Badge className="inferred-badge">Inferred — verify</Badge>
      )}
    </span>
  );
}

interface WorkloadBuilderProps {
  workloads: WorkloadLine[];
  results: readonly LineBreakdown[];
  onWorkloadsChange: (workloads: WorkloadLine[]) => void;
}

export function WorkloadBuilder({
  workloads,
  results,
  onWorkloadsChange,
}: WorkloadBuilderProps) {
  const [description, setDescription] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);
  const [aiUnavailable, setAiUnavailable] = useState(false);
  const [aiExtracted, setAiExtracted] = useState(false);
  const [inferredFieldsById, setInferredFieldsById] = useState<
    Record<string, InferableWorkloadField[]>
  >({});
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [canPersist, setCanPersist] = useState(false);
  const manualFormRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let storedValue: string | null;
    try {
      storedValue = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      setStorageWarning(
        "Local storage is unavailable in this browser; edits will only last for this session.",
      );
      return;
    }

    if (storedValue) {
      let rawState: unknown;
      try {
        rawState = JSON.parse(storedValue);
      } catch {
        setStorageWarning(
          "Saved workloads could not be restored. Your sample workloads are still available.",
        );
        return;
      }

      const restored = persistedWorkloadStateSchema.safeParse(rawState);
      if (!restored.success) {
        setStorageWarning(
          "Saved workloads are invalid. Your sample workloads are still available.",
        );
        return;
      }

      onWorkloadsChange(restored.data.workloads);
      setInferredFieldsById(restored.data.inferredFieldsById);
      setAiExtracted(restored.data.aiExtracted);
    }
    setCanPersist(true);
  }, [onWorkloadsChange]);

  useEffect(() => {
    if (!canPersist) {
      return;
    }

    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 1,
          workloads,
          aiExtracted,
          inferredFieldsById,
        }),
      );
      setStorageWarning(null);
    } catch {
      setStorageWarning(
        "Could not save workloads in this browser. Keep this tab open to retain your edits.",
      );
    }
  }, [aiExtracted, canPersist, inferredFieldsById, workloads]);

  function updateWorkloads(next: WorkloadLine[]) {
    onWorkloadsChange(next);
    setCanPersist(true);
  }

  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    updateWorkloads(
      workloads.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    );
    const editedFields = new Set(Object.keys(patch).filter(isInferableField));
    if (editedFields.size > 0) {
      setInferredFieldsById((current) => ({
        ...current,
        [id]: (current[id] ?? []).filter((field) => !editedFields.has(field)),
      }));
    }
  }

  function addLine() {
    const id = crypto.randomUUID();
    updateWorkloads([...workloads, { ...DEFAULT_MANUAL_WORKLOAD, id }]);
  }

  function duplicateLine(line: WorkloadLine) {
    const id = crypto.randomUUID();
    updateWorkloads([...workloads, { ...line, id, name: `${line.name} copy` }]);
    const inferredFields = inferredFieldsById[line.id];
    if (inferredFields) {
      setInferredFieldsById((current) => ({
        ...current,
        [id]: [...inferredFields],
      }));
    }
  }

  function removeLine(id: string) {
    updateWorkloads(workloads.filter((line) => line.id !== id));
    setInferredFieldsById((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
  }

  function focusManualForm() {
    window.requestAnimationFrame(() => {
      manualFormRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      manualFormRef.current?.focus();
    });
  }

  async function extractWorkloads() {
    setIsExtracting(true);
    setAiUnavailable(false);
    setAiExtracted(false);
    try {
      const response = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      if (!response.ok) {
        throw new Error(`Intake returned HTTP ${response.status}`);
      }
      const parsedResponse = workloadExtractionResponseSchema.safeParse(
        await response.json(),
      );
      if (!parsedResponse.success) {
        throw new Error("Intake response did not match the workload schema");
      }

      const extractedWorkloads = parsedResponse.data.workloads;
      setInferredFieldsById(
        Object.fromEntries(
          extractedWorkloads.map((workload) => [
            workload.id,
            workload.inferredFields,
          ]),
        ),
      );
      setAiExtracted(true);
      updateWorkloads(
        extractedWorkloads.map((workload) =>
          workloadLineSchema.parse(workload),
        ),
      );
    } catch {
      setAiUnavailable(true);
      setAiExtracted(false);
      focusManualForm();
    } finally {
      setIsExtracting(false);
    }
  }

  const resultsById = new Map(results.map((result) => [result.id, result]));

  return (
    <div className="workload-builder">
      <Card className="intake-card">
        <CardHeader className="intake-header">
          <div className="intake-title-wrap">
            <div className="intake-icon">
              <Sparkles size={17} />
            </div>
            <div>
              <span className="section-kicker">AI-ASSISTED SETUP</span>
              <CardTitle>Describe your stack in plain English</CardTitle>
            </div>
          </div>
          <Badge className="free-pill intake-free-pill">Optional · free</Badge>
        </CardHeader>
        <CardContent className="intake-content">
          <label htmlFor="workload-description" className="sr-only">
            Describe your LLM workloads
          </label>
          <textarea
            id="workload-description"
            className="intake-textarea"
            maxLength={MAX_DESCRIPTION_LENGTH}
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
            placeholder="Tell us what models you use, how often they run, and what the requests look like..."
          />
          <div className="intake-controls">
            <span className="character-count">
              {description.length.toLocaleString()} /{" "}
              {MAX_DESCRIPTION_LENGTH.toLocaleString()}
            </span>
            <Button
              type="button"
              onClick={extractWorkloads}
              disabled={!description.trim() || isExtracting}
              className="extract-button"
            >
              {isExtracting ? (
                <LoaderCircle className="animate-spin" size={15} />
              ) : (
                <Sparkles size={15} />
              )}
              {isExtracting ? "Extracting..." : "Extract Workload"}
            </Button>
          </div>
          <div className="example-chips" aria-label="Example descriptions">
            <span>Try an example</span>
            {EXAMPLE_DESCRIPTIONS.map((example) => (
              <button
                type="button"
                key={example}
                onClick={() => {
                  setDescription(example);
                  setAiUnavailable(false);
                }}
              >
                {example}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {aiUnavailable && (
        <div className="intake-notice" role="status" aria-live="polite">
          <AlertCircle size={16} />
          <span>
            AI parser unavailable — switched to manual calculator. Your existing
            workloads are unchanged.
          </span>
        </div>
      )}
      {storageWarning && (
        <div className="storage-notice" role="status" aria-live="polite">
          <AlertCircle size={15} />
          <span>{storageWarning}</span>
        </div>
      )}

      <div
        ref={manualFormRef}
        className="manual-workloads"
        tabIndex={-1}
        aria-label="Manual workload calculator"
      >
        <div className="section-heading">
          <div>
            <span className="section-kicker">
              {aiExtracted ? "REVIEW & EDIT" : "YOUR TOKEN MIX"}
            </span>
            <h2>{aiExtracted ? "Review extracted workloads" : "Workloads"}</h2>
            <p>
              {aiExtracted
                ? "Check inferred values, then adjust anything that needs a closer estimate."
                : "Add a workload manually or review the sample lines below."}
            </p>
          </div>
          <Button type="button" variant="outline" onClick={addLine}>
            <Plus size={16} />
            Add workload
          </Button>
        </div>

        <div className="workload-list">
          {workloads.map((line) => (
            <WorkloadCard
              key={line.id}
              line={line}
              result={resultsById.get(line.id)}
              inferredFields={inferredFieldsById[line.id] ?? []}
              onChange={(patch) => updateLine(line.id, patch)}
              onDuplicate={() => duplicateLine(line)}
              onRemove={() => removeLine(line.id)}
            />
          ))}
          {workloads.length === 0 && (
            <Card className="empty-state">
              <CardContent>
                <p>No workloads yet. Add one to start estimating.</p>
                <Button type="button" onClick={addLine}>
                  <Plus size={16} />
                  Add your first workload
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function WorkloadCard({
  line,
  result,
  inferredFields,
  onChange,
  onDuplicate,
  onRemove,
}: {
  line: WorkloadLine;
  result: LineBreakdown | undefined;
  inferredFields: readonly InferableWorkloadField[];
  onChange: (patch: Partial<WorkloadLine>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const selectedModel = getModelById(line.modelId);
  const providerModels = MODEL_CATALOG.filter(
    (model) => model.provider === line.provider,
  );
  const numberField = (
    label: string,
    field: "requestsPerMonth" | "avgInputTokens" | "avgOutputTokens",
    value: number,
  ) => (
    <label className="field-label">
      <FieldTitle field={field} inferredFields={inferredFields}>
        {label}
      </FieldTitle>
      <span className="input-wrap">
        <Input
          type="number"
          min={0}
          step={1}
          value={value}
          onChange={(event) => {
            const parsed = Number(event.currentTarget.value);
            onChange({
              [field]: Number.isFinite(parsed) ? Math.max(0, parsed) : 0,
            });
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
            <Sparkles size={17} />
          </div>
          <div className="min-w-0 flex-1">
            <label className="field-label workload-name-label">
              <FieldTitle field="name" inferredFields={inferredFields}>
                Workload name
              </FieldTitle>
              <Input
                aria-label="Workload name"
                className="workload-name"
                value={line.name}
                onChange={(event) =>
                  onChange({ name: event.currentTarget.value })
                }
              />
            </label>
            <p className="workload-caption">
              {line.provider} · {selectedModel.name}
            </p>
          </div>
        </div>
        <div className="workload-actions">
          {result && (
            <Badge className="tier-badge">
              Tier {result.targetQualityTier} target
            </Badge>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Duplicate ${line.name}`}
            onClick={onDuplicate}
            className="remove-button"
          >
            <Copy size={15} />
          </Button>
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
            <FieldTitle field="provider" inferredFields={inferredFields}>
              Provider
            </FieldTitle>
            <span className="select-wrap">
              <select
                value={line.provider}
                onChange={(event) => {
                  const provider = event.currentTarget
                    .value as (typeof PROVIDERS)[number];
                  const firstModel = MODEL_CATALOG.find(
                    (model) => model.provider === provider,
                  );
                  if (firstModel) {
                    onChange({ provider, modelId: firstModel.id });
                  }
                }}
              >
                {PROVIDERS.map((provider) => (
                  <option key={provider} value={provider}>
                    {provider}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>
          <label className="field-label">
            <FieldTitle field="modelId" inferredFields={inferredFields}>
              Current model
            </FieldTitle>
            <span className="select-wrap">
              <select
                value={line.modelId}
                onChange={(event) => {
                  const model = getModelById(event.currentTarget.value);
                  onChange({ modelId: model.id, provider: model.provider });
                }}
              >
                {providerModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>
          {numberField(
            "Requests / month",
            "requestsPerMonth",
            line.requestsPerMonth,
          )}
          {numberField(
            "Avg input tokens",
            "avgInputTokens",
            line.avgInputTokens,
          )}
          {numberField(
            "Avg output tokens",
            "avgOutputTokens",
            line.avgOutputTokens,
          )}
          <label className="field-label">
            <FieldTitle field="taskType" inferredFields={inferredFields}>
              Task type
            </FieldTitle>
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
            <FieldTitle
              field="qualityRequirement"
              inferredFields={inferredFields}
            >
              Quality requirement
            </FieldTitle>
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
        </div>

        <div className="share-grid">
          {(
            [
              ["Repeated system prompt", "cachedPrefixShare", 95],
              ["Async / 24h-delayable", "batchShare", 100],
            ] as const
          ).map(([label, key, max]) => (
            <label key={key} className="share-control">
              <span className="share-label">
                <FieldTitle field={key} inferredFields={inferredFields}>
                  {label}
                </FieldTitle>
                <strong>{Math.round(line[key] * 100)}%</strong>
              </span>
              <input
                type="range"
                min={0}
                max={max}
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

        {result && (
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
        )}

        {result && result.alternatives.length > 0 && (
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
