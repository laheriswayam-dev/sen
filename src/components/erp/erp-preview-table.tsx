"use client";

import * as React from "react";
import {
  CheckCircle2,
  AlertOctagon,
  AlertTriangle,
  Search,
  Filter,
  Sparkles,
} from "lucide-react";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { ERPMappedStudentPreview, ERPPreviewResult } from "@/lib/erp/types";

interface ERPPreviewTableProps {
  preview: ERPPreviewResult;
}

export function ERPPreviewTable({ preview }: ERPPreviewTableProps) {
  const [activeFilter, setActiveFilter] = React.useState<"ALL" | "READY" | "SKIPPED" | "ERROR">("ALL");
  const [searchTerm, setSearchTerm] = React.useState("");

  const filteredItems = React.useMemo(() => {
    return preview.previews.filter((item) => {
      // Status filter
      if (activeFilter === "READY" && item.status !== "READY_TO_INSERT") return false;
      if (activeFilter === "SKIPPED" && item.status !== "DUPLICATE_SKIPPED") return false;
      if (activeFilter === "ERROR" && item.status !== "VALIDATION_ERROR") return false;

      // Search filter
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesName = `${item.raw.first_name} ${item.raw.last_name}`.toLowerCase().includes(q);
        const matchesId = item.raw.student_id?.toLowerCase().includes(q) || item.raw.external_student_id?.toLowerCase().includes(q);
        const matchesEmail = item.raw.institutional_email?.toLowerCase().includes(q);
        const matchesDept = item.raw.department?.toLowerCase().includes(q);
        if (!matchesName && !matchesId && !matchesEmail && !matchesDept) return false;
      }

      return true;
    });
  }, [preview.previews, activeFilter, searchTerm]);

  return (
    <div className="space-y-4">
      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setActiveFilter("ALL")}
          className={`p-3.5 rounded-[16px] border text-left transition-all ${
            activeFilter === "ALL"
              ? "bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] border-[#15241F] dark:border-[#255446] shadow-sm"
              : "bg-[#FBFCFA] dark:bg-[#1E312B] text-[#16201B] dark:text-[#E9EFEA] border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] hover:bg-[#F3F5F1] dark:hover:bg-[#255446]/40"
          }`}
        >
          <span className={`text-[11px] block font-medium ${activeFilter === "ALL" ? "text-[#ebdfc6]" : "text-[#59645E] dark:text-[#95A59C]"}`}>
            Total Discovered
          </span>
          <span className="text-xl font-mono font-bold">{preview.discoveredCount}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter("READY")}
          className={`p-3.5 rounded-[16px] border text-left transition-all ${
            activeFilter === "READY"
              ? "bg-emerald-700 text-white border-emerald-700 shadow-sm"
              : "bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/50 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-medium ${activeFilter === "READY" ? "text-emerald-100" : "text-emerald-700 dark:text-emerald-300"}`}>
              Ready to Insert
            </span>
            <CheckCircle2 className={`w-3.5 h-3.5 ${activeFilter === "READY" ? "text-white" : "text-emerald-600 dark:text-emerald-400"}`} />
          </div>
          <span className="text-xl font-mono font-bold">{preview.insertableCount}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter("SKIPPED")}
          className={`p-3.5 rounded-[16px] border text-left transition-all ${
            activeFilter === "SKIPPED"
              ? "bg-amber-700 text-white border-amber-700 shadow-sm"
              : "bg-amber-50/70 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200 border-amber-200 dark:border-amber-800/50 hover:bg-amber-100/70 dark:hover:bg-amber-950/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-medium ${activeFilter === "SKIPPED" ? "text-amber-100" : "text-amber-700 dark:text-amber-300"}`}>
              Skipped (Existing)
            </span>
            <AlertTriangle className={`w-3.5 h-3.5 ${activeFilter === "SKIPPED" ? "text-white" : "text-amber-600 dark:text-amber-400"}`} />
          </div>
          <span className="text-xl font-mono font-bold">{preview.skippedCount}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter("ERROR")}
          className={`p-3.5 rounded-[16px] border text-left transition-all ${
            activeFilter === "ERROR"
              ? "bg-rose-700 text-white border-rose-700 shadow-sm"
              : "bg-rose-50/70 dark:bg-rose-950/30 text-rose-950 dark:text-rose-200 border-rose-200 dark:border-rose-800/50 hover:bg-rose-100/70 dark:hover:bg-rose-950/50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-medium ${activeFilter === "ERROR" ? "text-rose-100" : "text-rose-700 dark:text-rose-300"}`}>
              Validation Errors
            </span>
            <AlertOctagon className={`w-3.5 h-3.5 ${activeFilter === "ERROR" ? "text-white" : "text-rose-600 dark:text-rose-400"}`} />
          </div>
          <span className="text-xl font-mono font-bold">{preview.rejectedCount}</span>
        </button>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F3F5F1] dark:bg-[#121E1A] p-3 rounded-[14px] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#59645E] dark:text-[#95A59C]" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by student name, roll number, or email..."
            className="pl-9 h-8 text-xs bg-[#FBFCFA] dark:bg-[#172621] border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] rounded-[10px]"
          />
        </div>
        <div className="text-xs text-[#59645E] dark:text-[#95A59C] font-medium">
          Showing <strong className="text-[#16201B] dark:text-[#E9EFEA]">{filteredItems.length}</strong> of {preview.previews.length} records
        </div>
      </div>

      {/* Interactive Records Table */}
      <div className="overflow-hidden">
        <Table>
          <TableHeader>
            <tr className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-xs text-[#59645E] dark:text-[#95A59C]">
              <TableHead className="text-xs font-semibold">ERP Roll No</TableHead>
              <TableHead className="text-xs font-semibold">Student Name & Email</TableHead>
              <TableHead className="text-xs font-semibold">Department & Year</TableHead>
              <TableHead className="text-xs font-semibold text-center">CGPA (10-Pt)</TableHead>
              <TableHead className="text-xs font-semibold text-center">Attendance</TableHead>
              <TableHead className="text-xs font-semibold text-center">Ingestion Status</TableHead>
              <TableHead className="text-xs font-semibold">Diagnostics / Action</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {filteredItems.map((item, idx) => (
              <TableRow key={idx} className="text-xs transition-colors">
                <TableCell className="font-mono text-xs font-medium text-[#16201B] dark:text-[#E9EFEA]">
                  {item.raw.student_id || item.raw.external_student_id}
                </TableCell>
                <TableCell>
                  <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block">
                    {item.raw.first_name} {item.raw.last_name}
                  </span>
                  <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C] block">
                    {item.raw.institutional_email}
                  </span>
                </TableCell>
                <TableCell className="text-[#16201B] dark:text-[#E9EFEA]">
                  <span className="block">{item.mapped.department}</span>
                  <span className="text-[10px] font-mono text-[#59645E] dark:text-[#95A59C]">{item.mapped.cohort}</span>
                </TableCell>
                <TableCell className="text-center font-mono font-medium text-[#16201B] dark:text-[#E9EFEA]">
                  {item.mapped.currentGpa.toFixed(2)}
                </TableCell>
                <TableCell className="text-center font-mono font-medium text-[#16201B] dark:text-[#E9EFEA]">
                  {item.mapped.attendanceRate}%
                </TableCell>
                <TableCell className="text-center">
                  {item.status === "READY_TO_INSERT" ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      NEW RECORD
                    </span>
                  ) : item.status === "DUPLICATE_SKIPPED" ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                      <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                      EXISTING (PRESERVED)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50">
                      <AlertOctagon className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                      VALIDATION ERROR
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-[11px] text-[#59645E] dark:text-[#95A59C]">
                  {item.reasons.length > 0 ? (
                    <span className="text-amber-800 dark:text-amber-300">{item.reasons.join(", ")}</span>
                  ) : (
                    <span className="text-emerald-700 dark:text-emerald-300">Validated: Ready for ingestion</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
