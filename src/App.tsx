import React, { useState, useEffect } from "react";
import { Header } from "./components/Header";
import { PortfolioOverview } from "./components/PortfolioOverview";
import { CustomerAnalysis } from "./components/CustomerAnalysis";
import { PortfolioTriage } from "./components/PortfolioTriage";
import { ModelSpecifications } from "./components/ModelSpecifications";
import {
  ProductTab,
  ValidatedThreshold,
  PortfolioData,
  CustomerPredictors,
} from "./types";
import { fetchDemoPortfolio } from "./api";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function App() {
  const [activeTab, setActiveTab] = useState<ProductTab>("overview");
  const [threshold, setThreshold] = useState<ValidatedThreshold>(0.35);
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [loadingPortfolio, setLoadingPortfolio] = useState<boolean>(true);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [stagedCustomer, setStagedCustomer] = useState<CustomerPredictors | null>(null);

  // Load verified portfolio on initial mount
  useEffect(() => {
    let isMounted = true;
    async function loadInitialData() {
      setLoadingPortfolio(true);
      setPortfolioError(null);
      try {
        const data = await fetchDemoPortfolio(threshold, 250);
        if (isMounted) {
          setPortfolio(data);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error("Failed to load portfolio:", err);
          setPortfolioError(err.message || "Failed to connect to retention analytics service.");
        }
      } finally {
        if (isMounted) {
          setLoadingPortfolio(false);
        }
      }
    }

    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, []);

  // When threshold changes, update summary counts dynamically
  const handleThresholdChange = (newThreshold: ValidatedThreshold) => {
    setThreshold(newThreshold);
    if (portfolio) {
      const updatedFlagged = portfolio.records.filter(
        (r) => r.churn_probability >= newThreshold
      ).length;
      const total = portfolio.records.length;
      const rate = total > 0 ? Number(((updatedFlagged / total) * 100).toFixed(2)) : 0;

      setPortfolio({
        ...portfolio,
        summary: {
          ...portfolio.summary,
          threshold_used: newThreshold,
          flagged_for_retention: updatedFlagged,
          unflagged_standard_service: total - updatedFlagged,
          portfolio_flagged_rate_pct: rate,
        },
      });
    }
  };

  const handleInspectInAnalysis = (customer: CustomerPredictors) => {
    setStagedCustomer(customer);
    setActiveTab("analysis");
  };

  const flaggedCount = portfolio
    ? portfolio.records.filter((r) => r.churn_probability >= threshold).length
    : undefined;

  return (
    <div className="min-h-screen bg-[#0b0c10] text-slate-100 flex flex-col font-sans antialiased selection:bg-violet-500/30 selection:text-white">
      {/* Product Navigation Header */}
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        threshold={threshold}
        onThresholdChange={handleThresholdChange}
        flaggedCount={flaggedCount}
        totalCount={portfolio?.records.length}
      />

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {portfolioError && (
          <div className="mb-6 p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{portfolioError}</span>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 font-semibold text-2xs text-rose-200 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry Connection</span>
            </button>
          </div>
        )}

        {/* View Routing */}
        {activeTab === "overview" && (
          <PortfolioOverview
            portfolio={portfolio}
            threshold={threshold}
            onGoToTriage={() => setActiveTab("triage")}
            onGoToAnalysis={() => setActiveTab("analysis")}
          />
        )}

        {activeTab === "analysis" && (
          <CustomerAnalysis
            threshold={threshold}
            initialCustomer={stagedCustomer}
          />
        )}

        {activeTab === "triage" && (
          <PortfolioTriage
            portfolio={portfolio}
            threshold={threshold}
            onUpdatePortfolio={setPortfolio}
            onInspectInAnalysis={handleInspectInAnalysis}
          />
        )}

        {activeTab === "model" && <ModelSpecifications />}
      </main>

      {/* Modern High-End Dark Footer */}
      <footer className="bg-[#0b0c10] border-t border-white/[0.08] py-4 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-2xs">
            <span className="font-semibold text-slate-200">Attrivance</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400">Customer Retention Intelligence</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-3xs font-mono text-slate-400">
            <span>Engine: HistGradientBoosting (v1.0.0)</span>
            <span>TreeSHAP Exact Polynomial Explainer</span>
            <span className="text-violet-400 font-semibold">Active Policy: τ = {(threshold * 100).toFixed(0)}%</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
