"use client";

import * as React from "react";
import { BrainCircuit, AlertTriangle, ShieldAlert, FileX2, CheckCircle2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import type { MLModelMetadata } from "@/lib/ml-engine/types";

interface MLDiagnosticsCardProps {
  modelInfo?: MLModelMetadata | null;
  isLoading?: boolean;
}

export function MLDiagnosticsCard({
  modelInfo,
  isLoading,
}: MLDiagnosticsCardProps) {
  return (
    <div className="space-y-6">
      {/* 1. Operational Inactivity & Scale Mismatch Notice */}
      <Card className="border border-amber-300 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20 shadow-xs">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <h3 className="font-bold text-sm text-[#16201B] dark:text-[#E9EFEA]">
                Machine Learning Status:{" "}
                <span className="text-amber-800 dark:text-amber-300 font-semibold">
                  INACTIVE FOR LIVE DECISIONS
                </span>
              </h3>
            </div>
            <span className="text-xs font-mono px-2.5 py-0.5 bg-amber-200/80 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 rounded-md border border-amber-300 dark:border-amber-700 font-bold">
              OPERATIONAL STATUS: FALSE
            </span>
          </div>

          <p className="text-xs text-[#59645E] dark:text-[#95A59C] leading-relaxed">
            The machine learning model prototype is strictly disabled for live academic decisions at MIT-ADT University.
            Early-warning classification is handled authoritatively and transparently by the deterministic{" "}
            <strong className="text-[#16201B] dark:text-[#E9EFEA]">rule-v2.0</strong> scoring engine.
          </p>

          <div className="p-3 rounded-lg bg-amber-100/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <span className="font-bold block">Scale Mismatch & Deprecation Rationale:</span>
              <p className="text-[11px] text-amber-900 dark:text-amber-300 leading-relaxed">
                The legacy ML artifact (<code className="font-mono text-[10px] bg-amber-200/60 dark:bg-amber-900/50 px-1 py-0.2 rounded">{modelInfo?.modelVersion || "ml-v1.0-logistic"}</code>)
                was formulated on synthetic data assuming a 4.0 GPA scale. Following institutional alignment with the
                Indian 10-point CBCS grading system (SGPA/CGPA), all statistical failure-probability inference has been suspended
                to prevent scale-mismatch distortions.
              </p>
            </div>
          </div>

          <div className="pt-2 text-[11px] text-[#59645E] dark:text-[#95A59C] flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
            <span>Provenance: {modelInfo?.datasetProvenance || "SYNTHETIC_ONLY_UNVERIFIED"}</span>
            <span>&bull;</span>
            <span>Real-World Validation: {modelInfo?.realWorldValidationStatus || "NOT_VERIFIED"}</span>
            <span>&bull;</span>
            <span>Operational Flag: false</span>
          </div>
        </CardContent>
      </Card>

      {/* 2. Explicit Unavailable State for Evaluation Metrics */}
      <Card className="card-olvara">
        <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-3 pt-4 px-5">
          <CardTitle className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
            <FileX2 className="w-4 h-4 text-[#59645E] dark:text-[#95A59C]" aria-hidden="true" />
            Validation Metrics & Feature Attributions
          </CardTitle>
          <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
            Empirical validation criteria and verification requirements for production statistical models
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="flex flex-col items-center justify-center text-center max-w-lg mx-auto py-6 space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] flex items-center justify-center text-[#59645E] dark:text-[#95A59C]">
              <ShieldAlert className="w-6 h-6 text-[#59645E] dark:text-[#95A59C]" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA]">
                Evaluation Metrics Unavailable
              </h4>
              <p className="text-xs text-[#59645E] dark:text-[#95A59C] leading-relaxed">
                Test set accuracy, precision, recall, F1-scores, ROC-AUC curves, and confusion matrices are withheld because
                they originate from unverified synthetic test sets. Institutional policy requires documented ground-truth labels
                and an independently audited, reproducible validation dataset before reporting predictive metrics.
              </p>
            </div>
            <div className="p-3 bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-lg text-left text-xs text-[#59645E] dark:text-[#95A59C] w-full space-y-1 mt-2">
              <span className="font-semibold block text-[#16201B] dark:text-[#E9EFEA]">Pre-requisites for Live Model Reactivation:</span>
              <ul className="text-[11px] text-[#59645E] dark:text-[#95A59C] space-y-0.5 list-disc list-inside">
                <li>Multi-term verified longitudinal records from MIT-ADT ERP.</li>
                <li>Alignment with Indian 10-point CBCS grading system.</li>
                <li>Institutional Ethics Committee approval for algorithmic risk scoring.</li>
                <li>Demonstrated superiority or calibration against deterministic rule-v2.0.</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Operational Governance & Dual-Engine Architecture */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="card-olvara">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-xs font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Active Primary Engine: rule-v2.0
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 text-xs text-[#59645E] dark:text-[#95A59C] space-y-1 leading-relaxed">
            <p>
              <strong className="text-[#16201B] dark:text-[#E9EFEA]">Deterministic & Auditable:</strong> Directly maps verifiable institutional parameters
              (attendance &lt; 75%, CGPA &lt; 5.0, active backlogs) to explainable priority levels.
            </p>
            <p className="text-[11px] text-[#59645E] dark:text-[#95A59C]">
              Active across 100% of enrolled students. Fails safe if academic records are missing.
            </p>
          </CardContent>
        </Card>

        <Card className="card-olvara">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-xs font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider flex items-center gap-1.5">
              <BrainCircuit className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C]" />
              Auxiliary Statistical Predictor: Inactive
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4 text-xs text-[#59645E] dark:text-[#95A59C] space-y-1 leading-relaxed">
            <p>
              <strong className="text-[#16201B] dark:text-[#E9EFEA]">Exploratory Prototype:</strong> Logistic regression was trained on synthetic test data.
              It is blocked from live academic decisions and generates no automated student penalties.
            </p>
            <p className="text-[11px] text-[#59645E] dark:text-[#95A59C]">
              Preserved in code for future prospective calibration only.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
