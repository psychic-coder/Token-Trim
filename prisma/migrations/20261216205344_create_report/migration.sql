CREATE SCHEMA IF NOT EXISTS "public";

CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "email" TEXT,
    "companyName" TEXT,
    "role" TEXT,
    "spendBand" TEXT,
    "isPriceAlertOnly" BOOLEAN NOT NULL DEFAULT false,
    "workloadJson" JSONB NOT NULL,
    "resultsJson" JSONB NOT NULL,
    "currentMonthlySpend" DOUBLE PRECISION NOT NULL,
    "optimizedMonthlySpend" DOUBLE PRECISION NOT NULL,
    "annualSavings" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Report_createdAt_idx" ON "Report"("createdAt");
