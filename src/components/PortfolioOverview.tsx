import React, { useState } from "react";
import {
  Layers,
  Users,
  AlertTriangle,
  TrendingUp,
  Percent,
  SlidersHorizontal,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  ExternalLink,
  Info,
} from "lucide-react";
import { PortfolioData, ValidatedThreshold } from "../types";

interface PortfolioOverviewProps {
  portfolio: PortfolioData | null;
  threshold: ValidatedThreshold;
  onGoToTriage: () => void;
  onGoToAnalysis: () => void;
}

export const PortfolioOverview: React.FC<PortfolioOverviewProps> = ({
  portfolio,
  threshold,
  onGoToTriage,
  onGoToAnalysis,
}) => {
  const [hoveredDecile, setHoveredDecile] = useState<number | null>(null);

  if (!portfolio) {
    return (
      <div className="flex items-center justify-center p-20 text-slate-500 font-mono text-sm">
        <div className="flex items-center gap-2.5">
          <div className="h-4 w-4 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          <span>Synchronizing portfolio records...</span>
        </div>
      </div>
    );
  }

  const { summary, records, top_risk_customers } = portfolio;
  const dist = summary.probability_distribution;

  // Compute 10-bucket histogram for probability distribution
  const buckets = Array.from({ length: 10 }, (_, i) => ({
    decile: i,
    min: i * 0.1,
    max: (i + 1) * 0.1,
    label: `${i * 10}–${(i + 1) * 10}%`,
    count: 0,
  }));

  records.forEach((rec) => {
    const prob = rec.churn_probability;
    const bucketIdx = Math.min(Math.floor(prob * 10), 9);
    buckets[bucketIdx].count++;
  });

  const maxBucketCount = Math.max(...buckets.map((b) => b.count), 1);

  // Dynamic policy counts
  const countAt35 = records.filter((r) => r.churn_probability >= 0.35).length;
  const countAt50 = records.filter((r) => r.churn_probability >= 0.50).length;
  const pctAt35 = records.length > 0 ? ((countAt35 / records.length) * 100).toFixed(1) : "0.0";
  const pctAt50 = records.length > 0 ? ((countAt50 / records.length) * 100).toFixed(1) : "0.0";

  // Risk mass concentration: Top 20% accounts share of churn probability sum
  const totalProbSum = records.reduce((acc, r) => acc + r.churn_probability, 0);
  const sortedProbs = [...records].sort((a, b) => b.churn_probability - a.churn_probability);
  const top20Count = Math.max(Math.floor(records.length * 0.2), 1);
  const top20ProbSum = sortedProbs.slice(0, top20Count).reduce((acc, r) => acc + r.churn_probability, 0);
  const top20ConcentrationPct = totalProbSum > 0 ? ((top20ProbSum / totalProbSum) * 100).toFixed(0) : "0";

  return (
    <div className="space-y-6">
      {/* Portfolio Command Bar */}
      <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 shadow-lg shadow-black/20">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-2xs font-mono font-semibold uppercase tracking-wider text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">
                Portfolio Command
              </span>
              <span className="text-2xs font-mono text-slate-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                {portfolio.dataset_name}
              </span>
              <span className="text-2xs font-mono text-slate-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                Decile Resolution: 10 Bins
              </span>
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-white mt-1.5">
              Portfolio Churn Distribution & Operational Risk
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 max-w-3xl">
              Identify disengagement signals before customer attrition. Estimate customer churn risk and prioritize retention review under operating decision boundary{" "}
              <span className="font-mono text-violet-300 font-semibold">
                τ = {(threshold * 100).toFixed(0)}%
              </span>
              . Accounts at or above threshold are prioritized for proactive engagement.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onGoToTriage}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white shadow-[0_0_15px_rgba(139,92,246,0.3)] transition-all"
            >
              <span>Inspect Retention Queue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Primary & Secondary Metrics Hierarchy */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Metric 1: Customers Analyzed */}
        <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-4 relative overflow-hidden group">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-2xs font-mono uppercase tracking-wider text-slate-400">
              Evaluated Accounts
            </span>
            <Users className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition-colors" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-white tracking-tight">
              {summary.total_customers_scored.toLocaleString()}
            </span>
            <span className="text-2xs font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">
              100% Validated
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-white/[0.04] flex items-center justify-between text-2xs text-slate-500">
            <span>Feature Contract</span>
            <span className="font-mono text-slate-400">18 Approved Predictors</span>
          </div>
        </div>

        {/* Metric 2: Retention Flagged */}
        <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-4 relative overflow-hidden group">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-2xs font-mono uppercase tracking-wider text-rose-400">
              Retention Flagged
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-400 group-hover:text-rose-300 transition-colors" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-rose-300 tracking-tight">
              {summary.flagged_for_retention.toLocaleString()}
            </span>
            <span className="text-xs font-mono text-rose-400/90 font-medium">
              ({summary.portfolio_flagged_rate_pct}%)
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-white/[0.04] flex items-center justify-between text-2xs text-slate-500">
            <span>Operating Boundary</span>
            <span className="font-mono text-slate-400">Prob ≥ {(threshold * 100).toFixed(0)}%</span>
          </div>
        </div>

        {/* Metric 3: Average Churn Probability */}
        <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-4 relative overflow-hidden group">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-2xs font-mono uppercase tracking-wider text-slate-400">
              Mean Risk Probability
            </span>
            <Percent className="w-4 h-4 text-violet-400 group-hover:text-violet-300 transition-colors" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-white tracking-tight">
              {(dist.mean * 100).toFixed(1)}%
            </span>
            <span className="text-2xs font-mono text-slate-400">
              Median: {(dist.median * 100).toFixed(1)}%
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-white/[0.04] flex items-center justify-between text-2xs text-slate-500">
            <span>Interquartile Range</span>
            <span className="font-mono text-slate-400">
              {(dist.q25 * 100).toFixed(1)}% – {(dist.q75 * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Metric 4: Peak Cohort Risk & Concentration */}
        <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-4 relative overflow-hidden group">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-2xs font-mono uppercase tracking-wider text-slate-400">
              Risk Concentration
            </span>
            <TrendingUp className="w-4 h-4 text-amber-400 group-hover:text-amber-300 transition-colors" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-amber-300 tracking-tight">
              {top20ConcentrationPct}%
            </span>
            <span className="text-2xs text-slate-400">
              in top 20% accounts
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-white/[0.04] flex items-center justify-between text-2xs text-slate-500">
            <span>Peak Cohort Probability</span>
            <span className="font-mono text-rose-400 font-medium">{(dist.max * 100).toFixed(1)}%</span>
          </div>
        </div>
      </div>

      {/* Main Analytical Grid: Distribution & Policy Evaluation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Cols: Probability Distribution Histogram */}
        <div className="lg:col-span-8 bg-[#11131c] rounded-xl border border-white/[0.08] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-white/[0.06]">
            <div>
              <h3 className="text-sm font-semibold tracking-tight text-white flex items-center gap-2">
                <span>Estimated Churn Probability Distribution</span>
                <span className="text-2xs font-mono text-slate-400 font-normal">
                  (10 Risk Deciles)
                </span>
              </h3>
              <p className="text-2xs text-slate-400">
                Continuous calibrated probabilities segmented by decile with active threshold marker
              </p>
            </div>

            <div className="flex items-center gap-3 text-2xs font-mono">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-slate-700 inline-block" />
                <span className="text-slate-400">Standard Service</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-rose-500 inline-block shadow-[0_0_6px_rgba(244,63,94,0.4)]" />
                <span className="text-rose-300 font-medium">Flagged for Outreach</span>
              </div>
            </div>
          </div>

          {/* Visualization Canvas */}
          <div className="pt-2">
            <div className="h-48 flex items-end gap-2 border-b border-white/[0.08] pb-1.5 relative">
              {/* Threshold Vertical Line */}
              <div
                className="absolute top-0 bottom-0 z-10 pointer-events-none flex flex-col items-center"
                style={{ left: `${threshold * 100}%` }}
              >
                <div className="bg-violet-500 text-white font-mono text-3xs font-semibold px-1.5 py-0.5 rounded shadow-[0_0_8px_rgba(139,92,246,0.5)] -translate-y-2">
                  τ = {(threshold * 100).toFixed(0)}%
                </div>
                <div className="w-px flex-1 bg-violet-400/80 border-l border-dashed border-violet-400 shadow-[0_0_6px_rgba(139,92,246,0.6)]" />
              </div>

              {/* Decile Bins */}
              {buckets.map((b) => {
                const heightPct = Math.max((b.count / maxBucketCount) * 100, 4);
                const isFlaggedDecile = (b.decile + 1) * 0.1 > threshold;
                const isHovered = hoveredDecile === b.decile;

                return (
                  <div
                    key={b.decile}
                    className="flex-1 flex flex-col items-center h-full justify-end group relative cursor-pointer"
                    onMouseEnter={() => setHoveredDecile(b.decile)}
                    onMouseLeave={() => setHoveredDecile(null)}
                  >
                    {/* Hover Tooltip */}
                    {isHovered && (
                      <div className="absolute -top-12 bg-[#1b1f2e] border border-white/[0.15] text-white text-2xs p-2 rounded-md shadow-xl pointer-events-none z-20 whitespace-nowrap">
                        <div className="font-mono text-violet-300 font-semibold">
                          Decile {b.decile + 1}: {b.label}
                        </div>
                        <div className="text-slate-300 text-3xs mt-0.5">
                          {b.count} accounts ({((b.count / summary.total_customers_scored) * 100).toFixed(1)}%)
                        </div>
                      </div>
                    )}

                    {/* Bar */}
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-sm transition-all duration-200 ${
                        isFlaggedDecile
                          ? "bg-rose-500/85 group-hover:bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.25)]"
                          : "bg-slate-700/80 group-hover:bg-slate-600"
                      }`}
                    />
                    <span className="text-3xs font-mono text-slate-400 mt-1">
                      {b.count}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* X-Axis Labels */}
            <div className="flex gap-2 text-3xs font-mono text-slate-500 justify-between px-0.5 pt-1.5">
              {buckets.map((b) => (
                <div key={b.decile} className="flex-1 text-center truncate">
                  {b.decile * 10}%
                </div>
              ))}
            </div>
          </div>

          {/* Operational Banner Note */}
          <div className="bg-[#161925] p-3 rounded-lg border border-white/[0.06] flex items-center justify-between text-2xs text-slate-300">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              <span>
                Active boundary threshold: <strong className="font-mono text-white">{(threshold * 100).toFixed(0)}%</strong>.
                Accounts above this line are queued for customer retention outreach.
              </span>
            </div>
            <span className="font-mono text-rose-300 font-medium">
              {summary.flagged_for_retention} accounts ({summary.portfolio_flagged_rate_pct}%)
            </span>
          </div>
        </div>

        {/* Right 4 Cols: Operational Policy Comparison & Tradeoffs */}
        <div className="lg:col-span-4 bg-[#11131c] rounded-xl border border-white/[0.08] p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-white flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
              <span>Operational Threshold Policies</span>
            </h3>
            <p className="text-2xs text-slate-400 mt-0.5">
              Compare cohort volume and trade-offs between validated thresholds
            </p>

            <div className="mt-3.5 space-y-2.5">
              {/* Primary 0.35 Card */}
              <div
                className={`p-3 rounded-lg border transition-all duration-150 ${
                  threshold === 0.35
                    ? "bg-[#181c2d] border-violet-500/50 shadow-[0_0_12px_rgba(139,92,246,0.15)]"
                    : "bg-[#141622] border-white/[0.06] opacity-75"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    Primary Retention Policy (0.35)
                  </span>
                  {threshold === 0.35 ? (
                    <span className="px-1.5 py-0.2 rounded font-mono text-3xs font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                      ACTIVE
                    </span>
                  ) : null}
                </div>
                <p className="text-2xs text-slate-400 mt-1">
                  Balanced high-recall operational setting. Captures 89.5% of churners with 91.2% precision.
                </p>
                <div className="mt-2 pt-2 border-t border-white/[0.06] flex items-center justify-between text-2xs font-mono">
                  <span className="text-slate-500">Flagged Cohort:</span>
                  <span className="text-white font-medium">
                    {countAt35} accounts ({pctAt35}%)
                  </span>
                </div>
              </div>

              {/* Conservative 0.50 Card */}
              <div
                className={`p-3 rounded-lg border transition-all duration-150 ${
                  threshold === 0.50
                    ? "bg-[#181c2d] border-violet-500/50 shadow-[0_0_12px_rgba(139,92,246,0.15)]"
                    : "bg-[#141622] border-white/[0.06] opacity-75"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    Conservative Triage (0.50)
                  </span>
                  {threshold === 0.50 ? (
                    <span className="px-1.5 py-0.2 rounded font-mono text-3xs font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                      ACTIVE
                    </span>
                  ) : null}
                </div>
                <p className="text-2xs text-slate-400 mt-1">
                  High-precision triage setting (93.8% precision) when intervention capacity or outreach budget is constrained.
                </p>
                <div className="mt-2 pt-2 border-t border-white/[0.06] flex items-center justify-between text-2xs font-mono">
                  <span className="text-slate-500">Flagged Cohort:</span>
                  <span className="text-white font-medium">
                    {countAt50} accounts ({pctAt50}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06] text-2xs text-slate-500">
            <span className="text-slate-400 font-medium">Mathematical Invariance:</span> Changing the operating boundary shifts intervention volume without modifying underlying calibrated probabilities.
          </div>
        </div>
      </div>

      {/* Retention Queue Preview: Top Prioritized Accounts */}
      <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold tracking-tight text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Priority Retention Queue Preview</span>
            </h3>
            <p className="text-2xs text-slate-400">
              Highest-risk cardholders sorted by estimated churn probability for immediate operational review
            </p>
          </div>

          <button
            type="button"
            onClick={onGoToTriage}
            className="text-xs font-medium text-violet-400 hover:text-violet-300 flex items-center gap-1 transition-colors"
          >
            <span>View Full Queue ({records.length} Accounts)</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Top 5 Accounts List */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
          {top_risk_customers.slice(0, 5).map((customer, idx) => {
            const probPct = (customer.churn_probability * 100).toFixed(1);
            const isFlagged = customer.churn_probability >= threshold;

            return (
              <div
                key={customer.reference_id}
                className="bg-[#151824] rounded-lg border border-white/[0.06] p-3 hover:border-violet-500/40 hover:bg-[#1a1d2e] transition-all group"
              >
                <div className="flex items-center justify-between text-2xs">
                  <span className="font-mono text-slate-400">#{idx + 1}</span>
                  <span
                    className={`font-mono text-3xs font-semibold px-1.5 py-0.2 rounded ${
                      isFlagged
                        ? "bg-rose-500/10 text-rose-300 border border-rose-500/20"
                        : "bg-slate-700/40 text-slate-300 border border-slate-600/30"
                    }`}
                  >
                    {isFlagged ? "FLAGGED" : "STANDARD"}
                  </span>
                </div>

                <div className="mt-2 font-mono text-xs font-semibold text-white">
                  {customer.reference_id}
                </div>

                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-lg font-mono font-bold text-rose-400">
                    {probPct}%
                  </span>
                  <span className="text-3xs text-slate-500 font-mono">churn risk</span>
                </div>

                {customer.predictors && (
                  <div className="mt-2 pt-2 border-t border-white/[0.04] text-3xs font-mono text-slate-400 space-y-0.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Trans Ct:</span>
                      <span>{customer.predictors.Total_Trans_Ct ?? "—"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Utilization:</span>
                      <span>
                        {customer.predictors.Avg_Utilization_Ratio !== undefined
                          ? `${(customer.predictors.Avg_Utilization_Ratio * 100).toFixed(0)}%`
                          : "—"}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
