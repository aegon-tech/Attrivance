import React, { useState } from "react";
import {
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  ArrowDownRight,
  ArrowUpRight,
  Shield,
  FileText,
  SlidersHorizontal,
  Info,
  Layers,
  ChevronRight,
} from "lucide-react";
import {
  CustomerPredictors,
  SingleScoreResponse,
  ValidatedThreshold,
} from "../types";
import { scoreSingleCustomer, fetchSamplePresets, ApiError } from "../api";

interface CustomerAnalysisProps {
  threshold: ValidatedThreshold;
  initialCustomer?: CustomerPredictors | null;
}

const DEFAULT_CUSTOMER: CustomerPredictors = {
  Total_Trans_Ct: 44,
  Total_Trans_Amt: 2533,
  Total_Ct_Chng_Q4_Q1: 0.517,
  Total_Amt_Chng_Q4_Q1: 0.655,
  Total_Revolving_Bal: 0,
  Avg_Utilization_Ratio: 0.0,
  Contacts_Count_12_mon: 3,
  Months_Inactive_12_mon: 2,
  Total_Relationship_Count: 4,
  Credit_Limit: 4500,
  Customer_Age: 46,
  Months_on_book: 36,
  Dependent_count: 2,
  Gender: "F",
  Income_Category: "Less than $40K",
  Education_Level: "Graduate",
  Marital_Status: "Married",
  Card_Category: "Blue",
};

export const CustomerAnalysis: React.FC<CustomerAnalysisProps> = ({
  threshold,
  initialCustomer,
}) => {
  const [formData, setFormData] = useState<CustomerPredictors>(
    initialCustomer || DEFAULT_CUSTOMER
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [scoreResult, setScoreResult] = useState<SingleScoreResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [activePreset, setActivePreset] = useState<string>("custom");
  const [activeSection, setActiveSection] = useState<"activity" | "balance" | "context">("activity");

  const handleChange = (field: keyof CustomerPredictors, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
    setActivePreset("custom");
    if (validationErrors.length > 0) setValidationErrors([]);
    if (errorMsg) setErrorMsg(null);
  };

  const handleLoadPreset = async (presetType: "high" | "low") => {
    setLoading(true);
    setErrorMsg(null);
    setValidationErrors([]);
    try {
      const presets = await fetchSamplePresets();
      const selected =
        presetType === "high" ? presets.high_risk_preset : presets.low_risk_preset;
      setFormData(selected);
      setActivePreset(presetType);

      const res = await scoreSingleCustomer(selected, threshold, true, 4);
      setScoreResult(res);
    } catch (err: any) {
      setErrorMsg("Failed to load preset: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData(DEFAULT_CUSTOMER);
    setScoreResult(null);
    setErrorMsg(null);
    setValidationErrors([]);
    setActivePreset("custom");
  };

  const handleScore = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setValidationErrors([]);

    try {
      const res = await scoreSingleCustomer(formData, threshold, true, 4);
      setScoreResult(res);
    } catch (err: any) {
      if (err instanceof ApiError && err.errors) {
        setValidationErrors(err.errors);
        setErrorMsg("Please review the highlighted validation requirements.");
      } else {
        setErrorMsg(err.message || "An unexpected error occurred while scoring.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Re-evaluate retention flag dynamically if threshold changes while customer is scored
  const effectiveRetentionFlag = scoreResult
    ? scoreResult.churn_probability >= threshold
    : false;

  // Semicircular Gauge Calculations
  const probVal = scoreResult ? scoreResult.churn_probability : 0;
  // Arc angle from 180 (left) to 0 (right)
  // radius = 80, cx = 100, cy = 90
  const gaugeAngle = 180 - probVal * 180;
  const thresholdAngle = 180 - threshold * 180;

  // Max attribution for scaling bar widths
  const maxRiskAttribution = scoreResult?.explanation?.top_risk_drivers.length
    ? Math.max(
        ...scoreResult.explanation.top_risk_drivers.map((d) => Math.abs(d.attribution_value)),
        0.1
      )
    : 1;

  const maxProtectiveAttribution = scoreResult?.explanation?.top_protective_factors.length
    ? Math.max(
        ...scoreResult.explanation.top_protective_factors.map((d) => Math.abs(d.attribution_value)),
        0.1
      )
    : 1;

  return (
    <div className="space-y-6">
      {/* Top Workstation Bar */}
      <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-4 sm:p-5 shadow-lg shadow-black/20">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xs font-mono font-semibold uppercase tracking-wider text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">
                Account Studio
              </span>
              <span className="text-2xs font-mono text-slate-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                TreeSHAP Local Attribution
              </span>
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-white mt-1">
              Account-Level Churn Evaluation & Feature Attribution
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Input cardholder profile signals to estimate churn risk and identify model-driven risk factors.
            </p>
          </div>

          {/* Quick Preset Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-2xs font-mono text-slate-500 uppercase mr-1">
              Test Cohorts:
            </span>
            <button
              type="button"
              id="preset-high-risk-btn"
              onClick={() => handleLoadPreset("high")}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all ${
                activePreset === "high"
                  ? "bg-rose-500/20 border-rose-500/40 text-rose-300 font-semibold shadow-[0_0_10px_rgba(244,63,94,0.2)]"
                  : "bg-[#161824] border-white/[0.08] text-slate-300 hover:bg-[#1c2030]"
              }`}
            >
              Elevated Risk Profile
            </button>
            <button
              type="button"
              id="preset-low-risk-btn"
              onClick={() => handleLoadPreset("low")}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-all ${
                activePreset === "low"
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-semibold shadow-[0_0_10px_rgba(16,185,129,0.2)]"
                  : "bg-[#161824] border-white/[0.08] text-slate-300 hover:bg-[#1c2030]"
              }`}
            >
              Standard Profile
            </button>
            <button
              type="button"
              id="reset-form-btn"
              onClick={handleReset}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.05] border border-white/[0.06] transition-colors"
              title="Reset Input Parameters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Validation Error Banner */}
      {validationErrors.length > 0 && (
        <div className="p-4 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Validation Checks Failed ({validationErrors.length} issues)</span>
          </div>
          <ul className="list-disc list-inside mt-2 space-y-1 font-mono text-rose-400">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {errorMsg && validationErrors.length === 0 && (
        <div className="p-4 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300 flex items-center gap-2 font-mono">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Workspace Grid: Form Workbench (Left 7 cols) & Decision Hub (Right 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Input Form Workbench */}
        <div className="lg:col-span-7 bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20 space-y-5">
          <form onSubmit={handleScore} className="space-y-5">
            {/* Section Switcher Tabs */}
            <div className="flex border-b border-white/[0.08] pb-2 space-x-2">
              <button
                type="button"
                onClick={() => setActiveSection("activity")}
                className={`text-xs font-medium px-3 py-1.5 rounded-md transition-all ${
                  activeSection === "activity"
                    ? "bg-violet-600/20 text-violet-300 border border-violet-500/30 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                1. Activity & Velocity
              </button>
              <button
                type="button"
                onClick={() => setActiveSection("balance")}
                className={`text-xs font-medium px-3 py-1.5 rounded-md transition-all ${
                  activeSection === "balance"
                    ? "bg-violet-600/20 text-violet-300 border border-violet-500/30 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                2. Balance & Credit
              </button>
              <button
                type="button"
                onClick={() => setActiveSection("context")}
                className={`text-xs font-medium px-3 py-1.5 rounded-md transition-all ${
                  activeSection === "context"
                    ? "bg-violet-600/20 text-violet-300 border border-violet-500/30 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                3. Relationship & Context
              </button>
            </div>

            {/* Section 1: Transaction & Activity */}
            {activeSection === "activity" && (
              <div className="space-y-4">
                <div className="text-2xs text-slate-400 font-mono">
                  Primary statistical drivers · Evaluates 12-month volume, velocity changes, and dormancy
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Total Transaction Count (12m)
                    </label>
                    <input
                      type="number"
                      id="input-Total_Trans_Ct"
                      min="0"
                      max="250"
                      value={formData.Total_Trans_Ct}
                      onChange={(e) => handleChange("Total_Trans_Ct", parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">Past 12-month transaction count</span>
                  </div>

                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Total Transaction Amount ($)
                    </label>
                    <input
                      type="number"
                      id="input-Total_Trans_Amt"
                      min="0"
                      max="50000"
                      value={formData.Total_Trans_Amt}
                      onChange={(e) => handleChange("Total_Trans_Amt", parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">Total aggregate spend in dollars</span>
                  </div>

                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Count Change Ratio (Q4 / Q1)
                    </label>
                    <input
                      type="number"
                      id="input-Total_Ct_Chng_Q4_Q1"
                      min="0"
                      max="10"
                      step="0.001"
                      value={formData.Total_Ct_Chng_Q4_Q1}
                      onChange={(e) => handleChange("Total_Ct_Chng_Q4_Q1", parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">Velocity ratio (&lt; 1.0 = deceleration)</span>
                  </div>

                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Amount Change Ratio (Q4 / Q1)
                    </label>
                    <input
                      type="number"
                      id="input-Total_Amt_Chng_Q4_Q1"
                      min="0"
                      max="10"
                      step="0.001"
                      value={formData.Total_Amt_Chng_Q4_Q1}
                      onChange={(e) => handleChange("Total_Amt_Chng_Q4_Q1", parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">Spend trajectory ratio</span>
                  </div>

                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Inactive Months (Past 12m)
                    </label>
                    <input
                      type="number"
                      id="input-Months_Inactive_12_mon"
                      min="0"
                      max="12"
                      value={formData.Months_Inactive_12_mon}
                      onChange={(e) => handleChange("Months_Inactive_12_mon", parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">Dormancy duration (0–12)</span>
                  </div>

                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Customer Service Contacts (12m)
                    </label>
                    <input
                      type="number"
                      id="input-Contacts_Count_12_mon"
                      min="0"
                      max="20"
                      value={formData.Contacts_Count_12_mon}
                      onChange={(e) => handleChange("Contacts_Count_12_mon", parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">Inbound support touchpoints</span>
                  </div>
                </div>
              </div>
            )}

            {/* Section 2: Balance & Credit */}
            {activeSection === "balance" && (
              <div className="space-y-4">
                <div className="text-2xs text-slate-400 font-mono">
                  Revolving credit exposure, limit utilization, and card classification
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Total Revolving Balance ($)
                    </label>
                    <input
                      type="number"
                      id="input-Total_Revolving_Bal"
                      min="0"
                      max="10000"
                      value={formData.Total_Revolving_Bal}
                      onChange={(e) => handleChange("Total_Revolving_Bal", parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">Unpaid balance rolled forward</span>
                  </div>

                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Average Utilization Ratio
                    </label>
                    <input
                      type="number"
                      id="input-Avg_Utilization_Ratio"
                      min="0"
                      max="1"
                      step="0.001"
                      value={formData.Avg_Utilization_Ratio}
                      onChange={(e) => handleChange("Avg_Utilization_Ratio", parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">0.0 (dormant) to 1.0 (fully drawn)</span>
                  </div>

                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Credit Limit ($)
                    </label>
                    <input
                      type="number"
                      id="input-Credit_Limit"
                      min="100"
                      max="150000"
                      value={formData.Credit_Limit}
                      onChange={(e) => handleChange("Credit_Limit", parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                      required
                    />
                    <span className="text-3xs text-slate-500 mt-1 block">Authorized card credit line</span>
                  </div>

                  <div>
                    <label className="block text-2xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Card Tier
                    </label>
                    <select
                      id="input-Card_Category"
                      value={formData.Card_Category}
                      onChange={(e) => handleChange("Card_Category", e.target.value)}
                      className="w-full px-3 py-2 bg-[#161824] border border-white/[0.08] rounded-lg text-sm font-mono text-white focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
                    >
                      <option value="Blue">Blue</option>
                      <option value="Silver">Silver</option>
                      <option value="Gold">Gold</option>
                      <option value="Platinum">Platinum</option>
                    </select>
                    <span className="text-3xs text-slate-500 mt-1 block">Product tier classification</span>
                  </div>
                </div>
              </div>
            )}

            {/* Section 3: Relationship & Context */}
            {activeSection === "context" && (
              <div className="space-y-4">
                <div className="text-2xs text-slate-400 font-mono">
                  Bank relationship tenure, multi-product depth, and account profile
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-3xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Products Held
                    </label>
                    <input
                      type="number"
                      id="input-Total_Relationship_Count"
                      min="1"
                      max="10"
                      value={formData.Total_Relationship_Count}
                      onChange={(e) => handleChange("Total_Relationship_Count", parseInt(e.target.value) || 1)}
                      className="w-full px-2.5 py-1.5 bg-[#161824] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-3xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Tenure (Months)
                    </label>
                    <input
                      type="number"
                      id="input-Months_on_book"
                      min="0"
                      max="120"
                      value={formData.Months_on_book}
                      onChange={(e) => handleChange("Months_on_book", parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 bg-[#161824] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-3xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Customer Age
                    </label>
                    <input
                      type="number"
                      id="input-Customer_Age"
                      min="18"
                      max="120"
                      value={formData.Customer_Age}
                      onChange={(e) => handleChange("Customer_Age", parseInt(e.target.value) || 18)}
                      className="w-full px-2.5 py-1.5 bg-[#161824] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-3xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Dependents
                    </label>
                    <input
                      type="number"
                      id="input-Dependent_count"
                      min="0"
                      max="10"
                      value={formData.Dependent_count}
                      onChange={(e) => handleChange("Dependent_count", parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 bg-[#161824] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                  <div>
                    <label className="block text-3xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Gender
                    </label>
                    <select
                      id="input-Gender"
                      value={formData.Gender}
                      onChange={(e) => handleChange("Gender", e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[#161824] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                    >
                      <option value="F">Female</option>
                      <option value="M">Male</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-3xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Income Tier
                    </label>
                    <select
                      id="input-Income_Category"
                      value={formData.Income_Category}
                      onChange={(e) => handleChange("Income_Category", e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[#161824] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                    >
                      <option value="Less than $40K">&lt; $40K</option>
                      <option value="$40K - $60K">$40K - $60K</option>
                      <option value="$60K - $80K">$60K - $80K</option>
                      <option value="$80K - $120K">$80K - $120K</option>
                      <option value="$120K +">$120K +</option>
                      <option value="Unknown">Unknown</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-3xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Education
                    </label>
                    <select
                      id="input-Education_Level"
                      value={formData.Education_Level}
                      onChange={(e) => handleChange("Education_Level", e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[#161824] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                    >
                      <option value="Uneducated">Uneducated</option>
                      <option value="High School">High School</option>
                      <option value="College">College</option>
                      <option value="Graduate">Graduate</option>
                      <option value="Post-Graduate">Post-Grad</option>
                      <option value="Doctorate">Doctorate</option>
                      <option value="Unknown">Unknown</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-3xs font-mono uppercase tracking-wider text-slate-300 mb-1">
                      Marital Status
                    </label>
                    <select
                      id="input-Marital_Status"
                      value={formData.Marital_Status}
                      onChange={(e) => handleChange("Marital_Status", e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-[#161824] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                    >
                      <option value="Single">Single</option>
                      <option value="Married">Married</option>
                      <option value="Divorced">Divorced</option>
                      <option value="Unknown">Unknown</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Submission Action Bar */}
            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                id="score-customer-btn"
                disabled={loading}
                className="flex-1 py-2.5 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs shadow-[0_0_15px_rgba(139,92,246,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <span className="font-mono">Evaluating Pipeline...</span>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Evaluate Account Risk</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Analytical Decision Hub */}
        <div className="lg:col-span-5 space-y-5">
          {scoreResult ? (
            <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20 space-y-5">
              {/* Precision Probability Gauge */}
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                  <span className="text-2xs font-mono uppercase tracking-wider text-slate-400">
                    Decision Assessment
                  </span>
                  <span className="font-mono text-3xs text-slate-500">
                    Engine v{scoreResult.model_version}
                  </span>
                </div>

                {/* Semicircular Gauge Visualization */}
                <div className="pt-3 flex flex-col items-center">
                  <div className="relative w-56 h-28 flex items-end justify-center">
                    <svg className="w-56 h-28 overflow-visible" viewBox="0 0 200 100">
                      {/* Background arc track (0 to 100) */}
                      <path
                        d="M 20 90 A 80 80 0 0 1 180 90"
                        fill="none"
                        stroke="#1e2235"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />

                      {/* Threshold marker tick */}
                      {(() => {
                        const rad = (thresholdAngle * Math.PI) / 180;
                        const x1 = 100 + 72 * Math.cos(rad);
                        const y1 = 90 - 72 * Math.sin(rad);
                        const x2 = 100 + 88 * Math.cos(rad);
                        const y2 = 90 - 88 * Math.sin(rad);
                        return (
                          <line
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="#8b5cf6"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                        );
                      })()}

                      {/* Active value fill arc */}
                      <path
                        d={`M 20 90 A 80 80 0 0 1 ${
                          100 + 80 * Math.cos((gaugeAngle * Math.PI) / 180)
                        } ${90 - 80 * Math.sin((gaugeAngle * Math.PI) / 180)}`}
                        fill="none"
                        stroke={effectiveRetentionFlag ? "#f43f5e" : "#10b981"}
                        strokeWidth="12"
                        strokeLinecap="round"
                        className="transition-all duration-500"
                      />
                    </svg>

                    {/* Centered Readout */}
                    <div className="absolute bottom-0 text-center flex flex-col items-center">
                      <span className="text-3xl font-mono font-bold tracking-tight text-white">
                        {(scoreResult.churn_probability * 100).toFixed(1)}%
                      </span>
                      <span className="text-3xs font-mono uppercase text-slate-400">
                        Estimated Churn Probability
                      </span>
                    </div>
                  </div>

                  {/* Range indicators */}
                  <div className="w-56 flex justify-between text-3xs font-mono text-slate-500 px-1 mt-2">
                    <span>0.0%</span>
                    <span className="text-violet-400 font-semibold">
                      τ = {(threshold * 100).toFixed(0)}%
                    </span>
                    <span>100.0%</span>
                  </div>

                  {/* Decision Rule & Status Badge */}
                  <div className="w-full mt-4 p-3 rounded-lg border bg-[#161825] flex items-center justify-between">
                    <div>
                      <div className="text-2xs text-slate-400">Decision Status</div>
                      <div className="text-xs font-semibold text-white mt-0.5">
                        {effectiveRetentionFlag
                          ? "Retention Intervention Flagged"
                          : "Standard Cardholder Service"}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded font-mono text-2xs font-semibold ${
                        effectiveRetentionFlag
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      }`}
                    >
                      {effectiveRetentionFlag ? "FLAGGED" : "STANDARD"}
                    </span>
                  </div>
                </div>
              </div>

              {/* TreeSHAP Feature Attributions Section */}
              {scoreResult.explanation && (
                <div className="space-y-4 pt-2 border-t border-white/[0.06]">
                  {/* Risk Drivers */}
                  <div>
                    <h4 className="text-2xs font-mono uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                      <ArrowUpRight className="w-3.5 h-3.5 text-rose-400" />
                      <span>Key Risk Drivers (TreeSHAP)</span>
                    </h4>
                    <p className="text-3xs text-slate-400 mt-0.5">
                      Observed indicators that increased predicted churn risk relative to baseline
                    </p>

                    <div className="mt-2 space-y-2">
                      {scoreResult.explanation.top_risk_drivers.length > 0 ? (
                        scoreResult.explanation.top_risk_drivers.map((driver, i) => {
                          const barPct = Math.min(
                            (Math.abs(driver.attribution_value) / maxRiskAttribution) * 100,
                            100
                          );

                          return (
                            <div
                              key={i}
                              className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06] space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-2xs">
                                <span className="font-semibold text-slate-200">
                                  {driver.feature_name}
                                </span>
                                <div className="flex items-center gap-2 font-mono text-3xs">
                                  <span className="text-slate-400">
                                    Val: {String(driver.customer_value)}
                                  </span>
                                  <span className="text-rose-400 font-semibold">
                                    +{driver.attribution_value.toFixed(2)}
                                  </span>
                                </div>
                              </div>

                              {/* Relative Contribution Bar */}
                              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${barPct}%` }}
                                  className="h-full bg-rose-500 rounded-full"
                                />
                              </div>

                              <p className="text-3xs text-slate-400 leading-relaxed">
                                {driver.explanation_text}
                              </p>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-2xs text-slate-500 italic">No significant risk drivers identified.</p>
                      )}
                    </div>
                  </div>

                  {/* Protective Factors */}
                  <div>
                    <h4 className="text-2xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <ArrowDownRight className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Protective Factors (TreeSHAP)</span>
                    </h4>
                    <p className="text-3xs text-slate-400 mt-0.5">
                      Observed indicators that decreased predicted churn risk relative to baseline
                    </p>

                    <div className="mt-2 space-y-2">
                      {scoreResult.explanation.top_protective_factors.length > 0 ? (
                        scoreResult.explanation.top_protective_factors.map((factor, i) => {
                          const barPct = Math.min(
                            (Math.abs(factor.attribution_value) / maxProtectiveAttribution) * 100,
                            100
                          );

                          return (
                            <div
                              key={i}
                              className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06] space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-2xs">
                                <span className="font-semibold text-slate-200">
                                  {factor.feature_name}
                                </span>
                                <div className="flex items-center gap-2 font-mono text-3xs">
                                  <span className="text-slate-400">
                                    Val: {String(factor.customer_value)}
                                  </span>
                                  <span className="text-emerald-400 font-semibold">
                                    {factor.attribution_value.toFixed(2)}
                                  </span>
                                </div>
                              </div>

                              {/* Relative Contribution Bar */}
                              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${barPct}%` }}
                                  className="h-full bg-emerald-500 rounded-full"
                                />
                              </div>

                              <p className="text-3xs text-slate-400 leading-relaxed">
                                {factor.explanation_text}
                              </p>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-2xs text-slate-500 italic">No major protective factors identified.</p>
                      )}
                    </div>
                  </div>

                  {/* Responsible Decision Context */}
                  <div className="p-3 bg-[#141724] rounded-lg border border-white/[0.06] text-3xs text-slate-400 leading-relaxed flex items-start gap-2">
                    <Info className="w-3.5 h-3.5 text-violet-400 shrink-0 mt-0.5" />
                    <span>
                      Retention outreach should directly address behavioral friction points (e.g. transaction engagement, support contacts). Demographic attributes provide background context and are monitored for equity.
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-8 shadow-lg shadow-black/20 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-xl bg-violet-600/10 border border-violet-500/20 flex items-center justify-center text-violet-400">
                <FileText className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-white">
                Ready for Risk Assessment
              </h3>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Configure cardholder profile signals on the left or select a preset cohort above, then trigger <strong>Evaluate Account Risk</strong>.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
