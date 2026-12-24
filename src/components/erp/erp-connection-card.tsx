"use client";

import * as React from "react";
import { Server, Activity, ShieldCheck, CheckCircle2, AlertTriangle, Radio } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ERPConnectionCardProps {
  onTestConnection: () => Promise<void>;
  isTesting: boolean;
  testResult: {
    success: boolean;
    latencyMs: number;
    message: string;
    timestamp: string;
    endpoint?: string;
  } | null;
}

export function ERPConnectionCard({
  onTestConnection,
  isTesting,
  testResult,
}: ERPConnectionCardProps) {
  return (
    <Card className="card-olvara overflow-hidden">
      <CardHeader className="pb-4 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[#F3F5F1]/60 dark:bg-[#121E1A]/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-[16px] bg-[#15241F] dark:bg-[#255446] text-[#FBFCFA] shadow-sm flex-shrink-0">
              <Server className="h-5 w-5 text-[#FF9100]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-sm font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                  MIT-ADT Campus ERP Integration Gateway
                </CardTitle>
                <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-[12px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/50 font-semibold">
                  Configured Gateway • HTTPS
                </span>
              </div>
              <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
                Enterprise student information system integration gateway for MIT-ADT University Pune
              </CardDescription>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onTestConnection}
            disabled={isTesting}
            className="btn-pill-secondary text-xs h-9 gap-2 font-semibold"
          >
            <Activity className={`w-3.5 h-3.5 text-[#255446] dark:text-emerald-400 ${isTesting ? "animate-spin" : ""}`} />
            <span>{isTesting ? "Testing Gateway..." : "Test Gateway Handshake"}</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-3 p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[12px] space-y-1">
            <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] block font-medium">Connector Protocol</span>
            <div className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="font-semibold text-[#16201B] dark:text-[#E9EFEA]">REST API / HTTPS</span>
            </div>
          </div>
          <div className="p-3 bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[12px] space-y-1">
            <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] block font-medium">Gateway Endpoint</span>
            <span className="font-mono text-[#16201B] dark:text-[#E9EFEA] text-[11px] truncate block">
              https://erp-gateway.mitadt.internal/api/v1/sync
            </span>
          </div>
          <div className="p-3 bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[12px] space-y-1">
            <span className="text-[11px] text-[#59645E] dark:text-[#95A59C] block font-medium">Gateway Health</span>
            <div className="flex items-center gap-1.5">
              {testResult ? (
                testResult.success ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300 font-mono">Operational ({testResult.latencyMs}ms)</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    <span className="font-semibold text-rose-700 dark:text-rose-300">Handshake Failed</span>
                  </>
                )
              ) : (
                <span className="text-[#59645E] dark:text-[#95A59C] italic">Untested (Click Test Gateway Handshake)</span>
              )}
            </div>
          </div>
        </div>

        {testResult && (
          <div
            className={`p-3 rounded-[12px] border text-xs flex items-center justify-between ${
              testResult.success
                ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-200"
                : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/50 text-rose-900 dark:text-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {testResult.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
            <span className="text-[11px] font-mono text-[#59645E] dark:text-[#95A59C] hidden sm:inline">
              Verified: {new Date(testResult.timestamp).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
