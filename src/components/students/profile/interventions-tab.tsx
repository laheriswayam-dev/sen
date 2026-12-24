"use client";

import * as React from "react";
import {
  PlusCircle,
  HeartHandshake,
  Calendar,
  User,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/ui/animated-number";

interface InterventionsTabProps {
  interventions: any[];
  onOpenInterventionModal: () => void;
  onSelectIntervention: (id: string) => void;
}

export function InterventionsTab({
  interventions,
  onOpenInterventionModal,
  onSelectIntervention,
}: InterventionsTabProps) {
  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white/90 dark:bg-[#172621]/90 backdrop-blur-xs p-4 sm:p-5 rounded-[18px] border border-[#E4E4E8] dark:border-white/[0.08] shadow-[0px_2px_6px_rgba(10,10,12,0.02)] dark:shadow-none">
        <div>
          <div className="flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-[#255446] dark:text-[#34D399]" />
            <h3 className="text-base font-semibold text-[#15241F] dark:text-[#E9EFEA] tracking-tight">
              Mentoring &amp; Intervention Records (<AnimatedNumber value={interventions.length} />)
            </h3>
          </div>
          <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
            Documented support sessions, follow-up timelines, and academic counseling for this student.
          </p>
        </div>

        <Button
          size="sm"
          className="h-8 gap-1.5 text-xs bg-[#15241F] hover:bg-[#255446] text-[#FBFCFA] shadow-xs font-medium shrink-0"
          onClick={onOpenInterventionModal}
          aria-label="Log new mentoring intervention"
        >
          <PlusCircle className="w-3.5 h-3.5 text-[#FBFCFA]" aria-hidden="true" />
          <span>Log Intervention</span>
        </Button>
      </div>

      {/* Intervention Cards List */}
      {interventions.length > 0 ? (
        <div className="space-y-3">
          {interventions.map((item: any) => {
            const itemId = (item._id || item.id || "").toString();
            const staffName = item.assignedStaffName || item.mentorName || "Faculty Advisor";
            const priority = item.priority || "MEDIUM";
            const status = item.status || "OPEN";
            const followUps = item.followUps || [];

            return (
              <Card
                key={itemId}
                className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[16px] bg-[#FBFCFA] dark:bg-[#172621] shadow-[0px_2px_6px_rgba(10,10,12,0.02)] dark:shadow-none hover:border-[rgba(20,32,27,0.18)] dark:hover:border-white/[0.18] transition-all overflow-hidden"
              >
                <CardHeader className="p-4 sm:p-5 pb-3 border-b border-[#EDEDF0] dark:border-white/[0.08] bg-slate-50/40 dark:bg-white/[0.02] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-xs text-[#18181B] dark:text-[#E9EFEA]">
                        {(item.interventionType || "ACADEMIC_TUTORING").replace(/_/g, " ")}
                      </span>

                      {/* Priority Chip */}
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-[4px] font-bold border ${
                          priority === "CRITICAL"
                            ? "bg-[#FEF2F2] dark:bg-rose-950/40 text-[#DC2626] dark:text-rose-400 border-[#FCA5A5] dark:border-rose-800"
                            : priority === "HIGH"
                            ? "bg-[#FFF7ED] dark:bg-amber-950/40 text-[#C97520] dark:text-amber-400 border-[#FED7AA] dark:border-amber-800"
                            : "bg-[#F8F8FA] dark:bg-white/[0.08] text-[#6B6B70] dark:text-[#95A59C] border-[#E4E4E8] dark:border-white/[0.12]"
                        }`}
                      >
                        {priority}
                      </span>

                      {/* Status Chip */}
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded-[4px] font-semibold border ${
                          status === "RESOLVED" || status === "COMPLETED"
                            ? "bg-[#F0FDF4] dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-400 border-[#BBF7D0] dark:border-emerald-800"
                            : status === "FOLLOW_UP_REQUIRED"
                            ? "bg-[#FFF7ED] dark:bg-amber-950/40 text-[#C97520] dark:text-amber-400 border-[#FED7AA] dark:border-amber-800"
                            : "bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-[#E9EFEA] border-slate-200 dark:border-white/[0.12]"
                        }`}
                      >
                        {status.replace(/_/g, " ")}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#6B6B70] dark:text-[#95A59C]">
                      <span className="inline-flex items-center gap-1 font-medium text-[#18181B] dark:text-[#E9EFEA]">
                        <User className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C]" aria-hidden="true" />
                        {staffName}
                      </span>
                      {item.dueDate && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-[#6B6B70] dark:text-[#95A59C]" aria-hidden="true" />
                            Target: {new Date(item.dueDate).toLocaleDateString()}
                          </span>
                        </>
                      )}
                      {followUps.length > 0 && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#15241F] dark:text-[#E9EFEA] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] px-1.5 py-0.2 rounded font-semibold">
                            <Clock className="w-3 h-3 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
                            {followUps.length} Follow-up{followUps.length === 1 ? "" : "s"}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs border-[rgba(20,32,27,0.08)] dark:border-white/[0.12] bg-[#FBFCFA] dark:bg-[#121E1A] text-[#15241F] dark:text-[#E9EFEA] hover:bg-[#F3F5F1] dark:hover:bg-[#1E312B] font-medium shrink-0"
                    onClick={() => onSelectIntervention(itemId)}
                    aria-label={`View details and follow-ups for ${item.interventionType}`}
                  >
                    <span>View &amp; Follow Up</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#255446] dark:text-[#34D399]" aria-hidden="true" />
                  </Button>
                </CardHeader>

                <CardContent className="p-4 sm:p-5 pt-3">
                  {item.notes ? (
                    <p className="text-xs text-[#59645E] dark:text-[#95A59C] leading-relaxed line-clamp-2">
                      {item.notes}
                    </p>
                  ) : (
                    <p className="text-xs text-[#87948D] dark:text-[#95A59C] italic">No detailed notes logged for this session.</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[18px] bg-[#FBFCFA] dark:bg-[#172621] p-10 text-center">
          <HeartHandshake className="w-8 h-8 text-[#87948D] dark:text-[#95A59C] mx-auto mb-2" />
          <h4 className="text-xs font-semibold text-[#15241F] dark:text-[#E9EFEA]">No Interventions Logged Yet</h4>
          <p className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-0.5 max-w-sm mx-auto">
            Log mentoring sessions, remedial tutoring actions, and attendance follow-ups to support this student&apos;s academic progression.
          </p>
          <Button
            size="sm"
            className="mt-4 h-8 gap-1.5 text-xs bg-[#15241F] dark:bg-[#255446] hover:bg-[#255446] text-[#FBFCFA] shadow-xs font-medium"
            onClick={onOpenInterventionModal}
          >
            <PlusCircle className="w-3.5 h-3.5 text-[#FBFCFA]" />
            <span>Log First Intervention</span>
          </Button>
        </Card>
      )}
    </div>
  );
}
