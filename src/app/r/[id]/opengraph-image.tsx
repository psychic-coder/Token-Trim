import { ImageResponse } from "next/og";
import { getModelById } from "@/lib/models";
import { getPublicReport } from "@/lib/public-report";

export const runtime = "nodejs";
export const alt = "TokenTrim LLM savings report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type OpenGraphImageProps = {
  params: Promise<{ id: string }>;
};

function formatMoney(value: number, decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: decimals,
  }).format(value);
}

export default async function OpenGraphImage({ params }: OpenGraphImageProps) {
  const { id } = await params;
  const report = await getPublicReport(id);
  const annualSavings = report?.annualSavings ?? 0;
  const recommendation = report?.results.lines
    .map((line) => ({
      line,
      savings: line.currentMonthlySpend - line.optimizedMonthlySpend,
    }))
    .sort((left, right) => right.savings - left.savings)[0];
  const switchName = recommendation
    ? `${getModelById(recommendation.line.currentModelId).name} → ${recommendation.line.targetModelName}`
    : "Workload optimization";
  const currentMonthlySpend = report?.currentMonthlySpend ?? 0;
  const optimizedMonthlySpend = report?.optimizedMonthlySpend ?? 0;
  const headline =
    annualSavings < 0
      ? `${formatMoney(Math.abs(annualSavings))}/yr estimated added spend`
      : `${formatMoney(annualSavings)}/yr in LLM savings found`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "58px 68px",
        background:
          "radial-gradient(ellipse at 88% 7%, #397f5d 0%, transparent 36%), linear-gradient(135deg, #153d2b 0%, #1f513b 65%, #143825 100%)",
        color: "#f7fff9",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          style={{
            width: 42,
            height: 42,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 12,
            background: "#d8f2e3",
            color: "#178454",
            fontSize: 26,
            fontWeight: 800,
          }}
        >
          T
        </div>
        <span style={{ fontSize: 26, fontWeight: 700 }}>TokenTrim</span>
        <span style={{ color: "#b9d8c4", fontSize: 17 }}>by Meterline</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <span
          style={{
            color: "#b9e8c7",
            fontSize: 17,
            fontWeight: 700,
            letterSpacing: 4,
          }}
        >
          LLM COST OPTIMIZATION
        </span>
        <strong
          style={{
            maxWidth: 1050,
            fontSize: annualSavings > 99_999_999 ? 62 : 76,
            lineHeight: 1.08,
            letterSpacing: -3,
          }}
        >
          {headline}
        </strong>
        <span style={{ color: "#d4e7da", fontSize: 23 }}>
          Top switch: {switchName}
        </span>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 52,
          borderTop: "1px solid rgba(255,255,255,0.22)",
          paddingTop: 22,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <span style={{ color: "#b9d8c4", fontSize: 15 }}>
            CURRENT / MONTH
          </span>
          <strong style={{ fontSize: 27 }}>
            {formatMoney(currentMonthlySpend, 2)}
          </strong>
        </div>
        <div style={{ color: "#b9e8c7", fontSize: 28 }}>→</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <span style={{ color: "#b9d8c4", fontSize: 15 }}>
            OPTIMIZED / MONTH
          </span>
          <strong style={{ fontSize: 27 }}>
            {formatMoney(optimizedMonthlySpend, 2)}
          </strong>
        </div>
        <span
          style={{
            marginLeft: "auto",
            color: "#c5e1ce",
            fontSize: 17,
          }}
        >
          tokentrim · public estimate
        </span>
      </div>
    </div>,
    size,
  );
}
