"use client";

import * as React from "react";
import Link from "next/link";
import { UserPlus, UploadCloud, HeartHandshake, Download, Settings, Sparkles, ArrowRight } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface QuickActionsProps {
  onOpenCsvImport?: () => void;
  onOpenLogIntervention?: () => void;
  onOpenAddStudent?: () => void;
  onOpenAiAssistant?: () => void;
}

export function QuickActions({
  onOpenCsvImport,
  onOpenLogIntervention,
  onOpenAddStudent,
  onOpenAiAssistant,
}: QuickActionsProps = {}) {
  return (
    <Card className="col-span-full lg:col-span-1 border border-[#E4E4E8] dark:border-white/[0.08] rounded-[18px] bg-white/95 dark:bg-[#172621]/95 backdrop-blur-xs shadow-[0px_2px_8px_rgba(10,10,12,0.04)] dark:shadow-none">
      <CardHeader className="pb-3 pt-5 px-5 border-b border-[#F0F0F3] dark:border-white/[0.08]">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#FF9100]" aria-hidden="true" />
          <CardTitle className="font-sans text-[15px] font-semibold text-[#18181B] dark:text-[#E9EFEA]">
            Institutional Workflows
          </CardTitle>
        </div>
        <CardDescription className="text-xs text-[#6B6B70] dark:text-[#95A59C] mt-0.5">
          Direct action shortcuts for faculty, mentors, and administrators
        </CardDescription>
      </CardHeader>

      <CardContent className="p-5 space-y-2.5">
        {onOpenAiAssistant && (
          <button
            type="button"
            onClick={onOpenAiAssistant}
            className="w-full flex items-center justify-between p-3 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] hover:border-[rgba(20,32,27,0.15)] dark:hover:border-white/[0.18] transition-all text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#15241F] text-[#FBFCFA] flex-shrink-0 shadow-xs">
                <Sparkles className="w-4 h-4 text-[#ebdfc6]" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-[#15241F] dark:text-[#E9EFEA]">Gemini AI Academic Advisor</span>
                  <span className="font-mono text-[9px] font-bold bg-[#ebdfc6] text-[#15241F] px-1.5 py-0.2 rounded-[4px]">
                    AI
                  </span>
                </div>
                <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] leading-tight block">
                  Cohort synthesis and natural language guidance
                </span>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399] group-hover:translate-x-0.5 transition-transform" />
          </button>
        )}

        {onOpenCsvImport ? (
          <button
            type="button"
            onClick={onOpenCsvImport}
            className="w-full flex items-center justify-between p-3 rounded-[12px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] hover:border-[#DCDCE0] dark:hover:border-white/[0.18] transition-all text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800 text-[#2563EB] dark:text-blue-400 flex-shrink-0">
                <UploadCloud className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <span className="font-semibold text-xs text-[#18181B] dark:text-[#E9EFEA] block">Import Academic Records (CSV)</span>
                <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] leading-tight block">
                  Batch ingest examination grades &amp; attendance
                </span>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C] group-hover:translate-x-0.5 transition-transform" />
          </button>
        ) : (
          <Link href="/students" className="block">
            <div className="w-full flex items-center justify-between p-3 rounded-[12px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] hover:border-[#DCDCE0] dark:hover:border-white/[0.18] transition-all text-left group">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#EFF6FF] dark:bg-blue-950/40 border border-[#BFDBFE] dark:border-blue-800 text-[#2563EB] dark:text-blue-400 flex-shrink-0">
                  <UploadCloud className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-semibold text-xs text-[#18181B] dark:text-[#E9EFEA] block">Import Academic Records (CSV)</span>
                  <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] leading-tight block">
                    Batch ingest examination grades &amp; attendance
                  </span>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C] group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Link>
        )}

        {onOpenLogIntervention ? (
          <button
            type="button"
            onClick={onOpenLogIntervention}
            className="w-full flex items-center justify-between p-3 rounded-[12px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] hover:border-[#DCDCE0] dark:hover:border-white/[0.18] transition-all text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#F0FDF4] dark:bg-emerald-950/40 border border-[#BBF7D0] dark:border-emerald-800 text-[#16A34A] dark:text-emerald-400 flex-shrink-0">
                <HeartHandshake className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <span className="font-semibold text-xs text-[#18181B] dark:text-[#E9EFEA] block">Log Mentoring / Support Case</span>
                <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] leading-tight block">
                  Document counseling, action items &amp; follow-ups
                </span>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C] group-hover:translate-x-0.5 transition-transform" />
          </button>
        ) : (
          <Link href="/interventions" className="block">
            <div className="w-full flex items-center justify-between p-3 rounded-[12px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] hover:border-[#DCDCE0] dark:hover:border-white/[0.18] transition-all text-left group">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#F0FDF4] dark:bg-emerald-950/40 border border-[#BBF7D0] dark:border-emerald-800 text-[#16A34A] dark:text-emerald-400 flex-shrink-0">
                  <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-semibold text-xs text-[#18181B] dark:text-[#E9EFEA] block">Log Mentoring / Support Case</span>
                  <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] leading-tight block">
                    Document counseling, action items &amp; follow-ups
                  </span>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C] group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Link>
        )}

        <Link href="/reports" className="block">
          <div className="w-full flex items-center justify-between p-3 rounded-[12px] bg-[#F8F8FA] dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] text-[#18181B] dark:text-[#E9EFEA] hover:bg-white dark:hover:bg-[#1E312B] hover:border-[#DCDCE0] dark:hover:border-white/[0.18] transition-all text-left group">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] flex-shrink-0">
                <Download className="w-4 h-4 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
              </div>
              <div>
                <span className="font-semibold text-xs text-[#18181B] dark:text-[#E9EFEA] block">Download Formal Reports</span>
                <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] leading-tight block">
                  Export university attendance &amp; risk dossiers
                </span>
              </div>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C] group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>
      </CardContent>
    </Card>
  );
}
