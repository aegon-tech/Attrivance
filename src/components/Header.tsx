import React from "react";
import {
  Layers,
  UserCheck,
  ShieldAlert,
  SlidersHorizontal,
  Cpu,
  Activity,
  Info,
} from "lucide-react";
import { ProductTab, ValidatedThreshold } from "../types";

interface HeaderProps {
  activeTab: ProductTab;
  onTabChange: (tab: ProductTab) => void;
  threshold: ValidatedThreshold;
  onThresholdChange: (threshold: ValidatedThreshold) => void;
  flaggedCount?: number;
  totalCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  threshold,
  onThresholdChange,
  flaggedCount,
  totalCount,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-[#0c0e15]/95 backdrop-blur-md border-b border-white/[0.08]">
      {/* Top Application Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between py-3 gap-3">
          {/* Brand Identity & System Telemetry */}
          <div className="flex items-center gap-3.5">
            {/* Simple Typographic Wordmark & Product Mark */}
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-[#141724] border border-violet-500/30 text-violet-400 font-mono font-bold text-xs tracking-wider shrink-0 shadow-[0_0_12px_rgba(139,92,246,0.15)]">
                AT
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-base font-bold font-mono tracking-wider text-white">
                    ATTRIVANCE
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-3xs font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    v1.0.0
                  </span>
                  {totalCount !== undefined && (
                    <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-3xs font-mono text-slate-400 bg-white/[0.04] border border-white/[0.06]">
                      {totalCount} Scored Accounts
                    </span>
                  )}
                </div>
                <p className="text-2xs text-slate-400 mt-0.5 font-normal">
                  Customer Retention Intelligence
                </p>
              </div>
            </div>
          </div>

          {/* Right Action Bar: Operational Threshold Selector & Health */}
          <div className="flex items-center gap-3 self-start lg:self-center">
            {/* Operating Threshold Switcher */}
            <div className="flex items-center gap-2 bg-[#121520] px-2.5 py-1.5 rounded-lg border border-white/[0.08] shadow-inner">
              <div className="flex items-center gap-1.5 text-2xs text-slate-400">
                <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
                <span className="font-medium text-slate-300">Decision Threshold:</span>
              </div>

              <div className="inline-flex rounded-md p-0.5 bg-[#090a0f] border border-white/[0.06]">
                <button
                  type="button"
                  id="threshold-35-btn"
                  onClick={() => onThresholdChange(0.35)}
                  className={`px-2.5 py-1 text-2xs font-mono font-medium rounded transition-all duration-150 ${
                    threshold === 0.35
                      ? "bg-violet-600 text-white shadow-[0_0_10px_rgba(139,92,246,0.35)]"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                  title="Primary Retention Threshold (0.35): Optimized for balanced operational recall (89.5% recall, 91.2% precision)"
                >
                  0.35 <span className="opacity-75 font-sans">Primary</span>
                </button>

                <button
                  type="button"
                  id="threshold-50-btn"
                  onClick={() => onThresholdChange(0.50)}
                  className={`px-2.5 py-1 text-2xs font-mono font-medium rounded transition-all duration-150 ${
                    threshold === 0.50
                      ? "bg-violet-600 text-white shadow-[0_0_10px_rgba(139,92,246,0.35)]"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                  title="Conservative Baseline (0.50): High-precision triage setting (93.8% precision, 82.3% recall)"
                >
                  0.50 <span className="opacity-75 font-sans">Conservative</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Primary Workspace Navigation Tabs */}
        <nav className="flex space-x-1 border-t border-white/[0.06] pt-1.5 pb-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            id="tab-overview"
            onClick={() => onTabChange("overview")}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md transition-all shrink-0 ${
              activeTab === "overview"
                ? "bg-white/[0.08] text-white border border-white/[0.12] shadow-xs"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]"
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-violet-400" />
            <span>Portfolio Command</span>
          </button>

          <button
            type="button"
            id="tab-analysis"
            onClick={() => onTabChange("analysis")}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md transition-all shrink-0 ${
              activeTab === "analysis"
                ? "bg-white/[0.08] text-white border border-white/[0.12] shadow-xs"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]"
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 text-violet-400" />
            <span>Account Studio</span>
          </button>

          <button
            type="button"
            id="tab-triage"
            onClick={() => onTabChange("triage")}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md transition-all shrink-0 ${
              activeTab === "triage"
                ? "bg-white/[0.08] text-white border border-white/[0.12] shadow-xs"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-violet-400" />
            <span>Retention Queue</span>
            {flaggedCount !== undefined && (
              <span className="ml-1 px-1.5 py-0.2 rounded font-mono text-2xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                {flaggedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            id="tab-model"
            onClick={() => onTabChange("model")}
            className={`flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md transition-all shrink-0 ${
              activeTab === "model"
                ? "bg-white/[0.08] text-white border border-white/[0.12] shadow-xs"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]"
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-slate-400" />
            <span>Model</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
