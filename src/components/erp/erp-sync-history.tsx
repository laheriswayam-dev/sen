"use client";

import * as React from "react";
import { Clock, CheckCircle2, AlertOctagon, AlertTriangle, RefreshCw } from "lucide-react";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";

interface SyncHistoryItem {
  _id: string;
  jobId: string;
  providerName: string;
  triggeredByEmail: string;
  status: "SUCCESS" | "PARTIAL_SUCCESS" | "FAILED" | "DRY_RUN";
  syncMode: string;
  metrics: {
    discovered: number;
    inserted: number;
    updated: number;
    skipped: number;
    rejected: number;
    failed: number;
  };
  durationMs: number;
  createdAt: string;
}

interface ERPSyncHistoryProps {
  history: SyncHistoryItem[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function ERPSyncHistory({
  history,
  isLoading,
  onRefresh,
}: ERPSyncHistoryProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#255446] dark:text-emerald-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#16201B] dark:text-[#E9EFEA]">
            Synchronization Audit Trail ({history.length})
          </h3>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
          className="btn-pill-secondary text-xs h-8 gap-1.5 font-medium"
        >
          <RefreshCw className={`w-3 h-3 text-[#59645E] dark:text-[#95A59C] ${isLoading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      <div className="card-olvara overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] text-xs text-[#59645E] dark:text-[#95A59C]">
              <TableHead className="text-xs font-semibold">Timestamp & Job ID</TableHead>
              <TableHead className="text-xs font-semibold">Provider</TableHead>
              <TableHead className="text-xs font-semibold">Authorized Staff</TableHead>
              <TableHead className="text-xs font-semibold text-center">Status</TableHead>
              <TableHead className="text-xs font-semibold text-center">Discovered</TableHead>
              <TableHead className="text-xs font-semibold text-center">Inserted</TableHead>
              <TableHead className="text-xs font-semibold text-center">Skipped</TableHead>
              <TableHead className="text-xs font-semibold text-center">Rejected</TableHead>
              <TableHead className="text-xs font-semibold text-right">Latency</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.length > 0 ? (
              history.map((job) => (
                <TableRow key={job._id} className="text-xs transition-colors">
                  <TableCell className="font-mono">
                    <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block">
                      {new Date(job.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      {new Date(job.createdAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Kolkata",
                      })}{" "}
                      IST
                    </span>
                    <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">{job.jobId}</span>
                  </TableCell>
                  <TableCell className="text-[#16201B] dark:text-[#E9EFEA]">{job.providerName}</TableCell>
                  <TableCell className="font-mono text-[11px] text-[#59645E] dark:text-[#95A59C]">{job.triggeredByEmail}</TableCell>
                  <TableCell className="text-center">
                    {job.status === "SUCCESS" ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> SUCCESS
                      </span>
                    ) : job.status === "PARTIAL_SUCCESS" ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                        <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" /> PARTIAL
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50">
                        <AlertOctagon className="w-3 h-3 text-rose-600 dark:text-rose-400" /> FAILED
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-center text-[#16201B] dark:text-[#E9EFEA] font-medium">{job.metrics?.discovered ?? 0}</TableCell>
                  <TableCell className="font-mono text-center text-emerald-700 dark:text-emerald-300 font-medium">+{job.metrics?.inserted ?? 0}</TableCell>
                  <TableCell className="font-mono text-center text-amber-700 dark:text-amber-300 font-medium">{job.metrics?.skipped ?? 0}</TableCell>
                  <TableCell className="font-mono text-center text-rose-700 dark:text-rose-300 font-medium">{job.metrics?.rejected ?? 0}</TableCell>
                  <TableCell className="font-mono text-right text-[#59645E] dark:text-[#95A59C]">{job.durationMs}ms</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={9} className="h-20 text-center text-xs text-[#59645E] dark:text-[#95A59C]">
                  {isLoading ? "Loading synchronization history..." : "No synchronization jobs recorded yet."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
