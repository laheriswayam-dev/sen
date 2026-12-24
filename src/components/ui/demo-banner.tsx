"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Sparkles, Shield, Info, X } from "lucide-react";

interface DbHealthResponse {
  status: "ok" | "unhealthy" | "degraded";
  database: "connected" | "disconnected" | "unconfigured";
  provider?: "supabase-postgresql" | "supabase";
  demoMode?: boolean;
}

export function DemoBanner() {
  const [health, setHealth] = React.useState<DbHealthResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);

  React.useEffect(() => {
    let isMounted = true;
    async function checkHealth() {
      try {
        const res = await fetch("/api/health/db", { cache: "no-store" });
        const data = await res.json();
        if (isMounted) {
          setHealth(data);
          setIsLoading(false);
        }
      } catch {
        if (isMounted) {
          setHealth({ status: "degraded", database: "disconnected" });
          setIsLoading(false);
        }
      }
    }
    checkHealth();
    return () => {
      isMounted = false;
    };
  }, []);

  const isConnected = health?.database === "connected";
  const isSupabase = health?.provider === "supabase";

  return (
    <>
      <div
        role="region"
        aria-label="Institutional system and runtime status"
        className="bg-[#15241F] text-[#FBFCFA] border-b border-white/[0.08] text-[11.5px] px-4 py-1.5 flex items-center justify-between"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 max-w-7xl mx-auto w-full">
          {/* Left: Application Identity & Subtitle */}
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-white tracking-tight text-[11.5px]">
              EDU-INSIGHT — Academic Management &amp; Student Progress
            </span>

            <span className="text-[#52525B] hidden md:inline">•</span>

            <span className="text-[#A1A1AA] hidden md:inline text-[11px]">
              MIT Art, Design and Technology University, Pune
            </span>
          </div>

          {/* Right: Runtime Status & Provenance Dialog Trigger */}
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] px-2 py-0.5 rounded-[6px] border ${
                isConnected
                  ? "bg-emerald-950/40 border-emerald-800/60 text-emerald-300"
                  : "bg-rose-950/40 border-rose-800/60 text-rose-300"
              }`}
            >
              {isConnected ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              ) : (
                <AlertCircle className="w-3 h-3 text-rose-400" />
              )}
              {isLoading
                ? "Connecting..."
                : isConnected && isSupabase
                ? "System Active • Supabase HTTPS"
                : isConnected
                ? "System Active • Persistent DB"
                : "Database Reconnecting"}
            </span>

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA] hover:text-white px-2 py-0.5 rounded-[6px] hover:bg-[#2B2B30] transition-colors"
              aria-label="View data provenance and architecture details"
            >
              <Info className="w-3 h-3 text-[#FF9100]" />
              <span className="hidden sm:inline">Data Scope &amp; Architecture</span>
            </button>
          </div>
        </div>
      </div>

      {/* Institutional Architecture & Data Scope Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="data-scope-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
        >
          <div className="bg-white/95 dark:bg-[#172621]/95 backdrop-blur-md rounded-[20px] max-w-xl w-full border border-[#DCDCE0] dark:border-white/[0.08] shadow-[0_20px_60px_rgba(0,0,0,0.18)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.6)] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EDEDF0] dark:border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#255446] dark:text-[#34D399]" />
                <h2 id="data-scope-modal-title" className="text-base font-semibold text-[#18181B] dark:text-[#E9EFEA] font-display">
                  Academic Management &amp; Data Provenance
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#6B6B70] dark:text-[#95A59C] hover:text-[#18181B] dark:hover:text-[#E9EFEA] hover:bg-[#F4F4F6] dark:hover:bg-white/[0.06] transition-colors"
                aria-label="Close dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-[#4A4A50] dark:text-[#95A59C] leading-relaxed">
              <div className="p-3 bg-[#F8F8FA] dark:bg-[#121E1A] rounded-[12px] border border-[#E4E4E8] dark:border-white/[0.08] space-y-1.5">
                <p className="font-medium text-[#18181B] dark:text-[#E9EFEA] text-xs">
                  MIT Art, Design and Technology University — Early Warning System
                </p>
                <p>
                  EDU-INSIGHT operates on a dedicated PostgreSQL database hosted over secure HTTPS on Supabase, connected to Vercel Hobby with multi-tenant role isolation.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-[10px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08]">
                  <div className="text-[10px] text-[#6B6B70] dark:text-[#95A59C] uppercase tracking-wider font-semibold font-mono">Active Cohort</div>
                  <div className="text-sm font-bold text-[#18181B] dark:text-[#E9EFEA] mt-0.5">987 Students</div>
                  <div className="text-[10px] text-[#6B6B70] dark:text-[#95A59C]">Across 48 academic classes (0 empty)</div>
                </div>
                <div className="p-2.5 rounded-[10px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08]">
                  <div className="text-[10px] text-[#6B6B70] dark:text-[#95A59C] uppercase tracking-wider font-semibold font-mono">Faculty &amp; Staff</div>
                  <div className="text-sm font-bold text-[#18181B] dark:text-[#E9EFEA] mt-0.5">61 Staff Accounts</div>
                  <div className="text-[10px] text-[#6B6B70] dark:text-[#95A59C]">48 Faculty • 6 HODs • 6 Mentors • 1 Admin</div>
                </div>
                <div className="p-2.5 rounded-[10px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08]">
                  <div className="text-[10px] text-[#6B6B70] dark:text-[#95A59C] uppercase tracking-wider font-semibold font-mono">Academic Records</div>
                  <div className="text-sm font-bold text-[#18181B] dark:text-[#E9EFEA] mt-0.5">7,502 Examination Records</div>
                  <div className="text-[10px] text-[#6B6B70] dark:text-[#95A59C]">CBCS letter grades, points, and SGPA/CGPA</div>
                </div>
                <div className="p-2.5 rounded-[10px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08]">
                  <div className="text-[10px] text-[#6B6B70] dark:text-[#95A59C] uppercase tracking-wider font-semibold font-mono">Active Interventions</div>
                  <div className="text-sm font-bold text-[#18181B] dark:text-[#E9EFEA] mt-0.5">220+ Mentorship Cases</div>
                  <div className="text-[10px] text-[#6B6B70] dark:text-[#95A59C]">Risk-linked faculty follow-ups</div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="font-semibold text-[#18181B] dark:text-[#E9EFEA] text-[11px] uppercase tracking-wider font-mono">
                  Transparent Data Provenance Standards
                </div>
                <ul className="space-y-1 text-[11px]">
                  <li className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F0FDF4] text-[#166534] border border-[#86EFAC]">Source Verified</span>
                    <span>731 CSE &amp; IT student records imported directly from official Result Grade Cards.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]">Estimated</span>
                    <span>Division assignments calculated to provide 100% faculty class coverage.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FCD34D]">Illustrative</span>
                    <span>256 student profiles across ECE, MECH, CIVIL, and AS to exercise all 48 faculty portals.</span>
                  </li>
                </ul>
              </div>

              <div className="p-2.5 bg-[#F3F5F1] dark:bg-[#121E1A] rounded-[10px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[11px] text-[#15241F] dark:text-[#E9EFEA] flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-[#255446] dark:text-[#34D399] shrink-0 mt-0.5" />
                <span>
                  <strong>Academic Safeguard Policy:</strong> Attendance percentages marked as estimated or illustrative do not trigger regulatory debarment penalties. All Gemini AI recommendations require faculty review before execution.
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#EDEDF0] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#FBFCFA] bg-[#15241F] hover:bg-[#255446] rounded-[10px] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
