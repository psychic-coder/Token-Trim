import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SharedReportView } from "@/components/SharedReportView";
import { getPublicReport } from "@/lib/public-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ReportPageProps = {
  params: Promise<{ id: string }>;
};

function getAppUrl(): URL {
  return new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
}

function formatAnnualSavings(amount: number): string {
  const formattedAmount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
  return amount < 0
    ? `Estimated annual spend increase of ${formattedAmount.replace("-", "")}`
    : `${formattedAmount}/yr estimated LLM savings`;
}

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReport(id);
  if (!report) {
    return {
      title: "Shared TokenTrim report",
      robots: { index: false, follow: false },
    };
  }

  const title = formatAnnualSavings(report.annualSavings);
  const description =
    "View this TokenTrim workload and model optimization estimate, including monthly spend and savings by lever.";
  const url = new URL(`/r/${report.id}`, getAppUrl());
  const imageUrl = new URL(`/r/${report.id}/opengraph-image`, getAppUrl());

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: "TokenTrim",
      images: [{ url: imageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function SharedReportPage({ params }: ReportPageProps) {
  const { id } = await params;
  const report = await getPublicReport(id);
  if (!report) {
    notFound();
  }

  return (
    <SharedReportView workloads={report.workload} results={report.results} />
  );
}
