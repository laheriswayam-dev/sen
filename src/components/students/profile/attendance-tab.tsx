// src/components/students/profile/attendance-tab.tsx
"use client";

import * as React from "react";
import { CheckCircle2, XCircle, Calendar, BookOpen, Clock, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import type { IStudentAttendanceSummary } from "@/types/domain";

interface AttendanceTabProps {
  student: any;
}

export function AttendanceTab({ student }: AttendanceTabProps) {
  const [summary, setSummary] = React.useState<IStudentAttendanceSummary | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const studentId = student.studentId || student.id;

  React.useEffect(() => {
    let isMounted = true;
    async function fetchSummary() {
      if (!studentId) return;
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/attendance/summary?studentId=${encodeURIComponent(studentId)}`);
        if (!res.ok) {
          throw new Error(`Failed to load attendance: ${res.statusText}`);
        }
        const data = await res.json();
        if (isMounted) {
          setSummary(data.summary);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || "Failed to load attendance summary");
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    fetchSummary();
    return () => {
      isMounted = false;
    };
  }, [studentId]);

  if (isLoading) {
    return (
      <div className="py-16 text-center">
        <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#255446] dark:text-[#34D399] mb-2" />
        <p className="text-xs text-[#59645E] dark:text-[#95A59C]">Loading student attendance summary...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-[14px] bg-red-50 dark:bg-rose-950/30 border border-red-200 dark:border-rose-800 text-xs text-red-700 dark:text-rose-400">
        <p className="font-semibold">Unable to load attendance details</p>
        <p className="mt-1">{error}</p>
      </div>
    );
  }

  // Case 1: Unrecorded Attendance (e.g. CS & IT cohorts where historical grade cards provide marks)
  if (!summary || !summary.hasRecordedAttendance || summary.totalConducted === 0) {
    return (
      <Card className="rounded-[16px] border border-[#E4E4E8] dark:border-white/[0.08] bg-white dark:bg-[#121E1A] shadow-xs">
        <CardContent className="p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center mx-auto text-slate-500 dark:text-slate-400">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#E9EFEA]">
              Attendance Status: Not Recorded
            </h3>
            <p className="text-xs text-[#6B6B70] dark:text-[#95A59C] max-w-md mx-auto mt-1">
              Live session-level attendance tracking is active for current operational cohorts (BBA). 
              For {student.department || "this program"}, student evaluation and progression operate through statutory CBCS credit and examination grade card manifests.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] text-[11px] font-mono text-slate-600 dark:text-slate-300">
            <span>Attendance Tracking: Academic Session Monitoring</span>
            <span>•</span>
            <span>Class: {student.classId || "N/A"}</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Case 2: Recorded Attendance (BBA cohort or classes with active sessions)
  const missedSessions = summary.totalConducted - summary.totalAttended;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#6B6B70] dark:text-[#95A59C]">
            Overall Attendance Rate
          </span>
          <span className="font-mono text-2xl font-bold block mt-1 text-[#255446] dark:text-[#34D399]">
            <AnimatedNumber value={summary.attendancePercentageDisplay} />
          </span>
          <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] mt-0.5 block">
            {summary.totalAttended} of {summary.totalConducted} sessions
          </span>
        </div>

        <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#6B6B70] dark:text-[#95A59C]">
            Lectures Conducted
          </span>
          <span className="font-mono text-2xl font-bold block mt-1 text-[#18181B] dark:text-[#E9EFEA]">
            <AnimatedNumber value={summary.totalConducted} />
          </span>
          <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] mt-0.5 block">
            Across {summary.subjectBreakdown.length} enrolled subjects
          </span>
        </div>

        <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#6B6B70] dark:text-[#95A59C]">
            Lectures Attended
          </span>
          <span className="font-mono text-2xl font-bold block mt-1 text-[#18181B] dark:text-[#E9EFEA]">
            <AnimatedNumber value={summary.totalAttended} />
          </span>
          <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] mt-0.5 block">
            Present marks recorded
          </span>
        </div>

        <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#6B6B70] dark:text-[#95A59C]">
            Absences Recorded
          </span>
          <span className="font-mono text-2xl font-bold block mt-1 text-[#B23A2A] dark:text-rose-400">
            <AnimatedNumber value={missedSessions} />
          </span>
          <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] mt-0.5 block">
            {missedSessions === 0 ? "Zero absences recorded" : `${missedSessions} session${missedSessions === 1 ? "" : "s"} missed`}
          </span>
        </div>
      </div>

      {/* Subject-Wise Breakdown Table */}
      <Card className="rounded-[16px] border border-[#E4E4E8] dark:border-white/[0.08] bg-white dark:bg-[#121E1A] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E4E4E8] dark:border-white/[0.08] flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-[#18181B] dark:text-[#E9EFEA] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#255446] dark:text-[#34D399]" />
            <span>Subject-Wise Attendance Breakdown</span>
          </h3>
          <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] font-mono">
            {summary.subjectBreakdown.length} Subjects
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F9FA] dark:bg-white/[0.03] text-[#6B6B70] dark:text-[#95A59C] font-mono uppercase text-[10px] border-b border-[#E4E4E8] dark:border-white/[0.08]">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Course Code</th>
                <th className="py-2.5 px-4 font-semibold">Course Title</th>
                <th className="py-2.5 px-4 font-semibold text-center">Conducted</th>
                <th className="py-2.5 px-4 font-semibold text-center">Attended</th>
                <th className="py-2.5 px-4 font-semibold text-center">Attendance %</th>
                <th className="py-2.5 px-4 font-semibold">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E4E8] dark:divide-white/[0.06]">
              {summary.subjectBreakdown.map((sub) => {
                const subPct = sub.percentage;
                const isSubShort = subPct < 75;
                return (
                  <tr key={sub.courseCode} className="hover:bg-[#F9FAF8] dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-mono font-semibold text-[#18181B] dark:text-[#E9EFEA]">
                      {sub.courseCode}
                    </td>
                    <td className="py-3 px-4 text-[#18181B] dark:text-[#E9EFEA] font-medium">
                      {sub.courseName}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-[#6B6B70] dark:text-[#95A59C]">
                      {sub.conducted}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-[#18181B] dark:text-[#E9EFEA] font-semibold">
                      {sub.attended}
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 dark:bg-white/[0.06] text-[#18181B] dark:text-[#E9EFEA]">
                        {subPct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-3 px-4 min-w-[120px]">
                      <div className="w-full bg-slate-100 dark:bg-white/[0.08] rounded-full h-2 overflow-hidden">
                        <div
                          className="h-2 rounded-full bg-[#255446] dark:bg-[#34D399]"
                          style={{ width: `${Math.min(100, Math.max(0, subPct))}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Recent Sessions Table */}
      {summary.recentRecords && summary.recentRecords.length > 0 && (
        <Card className="rounded-[16px] border border-[#E4E4E8] dark:border-white/[0.08] bg-white dark:bg-[#121E1A] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[#E4E4E8] dark:border-white/[0.08] flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-[#18181B] dark:text-[#E9EFEA] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#255446] dark:text-[#34D399]" />
              <span>Recent Session Attendance Log</span>
            </h3>
            <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] font-mono">
              Last {summary.recentRecords.length} Sessions
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F9FA] dark:bg-white/[0.03] text-[#6B6B70] dark:text-[#95A59C] font-mono uppercase text-[10px] border-b border-[#E4E4E8] dark:border-white/[0.08]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Date</th>
                  <th className="py-2.5 px-4 font-semibold">Lecture Slot</th>
                  <th className="py-2.5 px-4 font-semibold">Course</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E8] dark:divide-white/[0.06]">
                {summary.recentRecords.map((r, idx) => (
                  <tr key={r.sessionId + idx} className="hover:bg-[#F9FAF8] dark:hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-mono text-[#18181B] dark:text-[#E9EFEA]">
                      {r.sessionDate}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#6B6B70] dark:text-[#95A59C]">
                      Slot {r.lectureNumber}
                    </td>
                    <td className="py-3 px-4 text-[#18181B] dark:text-[#E9EFEA] font-medium">
                      <span className="font-mono font-semibold">{r.courseCode}</span>
                      <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] ml-1.5 hidden sm:inline">
                        — {r.courseName}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {r.status === "PRESENT" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>PRESENT</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                          <XCircle className="w-3 h-3" />
                          <span>ABSENT</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-[#6B6B70] dark:text-[#95A59C] italic">
                      {r.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

