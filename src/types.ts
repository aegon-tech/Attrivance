/**
 * TypeScript definitions for Attrivance - Customer Retention Intelligence.
 */

export interface CustomerPredictors {
  // Numerical Features (13)
  Total_Trans_Ct: number;
  Total_Trans_Amt: number;
  Total_Ct_Chng_Q4_Q1: number;
  Total_Amt_Chng_Q4_Q1: number;
  Total_Revolving_Bal: number;
  Avg_Utilization_Ratio: number;
  Contacts_Count_12_mon: number;
  Months_Inactive_12_mon: number;
  Total_Relationship_Count: number;
  Credit_Limit: number;
  Customer_Age: number;
  Months_on_book: number;
  Dependent_count: number;

  // Categorical Features (5)
  Gender: "F" | "M" | string;
  Income_Category: "$120K +" | "$40K - $60K" | "$60K - $80K" | "$80K - $120K" | "Less than $40K" | "Unknown" | string;
  Education_Level: "College" | "Doctorate" | "Graduate" | "High School" | "Post-Graduate" | "Uneducated" | "Unknown" | string;
  Marital_Status: "Divorced" | "Married" | "Single" | "Unknown" | string;
  Card_Category: "Blue" | "Gold" | "Platinum" | "Silver" | string;

  // Optional identifiers
  CLIENTNUM?: string | number;
  [key: string]: any;
}

export interface FeatureExplanation {
  feature_name: string;
  customer_value: any;
  attribution_value: number;
  impact_direction: "increases_predicted_risk" | "decreases_predicted_risk";
  explanation_text: string;
}

export interface ExplanationResult {
  reference_id?: string;
  churn_probability: number;
  top_risk_drivers: FeatureExplanation[];
  top_protective_factors: FeatureExplanation[];
  model_version: string;
}

export interface SingleScoreResponse {
  reference_id?: string;
  churn_probability: number;
  retention_flag: boolean;
  threshold_used: number;
  model_version: string;
  explanation?: ExplanationResult;
}

export interface ScoredRecord {
  reference_id: string;
  churn_probability: number;
  retention_flag: boolean;
  predictors?: CustomerPredictors;
}

export interface ProbabilityDistribution {
  min: number;
  q25: number;
  median: number;
  mean: number;
  q75: number;
  max: number;
}

export interface PortfolioSummary {
  total_customers_scored: number;
  flagged_for_retention: number;
  unflagged_standard_service: number;
  portfolio_flagged_rate_pct: number;
  threshold_used: number;
  model_version: string;
  probability_distribution: ProbabilityDistribution;
}

export interface PortfolioData {
  is_demo_data: boolean;
  dataset_name: string;
  summary: PortfolioSummary;
  top_risk_customers: ScoredRecord[];
  records: ScoredRecord[];
}

export type ProductTab = "overview" | "analysis" | "triage" | "model";
export type ValidatedThreshold = 0.35 | 0.50;
