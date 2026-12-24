"use client";

import * as React from "react";
import Link from "next/link";
import {
  Server,
  Layers,
  RefreshCw,
  Play,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Users,
  Database,
  SlidersHorizontal,
  Info,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Unauthorized } from "@/components/ui/unauthorized";
import { useAuth } from "@/contexts/auth-context";
import { ERPConnectionCard } from "@/components/erp/erp-connection-card";
import { ERPPreviewTable } from "@/components/erp/erp-preview-table";
import { ERPSyncHistory } from "@/components/erp/erp-sync-history";
import type { ERPPreviewResult, ERPSyncResult } from "@/lib/erp/types";

export default function ERPIntegrationPage() {
  const { user, hasPermission } = useAuth();

  const [testResult, setTestResult] = React.useState<any>(null);
  const [isTesting, setIsTesting] = React.useState(false);

  const [preview, setPreview] = React.useState<ERPPreviewResult | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = React.useState(false);
  const [previewError, setPreviewError] = React.useState<string | null>(null);

  const [syncResult, setSyncResult] = React.useState<ERPSyncResult | null>(null);
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [syncError, setSyncError] = React.useState<string | null>(null);

  const [history, setHistory] = React.useState<any[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = React.useState(false);

  const isAuthorized = hasPermission("institution:configure") || user?.role === "INSTITUTION_ADMIN" || user?.role === "SUPER_ADMIN";

  const loadHistory = React.useCallback(async () => {
    setIsHistoryLoading(true);
    try {
      const res = await fetch("/api/erp/history");
      if (res.ok) {
        const data = await res.json();
        setHistory(data.history || []);
      }
    } catch {
      // Non-blocking history load
    } finally {
      setIsHistoryLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (isAuthorized) {
      loadHistory();
    }
  }, [isAuthorized, loadHistory]);

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/erp/test-connection", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestResult(data.result);
      } else {
        setTestResult({
          success: false,
          latencyMs: 0,
          message: data.error || "Connection handshake failed.",
          timestamp: new Date().toISOString(),
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        latencyMs: 0,
        message: err?.message || "Network error during test.",
        timestamp: new Date().toISOString(),
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleFetchPreview = async () => {
    setIsPreviewLoading(true);
    setPreviewError(null);
    setSyncResult(null);
    try {
      const res = await fetch("/api/erp/preview", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.success) {
        setPreview(data.preview);
      } else {
        setPreviewError(data.error || "Failed to fetch ERP preview records.");
      }
    } catch (err: any) {
      setPreviewError(err?.message || "Network error during preview fetch.");
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleExecuteSync = async () => {
    if (!preview) return;
    const confirmSync = window.confirm(
      `Confirm synchronization of ${preview.insertableCount} validated student records?\n\nExisting student records (${preview.skippedCount}) will be preserved without overwrite.`
    );
    if (!confirmSync) return;

    setIsSyncing(true);
    setSyncError(null);
    try {
      const res = await fetch("/api/erp/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncMode: "INSERT_ONLY" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSyncResult(data.result);
        loadHistory();
        handleFetchPreview();
      } else {
        setSyncError(data.error || "Synchronization failed to complete.");
      }
    } catch (err: any) {
      setSyncError(err?.message || "Network error during synchronization.");
    } finally {
      setIsSyncing(false);
    }
  };

  if (!isAuthorized) {
    return (
      <Unauthorized
        title="ERP Integration Restricted"
        description="Only Institution Administrators with the 'institution:configure' permission can manage enterprise ERP connectors and data synchronization."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="College ERP Integration Gateway"
        description="Enterprise student information system integration gateway for MIT-ADT University. Provides safe batch ingestion, dry-run previews, duplicate conflict avoidance, and deterministic risk scoring."
        actions={
          <div className="flex items-center gap-2">
            <Link href="/students">
              <Button variant="outline" size="sm" className="btn-pill-secondary h-9 gap-1.5 text-xs font-semibold">
                <Users className="w-3.5 h-3.5 text-[#255446]" />
                <span>Student Directory</span>
              </Button>
            </Link>
          </div>
        }
      />

      {/* Campus ERP Gateway Information Banner */}
      <div className="p-4 sm:p-5 rounded-[22px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-olvara flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3.5 text-xs">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-[14px] bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA]">
            <Info className="w-4 h-4 shrink-0" />
          </div>
          <div className="space-y-1">
            <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA] block">
              Campus ERP Gateway — Student Information System Ingestion
            </span>
            <p className="text-[#59645E] dark:text-[#95A59C] leading-relaxed">
              EDU-INSIGHT connects with the campus student information system for roster updates, course evaluations, and academic standing. Previews perform read-only dry runs with strict schema validation before committing.
            </p>
          </div>
        </div>
        <span className={`font-mono text-[10.5px] px-3 py-1 rounded-[14px] border font-semibold self-start sm:self-auto shrink-0 ${testResult?.success ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800" : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"}`}>
          {testResult?.success ? "GATEWAY VERIFIED" : "GATEWAY CONFIGURED"}
        </span>
      </div>

      {/* Connection Protocol Card */}
      <ERPConnectionCard
        onTestConnection={handleTestConnection}
        isTesting={isTesting}
        testResult={testResult}
      />

      {/* Sync Workflow Orchestration Card */}
      <Card className="card-olvara overflow-hidden">
        <CardHeader className="p-5 sm:p-6 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA] tracking-tight">
                Academic Data Ingestion &amp; Dry-Run Preview
              </CardTitle>
              <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
                Execute read-only dry-run previews and inspect schema validation before committing roster updates
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleFetchPreview}
                disabled={isPreviewLoading || isSyncing}
                className="btn-pill-secondary h-9 gap-1.5 text-xs font-semibold"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#255446] dark:text-emerald-400 ${isPreviewLoading ? "animate-spin" : ""}`} />
                <span>{isPreviewLoading ? "Discovering Records..." : "Fetch & Preview ERP Roster"}</span>
              </Button>

              {preview && preview.insertableCount > 0 && (
                <Button
                  size="sm"
                  onClick={handleExecuteSync}
                  disabled={isSyncing || isPreviewLoading}
                  className="btn-pill-primary h-9 gap-1.5 text-xs font-semibold shadow-xs"
                >
                  <Play className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                  <span>{isSyncing ? "Committing..." : `Commit Ingestion (${preview.insertableCount} Records)`}</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 sm:p-6 space-y-4">
          {/* Sync Success Summary Banner */}
          {syncResult && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-[20px] text-xs text-emerald-900 dark:text-emerald-200 space-y-2 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-sm text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Synchronization Completed!</span>
                </div>
                <span className="text-xs font-mono text-emerald-700 dark:text-emerald-300">Job ID: {syncResult.jobId}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                <div className="p-3 bg-[#FBFCFA] dark:bg-[#1E312B] rounded-[16px] border border-emerald-200 dark:border-emerald-800/50">
                  <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">Inserted Records</span>
                  <span className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-300">+<AnimatedNumber value={syncResult.counts.inserted} /></span>
                </div>
                <div className="p-3 bg-[#FBFCFA] dark:bg-[#1E312B] rounded-[16px] border border-emerald-200 dark:border-emerald-800/50">
                  <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">Duplicates Skipped</span>
                  <span className="text-base font-bold font-mono text-amber-700 dark:text-amber-300"><AnimatedNumber value={syncResult.counts.skipped} /></span>
                </div>
                <div className="p-3 bg-[#FBFCFA] dark:bg-[#1E312B] rounded-[16px] border border-emerald-200 dark:border-emerald-800/50">
                  <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">Rejected (Errors)</span>
                  <span className="text-base font-bold font-mono text-rose-700 dark:text-rose-300"><AnimatedNumber value={syncResult.counts.rejected} /></span>
                </div>
                <div className="p-3 bg-[#FBFCFA] dark:bg-[#1E312B] rounded-[16px] border border-emerald-200 dark:border-emerald-800/50">
                  <span className="text-[10px] text-[#59645E] dark:text-[#95A59C] block">Processing Latency</span>
                  <span className="text-base font-mono font-bold text-[#16201B] dark:text-[#E9EFEA]"><AnimatedNumber value={`${syncResult.durationMs}ms`} /></span>
                </div>
              </div>
            </div>
          )}

          {/* Sync Error Banner */}
          {syncError && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-[20px] text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
              <span>{syncError}</span>
            </div>
          )}

          {/* Preview Error Banner */}
          {previewError && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-[20px] text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
              <span>{previewError}</span>
            </div>
          )}

          {/* Preview Table or Empty Callout */}
          {preview ? (
            <ERPPreviewTable preview={preview} />
          ) : (
            <div className="py-12 text-center text-xs text-[#59645E] dark:text-[#95A59C] space-y-2 border-2 border-dashed border-[rgba(20,32,27,0.12)] dark:border-white/[0.12] rounded-[22px] bg-[#EDF0EC]/40 dark:bg-[#121E1A]/60">
              <Layers className="w-8 h-8 text-[#59645E]/50 dark:text-[#95A59C]/50 mx-auto" />
              <p className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">No ERP Ingestion Preview Active</p>
              <p className="text-xs text-[#59645E] dark:text-[#95A59C] max-w-sm mx-auto">
                Click <strong className="text-[#16201B] dark:text-[#E9EFEA]">Fetch &amp; Preview ERP Roster</strong> above to discover student records and validate schemas without committing any changes.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Audit History Log */}
      <ERPSyncHistory
        history={history}
        isLoading={isHistoryLoading}
        onRefresh={loadHistory}
      />
    </div>
  );
}
