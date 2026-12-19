import { nanoid } from "nanoid";
import mongoose, { Schema, type InferSchemaType } from "mongoose";

const reportSchema = new Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      default: () => nanoid(10),
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    email: { type: String, default: null },
    companyName: { type: String, default: null },
    role: { type: String, default: null },
    spendBand: { type: String, default: null },
    isPriceAlertOnly: { type: Boolean, default: false },
    workload: { type: Schema.Types.Mixed, required: true },
    results: { type: Schema.Types.Mixed, required: true },
    currentMonthlySpend: { type: Number, required: true },
    optimizedMonthlySpend: { type: Number, required: true },
    annualSavings: { type: Number, required: true },
  },
  { versionKey: false },
);

reportSchema.index({ createdAt: -1 });

export type ReportDocument = InferSchemaType<typeof reportSchema>;

export const Report =
  mongoose.models.Report ??
  mongoose.model<ReportDocument>("Report", reportSchema);
