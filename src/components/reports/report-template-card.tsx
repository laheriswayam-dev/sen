"use client";

import * as React from "react";
import { Download, Loader2, ShieldCheck, Eye, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReportTemplateInfo } from "./report-preview-modal";

export interface ReportTemplateItem extends ReportTemplateInfo {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  tags: string[];
}

interface ReportTemplateCardProps {
  template: ReportTemplateItem;
  onExport: (templateId: string) => Promise<void>;
  onPreview: (template: ReportTemplateItem) => void;
  isExporting: boolean;
  isCompleted?: boolean;
}

export function ReportTemplateCard({
  template,
  onExport,
  onPreview,
  isExporting,
  isCompleted = false,
}: ReportTemplateCardProps) {
  const Icon = template.icon;

  return (
    <div className="flex flex-col justify-between rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] hover:border-[rgba(20,32,27,0.2)] dark:hover:border-white/[0.2] hover:-translate-y-0.5 transition-all duration-200 shadow-olvara overflow-hidden group">
      {/* Card Header & Body */}
      <div className="p-5 sm:p-6 pb-4 flex-1">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-[16px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.06] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shrink-0 group-hover:bg-[#15241F] dark:group-hover:bg-[#255446] group-hover:text-[#FBFCFA] transition-colors">
              <Icon className="w-5 h-5 text-[#255446] dark:text-[#34D399] group-hover:text-[#ebdfc6]" aria-hidden="true" />
            </div>
            <div>
              <span className={`inline-block text-[10.5px] font-mono font-bold px-2.5 py-0.5 rounded-[14px] border mb-1 ${template.categoryColor}`}>
                {template.category}
              </span>
              <h3 className="text-[15px] font-semibold text-[#16201B] dark:text-[#E9EFEA] leading-snug">
                {template.title}
              </h3>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#59645E] dark:text-[#95A59C] leading-relaxed mb-4">
          {template.description}
        </p>

        {/* Feature Tags */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {template.tags.map((tag, idx) => (
            <span
              key={idx}
              className="text-[10.5px] font-mono px-2.5 py-0.5 rounded-[14px] bg-[#EDF0EC] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#59645E] dark:text-[#95A59C]"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Card Action Footer */}
      <div className="px-5 sm:px-6 py-3.5 bg-white/40 dark:bg-white/[0.02] border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onPreview(template)}
          disabled={isExporting}
          className="text-xs font-semibold text-[#255446] dark:text-[#34D399] hover:text-[#15241F] dark:hover:text-[#E9EFEA] flex items-center gap-1.5 transition-colors"
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Preview Schema</span>
        </button>

        <div className="flex items-center gap-2">
          {isCompleted && !isExporting && (
            <span className="text-[11px] font-mono text-emerald-600 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Downloaded</span>
            </span>
          )}

          <Button
            size="sm"
            onClick={() => onExport(template.id)}
            disabled={isExporting}
            className="btn-pill-primary h-8 gap-1.5 text-xs font-semibold shadow-xs"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
