/**
 * API client interacting with retention_core backend service.
 */

import {
  CustomerPredictors,
  SingleScoreResponse,
  ExplanationResult,
  PortfolioData,
  ValidatedThreshold,
} from "./types";

const API_BASE = "/api";

export class ApiError extends Error {
  errors?: string[];
  errorType?: string;
  constructor(message: string, errors?: string[], errorType?: string) {
    super(message);
    this.name = "ApiError";
    this.errors = errors;
    this.errorType = errorType;
  }
}

export async function fetchHealth(): Promise<{ status: string; model_version: string }> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error("Health check failed");
  return res.json();
}

export async function fetchModelInfo(): Promise<any> {
  const res = await fetch(`${API_BASE}/model-info`);
  if (!res.ok) throw new Error("Failed to load model metadata");
  return res.json();
}

export async function fetchSamplePresets(): Promise<{
  high_risk_preset: CustomerPredictors;
  low_risk_preset: CustomerPredictors;
}> {
  const res = await fetch(`${API_BASE}/sample-customers`);
  if (!res.ok) throw new Error("Failed to load customer presets");
  return res.json();
}

export async function scoreSingleCustomer(
  customerData: Partial<CustomerPredictors>,
  threshold: ValidatedThreshold = 0.35,
  includeExplanation: boolean = true,
  topK: number = 4
): Promise<SingleScoreResponse> {
  const res = await fetch(`${API_BASE}/score-single`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customer_data: customerData,
      threshold,
      include_explanation: includeExplanation,
      top_k: topK,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    const errorMsg = data.error || (data.errors ? data.errors.join(", ") : "Scoring request failed");
    throw new ApiError(errorMsg, data.errors, data.error_type);
  }

  return data.result;
}

export async function fetchCustomerExplanation(
  customerData: Partial<CustomerPredictors>,
  topK: number = 4
): Promise<ExplanationResult> {
  const res = await fetch(`${API_BASE}/explain`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customer_data: customerData,
      top_k: topK,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    const errorMsg = data.error || (data.errors ? data.errors.join(", ") : "Explanation request failed");
    throw new ApiError(errorMsg, data.errors, data.error_type);
  }

  return data.explanation;
}

export async function fetchDemoPortfolio(
  threshold: ValidatedThreshold = 0.35,
  size: number = 250
): Promise<PortfolioData> {
  const res = await fetch(`${API_BASE}/demo-portfolio?threshold=${threshold}&size=${size}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Failed to load sample portfolio");
  }
  return res.json();
}

export async function scoreBatchPortfolioCsv(
  csvText: string,
  threshold: ValidatedThreshold = 0.35
): Promise<PortfolioData> {
  const res = await fetch(`${API_BASE}/score-batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      csv_text: csvText,
      threshold,
      top_n: 10,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    const errorMsg = data.error || (data.errors ? data.errors.join("; ") : "Batch scoring failed");
    throw new ApiError(errorMsg, data.errors, data.error_type);
  }

  return {
    is_demo_data: false,
    dataset_name: "Uploaded Custom Portfolio",
    summary: data.summary,
    top_risk_customers: data.top_risk_customers,
    records: data.records,
  };
}
