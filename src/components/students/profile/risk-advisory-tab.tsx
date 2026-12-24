"use client";

import * as React from "react";
import {
  ShieldCheck,
  AlertOctagon,
  AlertTriangle,
  Info,
  Sparkles,
  Loader2,
  BrainCircuit,
  Scale,
  Calendar,
  AlertCircle,
  HelpCircle,
  FileCheck,
  CheckCircle2,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { RiskBadge, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { SelectDropdown } from "@/components/ui/select-dropdown";
import type { RiskAssessmentResult, ContributingFactor } from "@/lib/risk-engine/types";
import type { MLPredictionResult } from "@/lib/ml-engine/types";
import type { RiskLevel } from "@/types";

interface RiskAdvisoryTabProps {
  riskAssessment: RiskAssessmentResult | null;
  currentRisk: RiskLevel;
  currentRiskScore: number;
  student: any;
  mlPrediction: MLPredictionResult | null;
  aiAdvisingPlan: string | null;
  aiModel: string;
  isAiLoading: boolean;
  aiError: string | null;
  aiFocusArea: "general" | "attendance" | "academics" | "intervention_plan";
  onAiFocusAreaChange: (area: "general" | "attendance" | "academics" | "intervention_plan") => void;
  onGenerateAiPlan: () => void;
}

export function RiskAdvisoryTab({
  riskAssessment,
  currentRisk,
  currentRiskScore,
  student,
  mlPrediction,
  aiAdvisingPlan,
  aiModel,
  isAiLoading,
  aiError,
  aiFocusArea,
  onAiFocusAreaChange,
  onGenerateAiPlan,
}: RiskAdvisoryTabProps) {
  const contributingFactors = riskAssessment?.contributingFactors || [];
  const dataCoverage = riskAssessment?.dataCoverage;
  const isInsufficient = Boolean(
    dataCoverage?.isInsufficientData ||
    (riskAssessment as any)?.isInsufficientData ||
    student.isInsufficientData ||
    student.is_insufficient_data ||
    currentRisk === "INSUFFICIENT_DATA"
  );
  const attendanceRate = student.attendanceRate ?? student.attendancePercentage;

  return (
    <div className="space-y-6">
      {/* Risk Engine Breakdown Card */}
      <Card className="border border-[#E4E4E8] dark:border-white/[0.08] rounded-[18px] bg-white/90 dark:bg-[#172621]/90 backdrop-blur-xs shadow-[0px_2px_6px_rgba(10,10,12,0.03)] dark:shadow-none overflow-hidden">
        <CardHeader className="p-5 sm:p-6 border-b border-[#EDEDF0] dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <CardTitle className="text-base font-semibold text-[#18181B] dark:text-[#E9EFEA] tracking-tight">
                Explainable Deterministic Risk Assessment
              </CardTitle>
              <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-[6px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] font-semibold">
                {riskAssessment?.modelVersion || "rule-v2.0"} (Deterministic)
              </span>
            </div>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
              Deterministic rule evaluations based on active attendance, backlog count, and continuous assessment data.
            </CardDescription>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <span className="font-mono text-[10px] text-[#6B6B70] dark:text-[#95A59C] block uppercase tracking-wider font-semibold">Score</span>
              <span
                className={`font-mono text-2xl font-bold ${
                  isInsufficient
                    ? "text-[#C97520] dark:text-amber-400"
                    : currentRiskScore >= 60
                    ? "text-[#DC2626] dark:text-rose-400"
                    : currentRiskScore >= 30
                    ? "text-[#C97520] dark:text-amber-400"
                    : "text-[#16A34A] dark:text-emerald-400"
                }`}
              >
                {isInsufficient ? "--" : <AnimatedNumber value={currentRiskScore} />} <span className="text-xs text-[#6B6B70] dark:text-[#95A59C] font-normal">/ 100</span>
              </span>
            </div>
            <RiskBadge
              level={currentRisk}
              size="md"
              isInsufficientData={isInsufficient}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-5 p-5 sm:p-6">
          {/* Assessment Summary Box */}
          {riskAssessment?.explanation && (
            <div className="p-4 rounded-[14px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] text-xs text-[#18181B] dark:text-[#E9EFEA] space-y-1">
              <span className="text-xs text-[#15241F] dark:text-[#E9EFEA] block font-semibold flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
                Assessment Summary
              </span>
              <p className="leading-relaxed text-[#6B6B70] dark:text-[#95A59C]">{riskAssessment.explanation}</p>
            </div>
          )}

          {/* Data Completeness & Insufficient Data Banner */}
          {dataCoverage && (
            <div
              className={`p-3.5 rounded-[14px] border text-xs flex items-start gap-3 ${
                dataCoverage.isInsufficientData
                  ? "bg-[#FFF7ED] dark:bg-amber-950/40 border-[#FED7AA] dark:border-amber-800 text-[#C97520] dark:text-amber-400"
                  : dataCoverage.missingFields.length > 0
                  ? "bg-[#F8F8FA] dark:bg-[#121E1A] border-[#E4E4E8] dark:border-white/[0.08] text-[#18181B] dark:text-[#E9EFEA]"
                  : "bg-[#F0FDF4] dark:bg-emerald-950/40 border-[#BBF7D0] dark:border-emerald-800 text-[#16A34A] dark:text-emerald-400"
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5 flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    Data Completeness: <AnimatedNumber value={`${dataCoverage.completenessPercentage}%`} /> (Confidence:{" "}
                    {riskAssessment?.confidenceScore ? `${(riskAssessment.confidenceScore * 100).toFixed(0)}%` : "N/A"})
                  </span>
                  {dataCoverage.isInsufficientData && (
                    <span className="font-mono text-[10px] uppercase bg-[#FED7AA] dark:bg-amber-900/60 text-[#C97520] dark:text-amber-300 px-2 py-0.5 rounded-[4px] font-bold">
                      Insufficient Data
                    </span>
                  )}
                </div>
                <p className="text-[11px] opacity-90">
                  {dataCoverage.warningMessage || "All core academic baseline indicators are recorded and verified."}
                </p>
              </div>
            </div>
          )}

          {/* Attendance Low Session Rate Advisory */}
          {attendanceRate !== undefined && attendanceRate !== null && Number(attendanceRate) < 75.0 && (
            <div className="p-4 rounded-[14px] bg-[#FEF2F2] dark:bg-rose-950/40 border border-[#FCA5A5] dark:border-rose-800 text-[#DC2626] dark:text-rose-400 text-xs flex items-start gap-3">
              <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626] dark:text-rose-400" aria-hidden="true" />
              <div className="space-y-0.5">
                <span className="font-bold block">
                  Attendance Advisory Notice ({Number(attendanceRate).toFixed(1)}%)
                </span>
                <p className="text-[11.5px] text-[#DC2626]/90 dark:text-rose-300 leading-relaxed">
                  Student attendance rate is currently at {Number(attendanceRate).toFixed(1)}% across recorded academic sessions. Proactive faculty engagement and mentoring review is recommended.
                </p>
              </div>
            </div>
          )}

          {/* Contributing Factors Breakdown */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[#18181B] dark:text-[#E9EFEA] uppercase tracking-wider font-mono">
              Key Contributing Risk Factors ({contributingFactors.length})
            </h4>

            {contributingFactors.length > 0 ? (
              <div className="grid grid-cols-1 gap-2.5">
                {contributingFactors.map((factor: ContributingFactor, idx: number) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-[12px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs hover:border-[rgba(20,32,27,0.2)] dark:hover:border-white/[0.2] transition-all"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-[#15241F] dark:text-[#E9EFEA]">
                          {factor.factor}
                        </span>
                        <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[4px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                          +{factor.pointsContributed} pts
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#59645E] dark:text-[#95A59C]">{factor.details}</p>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-mono text-[10.5px] px-2.5 py-1 rounded-[6px] font-bold border ${
                          factor.impact === "HIGH"
                            ? "bg-[#FEF2F2] dark:bg-rose-950/40 text-[#DC2626] dark:text-rose-400 border-[#FCA5A5] dark:border-rose-800"
                            : factor.impact === "MEDIUM"
                            ? "bg-[#FFF7ED] dark:bg-amber-950/40 text-[#C97520] dark:text-amber-400 border-[#FED7AA] dark:border-amber-800"
                            : "bg-[#F8F8FA] dark:bg-white/[0.06] text-[#6B6B70] dark:text-[#95A59C] border-[#E4E4E8] dark:border-white/[0.08]"
                        }`}
                      >
                        {factor.impact} IMPACT
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#6B6B70] dark:text-[#95A59C] italic">No active risk factors identified for this student.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Grounded Google Gemini AI Advisory Card */}
      <Card className="border border-[#E4E4E8] dark:border-white/[0.08] rounded-[18px] bg-white/90 dark:bg-[#172621]/90 backdrop-blur-xs shadow-[0px_2px_6px_rgba(10,10,12,0.03)] dark:shadow-none overflow-hidden">
        <CardHeader className="p-5 sm:p-6 border-b border-[#EDEDF0] dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-[8px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA]">
                  <Sparkles className="w-4 h-4 text-[#D39447]" aria-hidden="true" />
                </div>
                <CardTitle className="text-base font-semibold text-[#15241F] dark:text-[#E9EFEA] tracking-tight">
                  Grounded Gemini AI Academic Advisory
                </CardTitle>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-[6px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] font-semibold">
                  {aiModel}
                </span>
              </div>
              <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
                Contextual decision-support grounded strictly in verified institutional attendance and academic records.
              </CardDescription>
            </div>

            {/* Focus Area Controls & Generate CTA */}
            <div className="flex flex-wrap items-center gap-2">
              <SelectDropdown
                value={aiFocusArea}
                onChange={(val) => onAiFocusAreaChange(val as any)}
                widthClass="w-48"
                size="sm"
                options={[
                  { value: "general", label: "General Overview" },
                  { value: "attendance", label: "Attendance Recovery" },
                  { value: "academics", label: "Academics & Backlogs" },
                  { value: "intervention_plan", label: "Actionable Plan" },
                ]}
              />

              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs bg-[#15241F] dark:bg-[#255446] hover:bg-[#255446] text-[#FBFCFA] shadow-xs font-medium"
                onClick={onGenerateAiPlan}
                disabled={isAiLoading}
                aria-label="Generate AI advisory recommendations"
              >
                {isAiLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Synthesizing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#FF9100]" aria-hidden="true" />
                    <span>Generate Advisory</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 sm:p-6 space-y-4">
          {aiError && (
            <div className="p-3.5 rounded-[12px] bg-[#FEF2F2] dark:bg-rose-950/40 border border-[#FCA5A5] dark:border-rose-800 text-xs text-[#DC2626] dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{aiError}</span>
            </div>
          )}

          {aiAdvisingPlan ? (
            <div className="p-5 rounded-[14px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] space-y-3 shadow-xs">
              <div className="font-mono text-[11px] font-semibold text-[#59645E] dark:text-[#95A59C] flex items-center justify-between border-b border-[#E4E4E8] dark:border-white/[0.08] pb-2">
                <span className="text-[#255446] dark:text-[#34D399] uppercase tracking-wider font-bold">AI Advisory Guidance</span>
                <span>Focus: {aiFocusArea.replace(/_/g, " ").toUpperCase()}</span>
              </div>
              <div className="text-xs leading-relaxed text-[#18181B] dark:text-[#E9EFEA] whitespace-pre-line space-y-2">
                {aiAdvisingPlan}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-[#6B6B70] dark:text-[#95A59C] space-y-2">
              <Sparkles className="w-6 h-6 text-slate-300 dark:text-[#95A59C] mx-auto" aria-hidden="true" />
              <p className="font-medium text-[#18181B] dark:text-[#E9EFEA]">Click &quot;Generate Advisory&quot; to synthesize an intervention guidance plan with Google Gemini.</p>
              <p className="text-[11px] text-[#8C8C94] dark:text-[#95A59C]">Grounded strictly on the student&apos;s verified attendance rate and course examination results.</p>
            </div>
          )}

          {/* Ethical Notice */}
          <div className="pt-3 border-t border-[#EDEDF0] dark:border-white/[0.08] flex items-center gap-2 text-[11px] text-[#6B6B70] dark:text-[#95A59C]">
            <Scale className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C] shrink-0" aria-hidden="true" />
            <span>
              <strong className="text-[#18181B] dark:text-[#E9EFEA]">Human-in-the-Loop Safeguard:</strong> AI-generated advice is purely decision-support. All consequential academic interventions must be reviewed and authorized by designated faculty mentors.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
