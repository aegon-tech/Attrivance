import React, { useState, useMemo } from "react";
import {
  Search,
  Upload,
  AlertTriangle,
  CheckCircle2,
  ArrowUpDown,
  User,
  X,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Info,
  ChevronRight,
  ExternalLink,
  Layers,
} from "lucide-react";
import {
  PortfolioData,
  ScoredRecord,
  ValidatedThreshold,
  CustomerPredictors,
  ExplanationResult,
} from "../types";
import {
  scoreBatchPortfolioCsv,
  fetchCustomerExplanation,
  fetchDemoPortfolio,
  ApiError,
} from "../api";

interface PortfolioTriageProps {
  portfolio: PortfolioData | null;
  threshold: ValidatedThreshold;
  onUpdatePortfolio: (data: PortfolioData) => void;
  onInspectInAnalysis: (customer: CustomerPredictors) => void;
}

export const PortfolioTriage: React.FC<PortfolioTriageProps> = ({
  portfolio,
  threshold,
  onUpdatePortfolio,
  onInspectInAnalysis,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [flagFilter, setFlagFilter] = useState<"all" | "flagged" | "unflagged">("all");
  const [sortField, setSortField] = useState<"churn_probability" | "reference_id">("churn_probability");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<ScoredRecord | null>(null);
  const [customerExplanation, setCustomerExplanation] = useState<ExplanationResult | null>(null);
  const [loadingExplanation, setLoadingExplanation] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadValidationErrors, setUploadValidationErrors] = useState<string[]>([]);

  // Filter and sort records
  const filteredRecords = useMemo(() => {
    if (!portfolio?.records) return [];

    let result = portfolio.records.map((rec) => {
      // Re-evaluate flag based on current active threshold
      const isFlagged = rec.churn_probability >= threshold;
      return {
        ...rec,
        retention_flag: isFlagged,
      };
    });

    if (flagFilter === "flagged") {
      result = result.filter((r) => r.retention_flag);
    } else if (flagFilter === "unflagged") {
      result = result.filter((r) => !r.retention_flag);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((r) => r.reference_id.toLowerCase().includes(q));
    }

    result.sort((a, b) => {
      if (sortField === "churn_probability") {
        return sortAsc
          ? a.churn_probability - b.churn_probability
          : b.churn_probability - a.churn_probability;
      } else {
        return sortAsc
          ? a.reference_id.localeCompare(b.reference_id)
          : b.reference_id.localeCompare(a.reference_id);
      }
    });

    return result;
  }, [portfolio, threshold, flagFilter, searchQuery, sortField, sortAsc]);

  // Open customer detail drawer and fetch TreeSHAP attributions
  const handleOpenDetail = async (record: ScoredRecord) => {
    setSelectedCustomer(record);
    setCustomerExplanation(null);

    if (record.predictors) {
      setLoadingExplanation(true);
      try {
        const exp = await fetchCustomerExplanation(record.predictors, 4);
        setCustomerExplanation(exp);
      } catch (err) {
        console.error("Failed to load customer explanation:", err);
      } finally {
        setLoadingExplanation(false);
      }
    }
  };

  // CSV File Upload Handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setUploadValidationErrors([]);

    if (!file.name.endsWith(".csv")) {
      setUploadError("Invalid file format. Please upload a standard CSV file (.csv).");
      return;
    }

    setUploadLoading(true);
    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        if (!text || !text.trim()) {
          throw new Error("The uploaded CSV file is empty.");
        }

        const data = await scoreBatchPortfolioCsv(text, threshold);
        onUpdatePortfolio(data);
      } catch (err: any) {
        if (err instanceof ApiError && err.errors) {
          setUploadValidationErrors(err.errors);
          setUploadError("Portfolio schema validation failed. Please address the errors listed below.");
        } else {
          setUploadError(err.message || "Failed to parse and score the uploaded CSV.");
        }
      } finally {
        setUploadLoading(false);
      }
    };

    reader.onerror = () => {
      setUploadError("Failed to read file.");
      setUploadLoading(false);
    };

    reader.readAsText(file);
    e.target.value = "";
  };

  // Reset to verified sample dataset
  const handleReloadDemoData = async () => {
    setUploadLoading(true);
    setUploadError(null);
    setUploadValidationErrors([]);
    try {
      const data = await fetchDemoPortfolio(threshold, 250);
      onUpdatePortfolio(data);
    } catch (err: any) {
      setUploadError("Failed to reload verified portfolio: " + err.message);
    } finally {
      setUploadLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Workstation Control Bar */}
      <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-4 sm:p-5 shadow-lg shadow-black/20">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xs font-mono font-semibold uppercase tracking-wider text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded border border-violet-500/20">
                Retention Queue
              </span>
              <span className="text-2xs font-mono text-slate-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                {portfolio?.dataset_name || "Active Batch"}
              </span>
              <span className="text-2xs font-mono text-slate-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                N = {portfolio?.records.length || 0}
              </span>
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-white mt-1">
              Account Triage & Action Prioritization
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Ranked accounts sorted by estimated churn probability. Select any account to review local feature attributions and underlying predictors.
            </p>
          </div>

          {/* Batch Actions: Upload CSV & Reload Verified Sample */}
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="csv-upload-input"
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.3)] transition-all cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Score Batch CSV</span>
              <input
                type="file"
                id="csv-upload-input"
                accept=".csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <button
              type="button"
              id="reload-demo-data-btn"
              onClick={handleReloadDemoData}
              disabled={uploadLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border border-white/[0.08] bg-[#161824] hover:bg-[#1c2030] text-slate-300 transition-colors"
              title="Reload Standard Portfolio Sample"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${uploadLoading ? "animate-spin" : ""}`} />
              <span>Reset Standard Sample</span>
            </button>
          </div>
        </div>
      </div>

      {/* CSV Upload Error Notification */}
      {uploadError && (
        <div className="p-4 bg-rose-950/40 border border-rose-800/60 rounded-xl text-xs text-rose-300">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{uploadError}</span>
          </div>
          {uploadValidationErrors.length > 0 && (
            <ul className="list-disc list-inside mt-2 space-y-1 font-mono text-rose-400">
              {uploadValidationErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-[#11131c] rounded-xl border border-white/[0.08] p-3.5 shadow-lg shadow-black/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            id="search-ref-id"
            placeholder="Search by Reference ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs font-mono bg-[#161824] rounded-lg border border-white/[0.08] text-white placeholder-slate-500 focus:outline-hidden focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30"
          />
        </div>

        {/* Filter Segmentation Chips */}
        <div className="flex items-center gap-2">
          <span className="text-2xs font-mono uppercase text-slate-500">Filter:</span>
          <div className="inline-flex rounded-lg bg-[#161824] p-0.5 border border-white/[0.08]">
            <button
              type="button"
              id="filter-all"
              onClick={() => setFlagFilter("all")}
              className={`px-3 py-1 text-2xs font-mono rounded-md transition-all ${
                flagFilter === "all"
                  ? "bg-violet-600/30 text-violet-200 border border-violet-500/40 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All ({portfolio?.records.length || 0})
            </button>
            <button
              type="button"
              id="filter-flagged"
              onClick={() => setFlagFilter("flagged")}
              className={`px-3 py-1 text-2xs font-mono rounded-md transition-all ${
                flagFilter === "flagged"
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Flagged Only (τ ≥ {(threshold * 100).toFixed(0)}%)
            </button>
            <button
              type="button"
              id="filter-unflagged"
              onClick={() => setFlagFilter("unflagged")}
              className={`px-3 py-1 text-2xs font-mono rounded-md transition-all ${
                flagFilter === "unflagged"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Standard
            </button>
          </div>
        </div>
      </div>

      {/* Main Analytical Queue Table */}
      <div className="bg-[#11131c] rounded-xl border border-white/[0.08] shadow-lg shadow-black/20 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#161825] text-slate-400 font-mono text-2xs uppercase tracking-wider border-b border-white/[0.08]">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 cursor-pointer hover:text-white select-none"
                  onClick={() => {
                    if (sortField === "reference_id") {
                      setSortAsc(!sortAsc);
                    } else {
                      setSortField("reference_id");
                      setSortAsc(true);
                    }
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <span>Reference ID</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-500" />
                  </div>
                </th>

                <th
                  scope="col"
                  className="px-4 py-3 cursor-pointer hover:text-white select-none"
                  onClick={() => {
                    if (sortField === "churn_probability") {
                      setSortAsc(!sortAsc);
                    } else {
                      setSortField("churn_probability");
                      setSortAsc(false);
                    }
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <span>Churn Probability</span>
                    <ArrowUpDown className="w-3 h-3 text-slate-500" />
                  </div>
                </th>

                <th scope="col" className="px-4 py-3">
                  Policy Status
                </th>

                <th scope="col" className="px-4 py-3 font-mono">
                  Transactions (12m)
                </th>

                <th scope="col" className="px-4 py-3 font-mono">
                  Revolving Bal
                </th>

                <th scope="col" className="px-4 py-3 font-mono">
                  Support Contacts
                </th>

                <th scope="col" className="px-4 py-3 text-right">
                  Action
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.04]">
              {filteredRecords.length > 0 ? (
                filteredRecords.map((rec) => {
                  const probPct = (rec.churn_probability * 100).toFixed(1);
                  const isHigh = rec.churn_probability >= 0.70;
                  const isMedium = rec.churn_probability >= threshold;

                  return (
                    <tr
                      key={rec.reference_id}
                      className={`hover:bg-white/[0.02] transition-colors ${
                        selectedCustomer?.reference_id === rec.reference_id
                          ? "bg-violet-600/10 border-l-2 border-violet-500"
                          : ""
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-medium text-slate-200">
                        {rec.reference_id}
                      </td>

                      <td className="px-4 py-3 font-mono">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`font-semibold ${
                              isHigh
                                ? "text-rose-400"
                                : isMedium
                                ? "text-amber-400"
                                : "text-slate-300"
                            }`}
                          >
                            {probPct}%
                          </span>
                          <div className="w-16 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${Math.min(rec.churn_probability * 100, 100)}%` }}
                              className={`h-full ${
                                isHigh
                                  ? "bg-rose-500"
                                  : isMedium
                                  ? "bg-amber-500"
                                  : "bg-slate-500"
                              }`}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        {rec.retention_flag ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-3xs font-mono font-semibold bg-rose-500/10 text-rose-300 border border-rose-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                            FLAGGED (≥ {(threshold * 100).toFixed(0)}%)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-3xs font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            STANDARD
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 font-mono text-slate-300">
                        {rec.predictors?.Total_Trans_Ct ?? "—"}
                      </td>

                      <td className="px-4 py-3 font-mono text-slate-300">
                        {rec.predictors?.Total_Revolving_Bal !== undefined
                          ? `$${rec.predictors.Total_Revolving_Bal.toLocaleString()}`
                          : "—"}
                      </td>

                      <td className="px-4 py-3 font-mono text-slate-300">
                        {rec.predictors?.Contacts_Count_12_mon ?? "—"}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(rec)}
                          className="px-2.5 py-1 text-2xs font-mono rounded bg-white/[0.04] hover:bg-violet-600/20 text-slate-300 hover:text-violet-300 border border-white/[0.08] hover:border-violet-500/30 transition-all"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 font-mono text-xs">
                    No accounts match the active search and filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Queue Footer */}
        <div className="px-4 py-3 bg-[#161825] border-t border-white/[0.08] text-2xs font-mono text-slate-400 flex items-center justify-between">
          <span>
            Displaying <strong className="text-white">{filteredRecords.length}</strong> of{" "}
            <strong className="text-white">{portfolio?.records.length || 0}</strong> accounts
          </span>
          <span className="text-slate-500">
            Ranked by {sortField === "churn_probability" ? "Probability" : "Reference ID"}{" "}
            ({sortAsc ? "Ascending" : "Descending"})
          </span>
        </div>
      </div>

      {/* Customer Detail Drawer / Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#11131c] rounded-2xl border border-white/[0.12] shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            {/* Modal Top */}
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 font-mono text-xs font-bold">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Cardholder Profile Assessment
                  </h3>
                  <span className="font-mono text-2xs text-slate-400">
                    {selectedCustomer.reference_id}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.05] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Score & Threshold Alignment Banner */}
            <div className="p-4 rounded-xl bg-[#161825] border border-white/[0.08] flex items-center justify-between">
              <div>
                <span className="text-3xs font-mono uppercase tracking-wider text-slate-400 block">
                  Model Estimated Churn Risk
                </span>
                <span className="text-2xl font-bold font-mono text-white tracking-tight">
                  {(selectedCustomer.churn_probability * 100).toFixed(1)}%
                </span>
              </div>

              <div>
                {selectedCustomer.churn_probability >= threshold ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-2xs font-mono font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse"></span>
                    Flagged for Retention
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-2xs font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                    Standard Account
                  </span>
                )}
              </div>
            </div>

            {/* Observed Account Indicators */}
            {selectedCustomer.predictors && (
              <div>
                <h4 className="text-2xs font-mono uppercase tracking-wider text-slate-400 mb-2">
                  Observed Account Indicators
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06]">
                    <span className="text-3xs font-mono text-slate-500 block">12m Transactions</span>
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      {selectedCustomer.predictors.Total_Trans_Ct}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06]">
                    <span className="text-3xs font-mono text-slate-500 block">12m Spend</span>
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      ${selectedCustomer.predictors.Total_Trans_Amt?.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06]">
                    <span className="text-3xs font-mono text-slate-500 block">Revolving Balance</span>
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      ${selectedCustomer.predictors.Total_Revolving_Bal?.toLocaleString()}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06]">
                    <span className="text-3xs font-mono text-slate-500 block">Support Contacts</span>
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      {selectedCustomer.predictors.Contacts_Count_12_mon}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* TreeSHAP Feature Attributions */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-2xs font-mono uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                  <span>Local Feature Attributions (TreeSHAP)</span>
                </h4>
                {loadingExplanation && (
                  <span className="text-3xs font-mono text-violet-400 animate-pulse">
                    Computing Shapley attributions...
                  </span>
                )}
              </div>

              {customerExplanation ? (
                <div className="space-y-3.5">
                  {/* Risk Drivers */}
                  <div>
                    <span className="text-3xs font-mono uppercase tracking-wider text-rose-400 block mb-1">
                      Top Risk Drivers (Increased Predicted Risk)
                    </span>
                    <div className="space-y-1.5">
                      {customerExplanation.top_risk_drivers.length > 0 ? (
                        customerExplanation.top_risk_drivers.map((d, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06] text-xs"
                          >
                            <div className="flex items-center justify-between text-2xs">
                              <span className="font-semibold text-slate-200">
                                {d.feature_name}
                              </span>
                              <div className="flex items-center gap-2 font-mono text-3xs">
                                <span className="text-slate-400">
                                  Val: {String(d.customer_value)}
                                </span>
                                <span className="text-rose-400 font-semibold">
                                  +{d.attribution_value.toFixed(2)}
                                </span>
                              </div>
                            </div>
                            <p className="text-3xs text-slate-400 mt-1">
                              {d.explanation_text}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-2xs text-slate-500 italic">No significant risk drivers identified.</p>
                      )}
                    </div>
                  </div>

                  {/* Protective Factors */}
                  <div>
                    <span className="text-3xs font-mono uppercase tracking-wider text-emerald-400 block mb-1">
                      Top Protective Factors (Decreased Predicted Risk)
                    </span>
                    <div className="space-y-1.5">
                      {customerExplanation.top_protective_factors.length > 0 ? (
                        customerExplanation.top_protective_factors.map((f, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded-lg bg-[#161825] border border-white/[0.06] text-xs"
                          >
                            <div className="flex items-center justify-between text-2xs">
                              <span className="font-semibold text-slate-200">
                                {f.feature_name}
                              </span>
                              <div className="flex items-center gap-2 font-mono text-3xs">
                                <span className="text-slate-400">
                                  Val: {String(f.customer_value)}
                                </span>
                                <span className="text-emerald-400 font-semibold">
                                  {f.attribution_value.toFixed(2)}
                                </span>
                              </div>
                            </div>
                            <p className="text-3xs text-slate-400 mt-1">
                              {f.explanation_text}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-2xs text-slate-500 italic">No major protective factors identified.</p>
                      )}
                    </div>
                  </div>
                </div>
              ) : !loadingExplanation ? (
                <div className="p-4 bg-[#161825] rounded-lg text-xs text-slate-500 text-center font-mono">
                  Explanation unavailable for this record.
                </div>
              ) : null}
            </div>

            {/* Modal Actions */}
            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between">
              {selectedCustomer.predictors && (
                <button
                  type="button"
                  onClick={() => {
                    onInspectInAnalysis(selectedCustomer.predictors!);
                    setSelectedCustomer(null);
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-mono rounded-lg bg-violet-600 hover:bg-violet-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.3)] transition-all"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Launch in Single Account Studio</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="px-4 py-2 text-xs font-mono rounded-lg border border-white/[0.08] bg-[#161825] hover:bg-[#1c2030] text-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
