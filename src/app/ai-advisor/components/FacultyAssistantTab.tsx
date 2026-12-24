"use client";

import * as React from "react";
import {
  Sparkles,
  Send,
  BrainCircuit,
  MessageSquare,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  FileText,
  Clock,
  Layers,
  ShieldCheck,
  Search,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StudentAdvisoryProfile } from "@/types/domain";
import type { CloudflareAdvisoryResponse } from "@/lib/ai/cloudflare-advisor-client";

interface FacultyAssistantTabProps {
  student: StudentAdvisoryProfile;
  onAskQuestion: (question: string) => Promise<void>;
  isGenerating: boolean;
  advisoryResult: CloudflareAdvisoryResponse | null;
  lastQuestionAsked?: string;
}

export function FacultyAssistantTab({
  student,
  onAskQuestion,
  isGenerating,
  advisoryResult,
  lastQuestionAsked,
}: FacultyAssistantTabProps) {
  const [customQuery, setCustomQuery] = React.useState<string>("");

  const presetQuestions = [
    "Why does this student need academic support?",
    "Which recorded subjects require attention?",
    "What diagnostic questions should I ask during mentoring?",
    "What kind of prerequisite revision can be recommended?",
    "Explain the difference between this student's SGPA and CGPA.",
    "Which retrieved academic documents support this recommendation?",
    "What information is still missing?",
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuery.trim() || isGenerating) return;
    onAskQuestion(customQuery.trim());
    setCustomQuery("");
  };

  return (
    <div className="space-y-6">
      {/* Target Profile Isolation Pill */}
      <div className="flex items-center justify-between p-3.5 rounded-[14px] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-[#59645E] dark:text-[#95A59C]">Context Profile:</span>
          <span className="font-semibold text-[13px] text-[#16201B] dark:text-[#E9EFEA]">
            {student.displayName}
          </span>
          <Badge variant="outline" className="font-mono text-[10px]">
            {student.token}
          </Badge>
        </div>
        <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] font-medium">
          Isolated Context · RAG Grounded
        </span>
      </div>

      {/* Preset Query Chips */}
      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] block">
          Preset Inquiries (Click to Ask Gemma 4):
        </label>
        <div className="flex flex-wrap gap-2">
          {presetQuestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onAskQuestion(q)}
              disabled={isGenerating}
              className="text-left text-[12px] px-3 py-1.5 rounded-[12px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.1)] dark:border-white/[0.1] hover:border-[#255446]/40 hover:bg-[#255446]/5 dark:hover:bg-emerald-500/5 text-[#16201B] dark:text-[#E9EFEA] transition-all disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Query Input Form */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] block">
          Custom Faculty Inquiry
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            placeholder={`Ask a question regarding ${student.displayName}'s courses, grading, or mentoring...`}
            disabled={isGenerating}
            className="flex-1 px-3.5 py-2.5 rounded-[12px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] bg-white dark:bg-[#121E1A] text-[13px] text-[#16201B] dark:text-[#E9EFEA] focus:outline-none focus:ring-2 focus:ring-[#255446]/30 dark:focus:ring-emerald-500/30"
          />
          <Button
            variant="primary"
            type="submit"
            disabled={isGenerating || !customQuery.trim()}
            className="shrink-0 text-[12.5px] gap-2 px-4"
          >
            {isGenerating ? (
              <>
                <BrainCircuit className="w-4 h-4 animate-spin" />
                Consulting...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Ask Assistant
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Assistant Response Display */}
      {advisoryResult && (
        <div className="space-y-4 pt-2">
          {/* Out of Domain / No Relevant Sources Banner */}
          {(advisoryResult.isNoRelevantSources || advisoryResult.status === "NO_RELEVANT_SOURCES") && (
            <div className="p-4 rounded-[16px] border border-amber-500/30 bg-amber-500/10 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 space-y-2">
              <div className="flex items-center gap-2 font-bold text-[13px]">
                <HelpCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                No Matching Demonstration Sources Found (Zero Inferences Dispatched)
              </div>
              <p className="text-[12px] leading-relaxed">
                The demonstration knowledge library does not contain curriculum or policy documents relevant to this specific inquiry. External inferences to Cloudflare Workers AI were short-circuited to conserve compute quota. Advice is strictly constrained to transcript records.
              </p>
            </div>
          )}

          {/* Answer Card */}
          <Card variant="porcelain" className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                  Assistant Answer ({advisoryResult.model})
                </span>
                {lastQuestionAsked && (
                  <span className="text-[#59645E] dark:text-[#95A59C] italic">
                    &ldquo;{lastQuestionAsked}&rdquo;
                  </span>
                )}
              </div>
              <span className="font-mono text-zinc-500">
                Latency: {(advisoryResult.latencyMs / 1000).toFixed(2)}s · Neurons: {advisoryResult.neuronsUsed?.toFixed(1) || "0"}
              </span>
            </div>

            <div className="p-4 rounded-[12px] bg-white dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[13px] text-[#2C3831] dark:text-[#D5E0D8] leading-relaxed space-y-2">
              <p className="whitespace-pre-line">
                {advisoryResult.conversationalAnswer || advisoryResult.academicExplanation}
              </p>
            </div>

            {/* Citations Attached */}
            {advisoryResult.citations && advisoryResult.citations.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#59645E] dark:text-[#95A59C] block">
                  Grounding Source Citations ({advisoryResult.citations.length}):
                </span>
                <div className="space-y-2">
                  {advisoryResult.citations.map((c, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-[10px] bg-[rgba(20,32,27,0.02)] dark:bg-white/[0.02] border border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-[11.5px] space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                          [{c.documentId}] {c.sectionHeading}
                        </span>
                        <Badge variant="outline" className="text-[9.5px]">
                          {c.sourceStatus}
                        </Badge>
                      </div>
                      <p className="text-[#59645E] dark:text-[#95A59C] italic">
                        &ldquo;{c.supportingExcerpt}&rdquo;
                      </p>
                      <div className="text-[10px] text-amber-700 dark:text-amber-400 font-medium">
                        {c.disclaimer}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
