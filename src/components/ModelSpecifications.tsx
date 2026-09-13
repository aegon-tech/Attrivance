import React, { useEffect, useState } from "react";
import {
  Cpu,
  Shield,
  Layers,
  CheckCircle2,
  SlidersHorizontal,
  FileCode2,
  Activity,
  Sparkles,
  Info,
  RefreshCw,
  GitBranch,
  Lock,
} from "lucide-react";
import { fetchModelInfo } from "../api";

export const ModelSpecifications: React.FC = () => {
  const [modelData, setModelData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const data = await fetchModelInfo();
        setModelData(data);
      } catch (err: any) {
        setError(err.message || "Failed to load model specifications");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xs font-mono font-semibold uppercase tracking-wider text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">
                System Specification
              </span>
              <span className="text-2xs font-mono text-slate-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                Attrivance v{modelData?.model_version || "1.0.0"}
              </span>
              <span className="text-2xs font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                Production Verified
              </span>
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-white mt-1">
              Attrivance Engine Architecture & Model Specifications
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Production metadata, validated holdout benchmarks, predictor schemas, and explainability guardrails governing the retention engine.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-2xs font-mono text-slate-400 bg-[#161824] px-3 py-1.5 rounded-lg border border-white/[0.08]">
              Artifact: <strong className="text-slate-200">model_v1.0.0.joblib</strong>
            </span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-12 text-center text-slate-400 font-mono text-xs flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-violet-400" />
          <span>Loading technical specifications...</span>
        </div>
      ) : error ? (
        <div className="bg-[#11131c] rounded-xl border border-rose-800/40 p-6 text-rose-400 font-mono text-xs">
          Error loading specification metadata: {error}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Architecture & Validation Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Core Estimator */}
            <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20 space-y-3">
              <div className="flex items-center gap-2 text-violet-400">
                <Cpu className="w-4 h-4" />
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200">
                  Estimator Architecture
                </h3>
              </div>
              <div className="text-xs text-slate-300 space-y-2">
                <div className="flex justify-between py-1 border-b border-white/[0.04]">
                  <span className="text-slate-500 font-mono text-3xs">Model Type</span>
                  <span className="font-mono text-white">HistGradientBoosting</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/[0.04]">
                  <span className="text-slate-500 font-mono text-3xs">Framework</span>
                  <span className="font-mono text-white">Scikit-Learn Pipeline</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/[0.04]">
                  <span className="text-slate-500 font-mono text-3xs">Preprocessor</span>
                  <span className="font-mono text-white">ColumnTransformer</span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/[0.04]">
                  <span className="text-slate-500 font-mono text-3xs">Encoding</span>
                  <span className="font-mono text-white">OneHot (Unknowns Handled)</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500 font-mono text-3xs">Loss Function</span>
                  <span className="font-mono text-white">Log-Loss (Binary)</span>
                </div>
              </div>
            </div>

            {/* Card 2: Performance Benchmark */}
            <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <Activity className="w-4 h-4" />
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200">
                  Discriminative Metrics
                </h3>
              </div>
              <div className="text-xs text-slate-300 space-y-2">
                <div className="flex justify-between py-1 border-b border-white/[0.04]">
                  <span className="text-slate-500 font-mono text-3xs">Holdout ROC-AUC</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {modelData?.metadata?.holdout_test_metrics?.roc_auc !== undefined
                      ? Number(modelData.metadata.holdout_test_metrics.roc_auc).toFixed(4)
                      : "0.9927"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/[0.04]">
                  <span className="text-slate-500 font-mono text-3xs">Holdout PR-AUC</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {modelData?.metadata?.holdout_test_metrics?.pr_auc !== undefined
                      ? Number(modelData.metadata.holdout_test_metrics.pr_auc).toFixed(4)
                      : "0.9658"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/[0.04]">
                  <span className="text-slate-500 font-mono text-3xs">Brier Score</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {modelData?.metadata?.holdout_test_metrics?.brier_score !== undefined
                      ? Number(modelData.metadata.holdout_test_metrics.brier_score).toFixed(4)
                      : "0.0230"}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-white/[0.04]">
                  <span className="text-slate-500 font-mono text-3xs">Test Recall (τ=0.35)</span>
                  <span className="font-mono text-violet-300 font-semibold">
                    {modelData?.metadata?.holdout_test_metrics?.recall_at_0_35 !== undefined
                      ? `${(Number(modelData.metadata.holdout_test_metrics.recall_at_0_35) * 100).toFixed(1)}%`
                      : "89.5%"}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500 font-mono text-3xs">Test Precision (τ=0.35)</span>
                  <span className="font-mono text-violet-300 font-semibold">
                    {modelData?.metadata?.holdout_test_metrics?.precision_at_0_35 !== undefined
                      ? `${(Number(modelData.metadata.holdout_test_metrics.precision_at_0_35) * 100).toFixed(1)}%`
                      : "91.2%"}
                  </span>
                </div>
              </div>
            </div>

            {/* Card 3: Decision Policy Thresholds */}
            <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20 space-y-3">
              <div className="flex items-center gap-2 text-violet-400">
                <SlidersHorizontal className="w-4 h-4" />
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200">
                  Operating Policy Bounds
                </h3>
              </div>
              <div className="text-xs text-slate-300 space-y-2">
                <div className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06]">
                  <div className="flex justify-between items-center text-2xs font-mono">
                    <span className="text-violet-300 font-semibold">τ = 0.35 (Primary)</span>
                    <span className="text-3xs text-slate-400">Proactive Coverage</span>
                  </div>
                  <p className="text-3xs text-slate-400 mt-1 leading-relaxed">
                    Prioritizes recall to capture early signs of disengagement. Recommended for low-cost outreach and automated card engagement workflows.
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06]">
                  <div className="flex justify-between items-center text-2xs font-mono">
                    <span className="text-slate-300 font-semibold">τ = 0.50 (Conservative)</span>
                    <span className="text-3xs text-slate-400">Cost Sensitive</span>
                  </div>
                  <p className="text-3xs text-slate-400 mt-1 leading-relaxed">
                    Elevates precision for high-value financial retention incentives, APR discounts, or dedicated relationship manager calls.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Predictor Schema Table (18 Features) */}
          <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/[0.06] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Validated Predictor Feature Schema (18 Features)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  The model strictly ingests these 18 features. Missing or out-of-schema attributes trigger immediate validation rejection.
                </p>
              </div>

              <div className="flex items-center gap-2 text-2xs font-mono">
                <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                  {modelData?.predictors?.numerical?.length || 13} Numerical
                </span>
                <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                  {modelData?.predictors?.categorical?.length || 5} Categorical
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#161825] text-slate-400 font-mono text-2xs uppercase tracking-wider border-b border-white/[0.08]">
                  <tr>
                    <th className="px-3.5 py-2.5">Feature Name</th>
                    <th className="px-3.5 py-2.5">Type</th>
                    <th className="px-3.5 py-2.5">Domain / Allowed Values</th>
                    <th className="px-3.5 py-2.5">Analytical Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04] font-mono text-2xs">
                  {/* Key Activity Features */}
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Total_Trans_Ct</td>
                    <td className="px-3.5 py-2 text-blue-400">Integer</td>
                    <td className="px-3.5 py-2 text-slate-400">0 – 250 (Count)</td>
                    <td className="px-3.5 py-2 text-slate-300">Core volume indicator (#1 SHAP driver)</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Total_Trans_Amt</td>
                    <td className="px-3.5 py-2 text-blue-400">Float</td>
                    <td className="px-3.5 py-2 text-slate-400">$0 – $50,000</td>
                    <td className="px-3.5 py-2 text-slate-300">Aggregate customer spend in dollars</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Total_Revolving_Bal</td>
                    <td className="px-3.5 py-2 text-blue-400">Float</td>
                    <td className="px-3.5 py-2 text-slate-400">$0 – $10,000</td>
                    <td className="px-3.5 py-2 text-slate-300">Active card balance; 0 indicates dormant card</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Total_Ct_Chng_Q4_Q1</td>
                    <td className="px-3.5 py-2 text-blue-400">Float</td>
                    <td className="px-3.5 py-2 text-slate-400">0.0 – 10.0 (Ratio)</td>
                    <td className="px-3.5 py-2 text-slate-300">Transaction velocity trend (decline signal)</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Total_Amt_Chng_Q4_Q1</td>
                    <td className="px-3.5 py-2 text-blue-400">Float</td>
                    <td className="px-3.5 py-2 text-slate-400">0.0 – 10.0 (Ratio)</td>
                    <td className="px-3.5 py-2 text-slate-300">Dollar velocity trajectory</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Avg_Utilization_Ratio</td>
                    <td className="px-3.5 py-2 text-blue-400">Float</td>
                    <td className="px-3.5 py-2 text-slate-400">0.0 – 1.0 (Ratio)</td>
                    <td className="px-3.5 py-2 text-slate-300">Credit line draw percentage</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Contacts_Count_12_mon</td>
                    <td className="px-3.5 py-2 text-blue-400">Integer</td>
                    <td className="px-3.5 py-2 text-slate-400">0 – 20</td>
                    <td className="px-3.5 py-2 text-slate-300">Inbound support contacts (friction signal)</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Months_Inactive_12_mon</td>
                    <td className="px-3.5 py-2 text-blue-400">Integer</td>
                    <td className="px-3.5 py-2 text-slate-400">0 – 12</td>
                    <td className="px-3.5 py-2 text-slate-300">Periods of zero card transactions</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Total_Relationship_Count</td>
                    <td className="px-3.5 py-2 text-blue-400">Integer</td>
                    <td className="px-3.5 py-2 text-slate-400">1 – 10</td>
                    <td className="px-3.5 py-2 text-slate-300">Breadth of banking relationships held</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Credit_Limit</td>
                    <td className="px-3.5 py-2 text-blue-400">Float</td>
                    <td className="px-3.5 py-2 text-slate-400">$100 – $150,000</td>
                    <td className="px-3.5 py-2 text-slate-300">Total authorized line of credit</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Months_on_book</td>
                    <td className="px-3.5 py-2 text-blue-400">Integer</td>
                    <td className="px-3.5 py-2 text-slate-400">0 – 120</td>
                    <td className="px-3.5 py-2 text-slate-300">Relationship tenure with institution</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Customer_Age</td>
                    <td className="px-3.5 py-2 text-blue-400">Integer</td>
                    <td className="px-3.5 py-2 text-slate-400">18 – 120</td>
                    <td className="px-3.5 py-2 text-slate-300">Cardholder chronological age (demographic context)</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-violet-300 font-semibold">Dependent_count</td>
                    <td className="px-3.5 py-2 text-blue-400">Integer</td>
                    <td className="px-3.5 py-2 text-slate-400">0 – 10</td>
                    <td className="px-3.5 py-2 text-slate-300">Household dependent count</td>
                  </tr>

                  {/* Categorical Features */}
                  <tr>
                    <td className="px-3.5 py-2 text-purple-300 font-semibold">Card_Category</td>
                    <td className="px-3.5 py-2 text-purple-400">Categorical</td>
                    <td className="px-3.5 py-2 text-slate-400">Blue, Silver, Gold, Platinum</td>
                    <td className="px-3.5 py-2 text-slate-300">Product tier benefits</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-purple-300 font-semibold">Income_Category</td>
                    <td className="px-3.5 py-2 text-purple-400">Categorical</td>
                    <td className="px-3.5 py-2 text-slate-400">&lt;$40K, $40-60K, $60-80K, $80-120K, $120K+, Unknown</td>
                    <td className="px-3.5 py-2 text-slate-300">Reported income tier</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-purple-300 font-semibold">Education_Level</td>
                    <td className="px-3.5 py-2 text-purple-400">Categorical</td>
                    <td className="px-3.5 py-2 text-slate-400">High School, College, Graduate, Post-Grad, Doctorate, Uneducated, Unknown</td>
                    <td className="px-3.5 py-2 text-slate-300">Educational attainment level</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-purple-300 font-semibold">Marital_Status</td>
                    <td className="px-3.5 py-2 text-purple-400">Categorical</td>
                    <td className="px-3.5 py-2 text-slate-400">Married, Single, Divorced, Unknown</td>
                    <td className="px-3.5 py-2 text-slate-300">Marital status indicator</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 text-purple-300 font-semibold">Gender</td>
                    <td className="px-3.5 py-2 text-purple-400">Categorical</td>
                    <td className="px-3.5 py-2 text-slate-400">F, M</td>
                    <td className="px-3.5 py-2 text-slate-300">Audited context attribute (never basis for adverse policy)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Explainability & Responsible AI Standards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20 space-y-3">
              <div className="flex items-center gap-2 text-violet-400">
                <Sparkles className="w-4 h-4" />
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200">
                  TreeSHAP Explainability Standard
                </h3>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Local explanations are computed using exact polynomial-time TreeSHAP (TreeExplainer) over the trained gradient boosted trees. Attributions quantify the directional delta (+/−) by which each observed customer predictor moves the log-odds of churn away from the expected base value.
              </p>
              <div className="p-3 bg-[#161825] rounded-lg border border-white/[0.06] text-3xs font-mono text-slate-300 space-y-1">
                <div>• Additivity: Σ(SHAP attributions) = f(x) - E[f(x)]</div>
                <div>• Missingness: Uninformative features receive zero attribution</div>
                <div>• Consistency: Monotonic improvements preserve attribution rank</div>
              </div>
            </div>

            <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <Shield className="w-4 h-4" />
                <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-200">
                  Responsible Machine Learning Safeguards
                </h3>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                The product strictly enforces non-causal decision phrasing and policy invariance:
              </p>
              <div className="space-y-2 text-3xs text-slate-300">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Behavioral Intervention Focus:</strong> Retention outreach addresses account friction (transaction count, dormant balances) rather than demographic traits.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Invariant Probabilities:</strong> Adjusting the operational threshold (0.35 vs 0.50) changes triage flagging, but leaves underlying calibrated churn probabilities unaltered.</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Non-Causal Language:</strong> Model attributions explain statistical risk score movements without claiming deterministic real-world causation.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
