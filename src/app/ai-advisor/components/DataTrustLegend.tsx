"use client";

import * as React from "react";
import { ShieldCheck, Info, Database, AlertCircle, Sparkles, BookOpen, Layers } from "lucide-react";

export function DataTrustLegend() {
  const [isExpanded, setIsExpanded] = React.useState<boolean>(false);

  return (
    <div className="rounded-[16px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] bg-[#FBFCFA] dark:bg-[#15241F] p-3.5 space-y-2.5 transition-all">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#255446] dark:text-emerald-400 shrink-0" />
          <span className="text-[12.5px] font-bold text-[#16201B] dark:text-[#E9EFEA]">
            Data Trust, Provenance &amp; Academic Limitation Taxonomy
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-[11.5px] font-medium text-[#255446] dark:text-emerald-400 hover:underline flex items-center gap-1 self-start sm:self-auto"
        >
          {isExpanded ? "Collapse Taxonomy" : "View Data Taxonomy & Invariants"}
        </button>
      </div>

      {/* Six Visual Provenance Chips */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
        <div className="p-2 rounded-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-200">
          <div className="font-bold flex items-center gap-1 mb-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            TRANSCRIPT_FACT
          </div>
          <span className="text-[10px] opacity-80 block">Verified term grades, credits &amp; recorded backlogs</span>
        </div>

        <div className="p-2 rounded-[10px] bg-blue-500/10 border border-blue-500/20 text-blue-900 dark:text-blue-200">
          <div className="font-bold flex items-center gap-1 mb-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
            SYNTHETIC_DEMO
          </div>
          <span className="text-[10px] opacity-80 block">5 simulated student archetypes (Zero real PII)</span>
        </div>

        <div className="p-2 rounded-[10px] bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200">
          <div className="font-bold flex items-center gap-1 mb-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            MISSING_TELEMETRY
          </div>
          <span className="text-[10px] opacity-80 block">Attendance &amp; LMS unrecorded (Never fabricated)</span>
        </div>

        <div className="p-2 rounded-[10px] bg-purple-500/10 border border-purple-500/20 text-purple-900 dark:text-purple-200">
          <div className="font-bold flex items-center gap-1 mb-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
            RESEARCH_HEURISTIC
          </div>
          <span className="text-[10px] opacity-80 block">Provisional rules (Not official regulations)</span>
        </div>

        <div className="p-2 rounded-[10px] bg-sky-500/10 border border-sky-500/20 text-sky-900 dark:text-sky-200">
          <div className="font-bold flex items-center gap-1 mb-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
            AI_GENERATED_DRAFT
          </div>
          <span className="text-[10px] opacity-80 block">Gemma 4 proposal (Requires faculty review)</span>
        </div>

        <div className="p-2 rounded-[10px] bg-teal-500/10 border border-teal-500/20 text-teal-900 dark:text-teal-200">
          <div className="font-bold flex items-center gap-1 mb-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
            KNOWLEDGE_SOURCE
          </div>
          <span className="text-[10px] opacity-80 block">Curriculum &amp; mentoring syllabi chunks</span>
        </div>
      </div>

      {/* Expanded Governance & Limitation Principles */}
      {isExpanded && (
        <div className="pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-[11.5px] text-[#59645E] dark:text-[#95A59C] space-y-2 leading-relaxed">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <strong className="text-[#16201B] dark:text-[#E9EFEA] block font-semibold">
                Core Governance Boundaries:
              </strong>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>
                  <strong>Never represent simulated data as real:</strong> All student archetypes (Alpha through Epsilon) are purely synthetic. No actual MIT ADTU student records, PRNs, or transcripts are exposed.
                </li>
                <li>
                  <strong>Provisional heuristics vs Official ordinances:</strong> Rules A, B, and C are algorithmic research heuristics. They do not constitute official MIT-ADT ordinances or examination statutes.
                </li>
                <li>
                  <strong>No calibrated failure probabilities:</strong> Risk levels indicate heuristic thresholds for supportive academic attention, never mathematical predictions of academic termination.
                </li>
              </ul>
            </div>
            <div className="space-y-1">
              <strong className="text-[#16201B] dark:text-[#E9EFEA] block font-semibold">
                Integrity &amp; Diagnostic Guardrails:
              </strong>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>
                  <strong>Zero fabricated sensor metrics:</strong> Classroom attendance and LMS clickstream data are absent from this demonstration register; the system treats them strictly as missing.
                </li>
                <li>
                  <strong>Diagnostic distinction principle:</strong> Course backlogs denote end-semester exam deficits, not proven weakness across all syllabus modules. Advice is framed as diagnostic inquiry.
                </li>
                <li>
                  <strong>Human faculty oversight:</strong> All AI-generated intervention plans remain in draft state until reviewed and approved by faculty mentors or department heads.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

