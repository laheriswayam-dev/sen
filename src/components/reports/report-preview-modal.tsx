"use client";

import * as React from "react";
import {
  X,
  ShieldCheck,
  Download,
  Loader2,
  FileSpreadsheet,
  AlertTriangle,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ColumnDefinition {
  name: string;
  type: string;
  example: string;
  note?: string;
}

export interface ReportTemplateInfo {
  id: string;
  title: string;
  category: string;
  categoryColor: string;
  description: string;
  audience: string;
  columns: ColumnDefinition[];
  format: string;
  securityNotice?: string;
}

interface ReportPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  template: ReportTemplateInfo | null;
  onExport: (templateId: string) => Promise<void>;
  isExporting: boolean;
}

export function ReportPreviewModal({
  isOpen,
  onClose,
  template,
  onExport,
  isExporting,
}: ReportPreviewModalProps) {
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isExporting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isExporting, onClose]);

  if (!isOpen || !template) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        className="bg-[#FBFCFA] dark:bg-[#172621] rounded-[22px] border border-[rgba(20,32,27,0.12)] dark:border-white/[0.08] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 pb-4 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] flex items-start justify-between bg-[#F8F8FA]/60 dark:bg-[#121E1A]/60">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-mono font-medium px-2.5 py-0.5 rounded-full border ${template.categoryColor}`}>
                {template.category}
              </span>
              <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C]">
                {template.format}
              </span>
            </div>
            <h3 id="report-preview-title" className="text-[20px] font-display font-medium text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
              {template.title}
            </h3>
            <p className="text-[13px] text-[#59645E] dark:text-[#95A59C] leading-relaxed">
              {template.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA] hover:bg-[#EDEDF0] dark:hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Audience & Scope Bar */}
        <div className="px-6 py-2.5 bg-[#F3F5F1] dark:bg-[#121E1A] border-b border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[12px] text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
          <Info className="w-3.5 h-3.5 flex-shrink-0 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
          <span>
            <strong>Primary Audience:</strong> {template.audience}
          </span>
        </div>

        {/* Content Body: Schema Table */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-[14px] font-display font-medium text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
                <span>Export Schema & Column Definitions</span>
              </h4>
              <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C]">
                {template.columns.length} columns defined
              </span>
            </div>

            <div className="border border-[rgba(20,32,27,0.12)] dark:border-white/[0.08] rounded-[14px] overflow-hidden">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#F8F8FA] dark:bg-white/[0.03] border-b border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#59645E] dark:text-[#95A59C] font-mono">
                    <th className="py-2.5 px-3.5 font-medium">Header Name</th>
                    <th className="py-2.5 px-3 font-medium">Type</th>
                    <th className="py-2.5 px-3 font-medium">Sample Value</th>
                    <th className="py-2.5 px-3.5 font-medium">Institutional Standard</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(20,32,27,0.06)] dark:divide-white/[0.06] font-mono">
                  {template.columns.map((col, idx) => (
                    <tr key={idx} className="hover:bg-[#F8F8FA] dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-2 px-3.5 font-medium text-[#16201B] dark:text-[#E9EFEA]">{col.name}</td>
                      <td className="py-2 px-3 text-[#59645E] dark:text-[#95A59C]">{col.type}</td>
                      <td className="py-2 px-3 text-[#255446] dark:text-emerald-400">{col.example}</td>
                      <td className="py-2 px-3.5 text-[#59645E] dark:text-[#95A59C] font-sans text-[11px]">{col.note || "Standard CBCS"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Security & Data Integrity Card */}
          <div className="p-4 rounded-[14px] bg-[#F8F8F9] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] space-y-2 text-[12px] text-[#59645E] dark:text-[#95A59C]">
            <div className="flex items-center gap-2 text-[#16201B] dark:text-[#E9EFEA] font-display font-medium">
              <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" aria-hidden="true" />
              <span>CSV Security & Escaping Protections</span>
            </div>
            <p className="leading-relaxed">
              Every text field is sanitized against spreadsheet formula injection (<code className="bg-[#EDEDF0] dark:bg-white/10 text-[#16201B] dark:text-[#E9EFEA] px-1 py-0.5 rounded text-[11px] font-mono">=, +, -, @, \t, \r, |, %</code>). RFC 4180 delimiter escaping and UTF-8 Byte Order Mark (<code className="bg-[#EDEDF0] dark:bg-white/10 text-[#16201B] dark:text-[#E9EFEA] px-1 py-0.5 rounded text-[11px] font-mono">\uFEFF</code>) ensure seamless compatibility with Microsoft Excel without corrupting Indian character sets. Missing values are preserved as <code className="bg-[#EDEDF0] dark:bg-white/10 text-[#16201B] dark:text-[#E9EFEA] px-1 py-0.5 rounded text-[11px] font-mono">N/A</code> or <code className="bg-[#EDEDF0] dark:bg-white/10 text-[#16201B] dark:text-[#E9EFEA] px-1 py-0.5 rounded text-[11px] font-mono">NOT_RECORDED</code> (never coerced to zero).
            </p>
            {template.securityNotice && (
              <div className="pt-1 flex items-start gap-1.5 text-[#B45309] dark:text-amber-400">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span className="font-sans text-[11px]">{template.securityNotice}</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 px-6 border-t border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F8F8FA] dark:bg-[#121E1A] flex items-center justify-between">
          <div className="text-[12px] font-mono text-[#59645E] dark:text-[#95A59C]">
            Audit logged as <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">REPORT_EXPORTED</span>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isExporting}
              className="text-[13px]"
            >
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onExport(template.id)}
              disabled={isExporting}
              className="gap-2 text-[13px] bg-[#15241F] hover:bg-[#255446] text-[#FBFCFA]"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Generating CSV...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export CSV Now</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
