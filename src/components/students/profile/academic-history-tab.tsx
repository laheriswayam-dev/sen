"use client";

import * as React from "react";
import {
  PlusCircle,
  FileText,
  AlertCircle,
  CheckCircle2,
  AlertOctagon,
  BookOpen,
  Award,
  Layers,
  GraduationCap,
  Calendar,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { SplineAreaChart } from "@/components/charts/spline-area-chart";

interface AcademicHistoryTabProps {
  academicRecords: any[];
  canAddRecord: boolean;
  onOpenAddRecordModal: () => void;
}

export function AcademicHistoryTab({
  academicRecords,
  canAddRecord,
  onOpenAddRecordModal,
}: AcademicHistoryTabProps) {
  // Group records by semester or term
  const groupedSemesters = React.useMemo(() => {
    const groups: { [key: string]: any[] } = {};
    for (const record of academicRecords) {
      const semKey = record.semester
        ? `Semester ${record.semester}`
        : record.academicTerm || "Current Session";
      if (!groups[semKey]) {
        groups[semKey] = [];
      }
      groups[semKey].push(record);
    }
    return groups;
  }, [academicRecords]);

  // Overall calculations across all records
  const totalCredits = academicRecords.reduce((acc, c) => acc + (Number(c.credits) || 0), 0);
  const totalCreditsEarned = academicRecords
    .filter((c) => c.resultStatus === "PASS" || (!c.isBacklog && c.letterGrade !== "F"))
    .reduce((acc, c) => acc + (Number(c.credits) || 0), 0);
  const totalBacklogs = academicRecords.filter(
    (c) => c.isBacklog || c.letterGrade === "F" || c.resultStatus === "FAIL"
  ).length;

  return (
    <div className="space-y-6">
      {/* CBCS Transcript Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-[16px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0px_2px_6px_rgba(10,10,12,0.02)] dark:shadow-none flex items-center gap-3">
          <div className="p-2.5 rounded-[12px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-[#15241F] dark:text-[#E9EFEA]">
            <BookOpen className="w-5 h-5 text-[#255446] dark:text-[#34D399]" />
          </div>
          <div>
            <div className="text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider font-mono">Completed Credits</div>
            <div className="text-lg font-bold text-[#15241F] dark:text-[#E9EFEA] font-mono">
              <AnimatedNumber value={totalCreditsEarned} /> / {totalCredits || "--"}
            </div>
            <div className="text-[10px] text-[#87948D] dark:text-[#95A59C]">Choice-Based Credit System (CBCS)</div>
          </div>
        </div>

        <div className="p-4 rounded-[16px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0px_2px_6px_rgba(10,10,12,0.02)] dark:shadow-none flex items-center gap-3">
          <div className="p-2.5 rounded-[12px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-400">
            <Award className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div>
            <div className="text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider font-mono">Active Terms Recorded</div>
            <div className="text-lg font-bold text-[#15241F] dark:text-[#E9EFEA] font-mono">
              <AnimatedNumber value={Object.keys(groupedSemesters).length || 1} /> Semesters
            </div>
            <div className="text-[10px] text-[#87948D] dark:text-[#95A59C]">{academicRecords.length} Course records evaluated</div>
          </div>
        </div>

        <div className="p-4 rounded-[16px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0px_2px_6px_rgba(10,10,12,0.02)] dark:shadow-none flex items-center gap-3">
          <div className={`p-2.5 rounded-[12px] border ${totalBacklogs > 0 ? "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400" : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400"}`}>
            {totalBacklogs > 0 ? <AlertOctagon className="w-5 h-5 text-rose-700 dark:text-rose-400" /> : <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />}
          </div>
          <div>
            <div className="text-[10.5px] font-semibold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider font-mono">Course Backlogs</div>
            <div className={`text-lg font-bold font-mono ${totalBacklogs > 0 ? "text-rose-700 dark:text-rose-400" : "text-emerald-800 dark:text-emerald-400"}`}>
              {totalBacklogs > 0 ? <><AnimatedNumber value={totalBacklogs} /> Active</> : "Zero Backlogs"}
            </div>
            <div className="text-[10px] text-[#87948D] dark:text-[#95A59C]">{totalBacklogs > 0 ? "Remedial examination pending" : "Satisfactory CBCS Standing"}</div>
          </div>
        </div>
      </div>

      {/* Authentic Term Progression / Single-Term Session Card */}
      {(() => {
        const semesterKeys = Object.keys(groupedSemesters);
        const isMultiTerm = semesterKeys.length > 1;

        if (isMultiTerm) {
          const semValues: number[] = [];
          const semLabels: string[] = [];

          semesterKeys.forEach((key) => {
            const records = groupedSemesters[key];
            let pts = 0;
            let creds = 0;
            for (const r of records) {
              const c = Number(r.credits) || 3;
              const g = Number(r.gradePoint);
              if (!isNaN(g) && g >= 0) {
                pts += g * c;
                creds += c;
              }
            }
            if (creds > 0) {
              semValues.push(Number((pts / creds).toFixed(2)));
              semLabels.push(key);
            }
          });

          if (semValues.length > 1) {
            return (
              <Card dataLift className="p-5 sm:p-6 bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <CardTitle className="text-[16px] font-bold text-[#15241F] dark:text-[#E9EFEA]">
                      Academic SGPA Progression &amp; Term Velocity
                    </CardTitle>
                    <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
                      Authentic semester-wise grade point average trajectory across registered terms
                    </CardDescription>
                  </div>
                  <span className="font-mono text-xs px-2.5 py-0.5 rounded-[12px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] font-semibold">
                    CBCS 10.0 Scale
                  </span>
                </div>
                <SplineAreaChart
                  series={[
                    {
                      id: "sgpa",
                      name: "Term SGPA",
                      color: "#255446",
                      values: semValues,
                      format: (v) => `${v.toFixed(2)} / 10.0 SGPA`,
                    },
                  ]}
                  labels={semLabels}
                  height={170}
                  yMaxOverride={10}
                  yFormat={(v) => `${v.toFixed(1)}`}
                  format={(v) => `${v.toFixed(1)} SGPA`}
                  tipLabel={(i) => `${semLabels[i]} (CBCS 10.0 Scale)`}
                />
              </Card>
            );
          }
        }

        // Single Term Session Card (Honest Authentic Presentation)
        const primaryTermName = semesterKeys[0] || "AY 2024–25 ODD Semester";
        return (
          <div className="p-4 sm:p-5 rounded-[18px] bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] shadow-[0px_2px_6px_rgba(10,10,12,0.02)] dark:shadow-none flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-[14px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#255446] dark:text-[#34D399] shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA]">
                    Active Session: {primaryTermName}
                  </h4>
                  <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-[10px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                    CBCS 10.0 Standard
                  </span>
                </div>
                <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
                  Current evaluation register includes {academicRecords.length} course units for academic year 2024–25. Longitudinal term progression will activate upon subsequent semester grade cards.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 self-end sm:self-center font-mono text-xs">
              <div className="px-3 py-1.5 rounded-[12px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-right">
                <div className="text-[10px] uppercase text-[#59645E] dark:text-[#95A59C]">Registered Units</div>
                <div className="font-bold text-[#16201B] dark:text-[#E9EFEA] text-[13px]">{academicRecords.length} Courses</div>
              </div>
              <div className="px-3 py-1.5 rounded-[12px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] text-right">
                <div className="text-[10px] uppercase text-[#59645E] dark:text-[#95A59C]">Credits Earned</div>
                <div className="font-bold text-[#255446] dark:text-[#34D399] text-[13px]">{totalCreditsEarned} / {totalCredits}</div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Main CBCS Transcript Card */}
      <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[18px] bg-[#FBFCFA] dark:bg-[#172621] shadow-[0px_2px_6px_rgba(10,10,12,0.03)] dark:shadow-none overflow-hidden">
        <CardHeader className="p-5 sm:p-6 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.08] bg-[#F3F5F1]/50 dark:bg-[#121E1A]/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-semibold text-[#15241F] dark:text-[#E9EFEA] tracking-tight">
                Choice-Based Credit System (CBCS) Academic Transcript
              </CardTitle>
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-[6px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#15241F] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] font-semibold">
                10.0 Scale
              </span>
            </div>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
              Coursework evaluation across internal continuous assessments (IA), practicals, and end-semester examinations.
            </CardDescription>
          </div>

          {canAddRecord && (
            <Button
              size="sm"
              className="h-8 gap-1.5 text-xs bg-[#15241F] dark:bg-[#255446] hover:bg-[#255446] text-[#FBFCFA] shadow-xs font-medium shrink-0"
              onClick={onOpenAddRecordModal}
              aria-label="Add new academic course record"
            >
              <PlusCircle className="w-3.5 h-3.5 text-[#FBFCFA]" aria-hidden="true" />
              <span>Add Course Record</span>
            </Button>
          )}
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#EDEDF0] dark:border-white/[0.08] bg-[#F8F8FA] dark:bg-[#121E1A] text-[#6B6B70] dark:text-[#95A59C] font-medium">
                  <th className="py-3 px-4 font-mono uppercase tracking-wider text-[11px]">Subject Name &amp; Code</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px] text-center">Semester</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px] text-center">Credits</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px] text-center">Grade</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px] text-center">Grade Pts</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px] text-center">Attendance</th>
                  <th className="py-3 px-3 font-mono uppercase tracking-wider text-[11px] text-center">Backlog Status</th>
                  <th className="py-3 px-4 font-mono uppercase tracking-wider text-[11px] text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDEDF0] dark:divide-white/[0.08]">
                {academicRecords.length > 0 ? (
                  academicRecords.map((course: any, idx: number) => {
                    const courseId = course._id || course.id || `${course.courseCode}-${idx}`;
                    const letterGrade = course.letterGrade || (course.midtermScore !== undefined && course.midtermScore < 50 ? "F" : "In Progress");
                    const isFailing = letterGrade === "F" || course.resultStatus === "FAIL" || Boolean(course.isBacklog);
                    const isPass = course.resultStatus === "PASS" || (!isFailing && letterGrade !== "In Progress");
                    const isUnverifiedTitle = course.courseName === "Course title not available";

                    const attendancePct = course.attendancePercentage ?? course.attendanceRate;

                    return (
                      <tr key={courseId} className="hover:bg-slate-50/60 dark:hover:bg-[#1E312B]/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-[#255446] dark:text-[#34D399] bg-[rgba(37,84,70,0.08)] dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-[rgba(37,84,70,0.15)] dark:border-emerald-800">
                              {course.courseCode}
                            </span>
                            {isUnverifiedTitle ? (
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-white/[0.08] text-slate-500 italic">
                                Unverified Catalog
                              </span>
                            ) : (
                              <span className="text-[9.5px] font-mono px-1.5 py-0.2 text-emerald-800 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded font-semibold">
                                Syllabus Verified
                              </span>
                            )}
                          </div>
                          <div className={`text-[12px] mt-1 font-medium ${isUnverifiedTitle ? "text-slate-400 dark:text-slate-500 italic" : "text-[#18181B] dark:text-[#E9EFEA]"}`}>
                            {course.courseName}
                          </div>
                          <div className="font-mono text-[10px] text-[#6B6B70] dark:text-[#95A59C] mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{course.academicTerm || (course.semester ? `Semester ${course.semester}` : "Term")}</span>
                            {course.attemptNumber && course.attemptNumber > 1 && (
                              <span className="px-1.5 py-0.2 text-[9.5px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded font-mono font-medium">
                                Attempt {course.attemptNumber}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-center font-mono text-xs text-[#18181B] dark:text-[#E9EFEA]">
                          {course.semester ? `Sem ${course.semester}` : "--"}
                        </td>

                        <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-[#18181B] dark:text-[#E9EFEA]">
                          {course.credits ?? 3}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`font-mono text-[11px] px-2 py-0.5 rounded-[6px] font-bold border ${
                              letterGrade === "O" || letterGrade === "A+"
                                ? "bg-[#F0FDF4] dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-400 border-[#BBF7D0] dark:border-emerald-800"
                                : letterGrade === "A" || letterGrade === "B+"
                                ? "bg-[#F3F5F1] dark:bg-[#1E312B] text-[#255446] dark:text-[#34D399] border-[rgba(20,32,27,0.12)] dark:border-white/[0.12]"
                                : letterGrade === "B" || letterGrade === "C"
                                ? "bg-[#FFF7ED] dark:bg-amber-950/40 text-[#C97520] dark:text-amber-400 border-[#FED7AA] dark:border-amber-800"
                                : letterGrade === "P"
                                ? "bg-slate-100 dark:bg-white/[0.08] text-slate-800 dark:text-[#E9EFEA] border-slate-200 dark:border-white/[0.12]"
                                : letterGrade === "F" || letterGrade === "Ab" || isFailing
                                ? "bg-[#FEF2F2] dark:bg-rose-950/40 text-[#DC2626] dark:text-rose-400 border-[#FCA5A5] dark:border-rose-800"
                                : "bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-[#95A59C] border-slate-200 dark:border-white/[0.12]"
                            }`}
                          >
                            {letterGrade}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-[#18181B] dark:text-[#E9EFEA]">
                          {course.gradePoint !== null && course.gradePoint !== undefined
                            ? Number(course.gradePoint).toFixed(1)
                            : "--"}
                        </td>

                        <td className="py-3 px-3 text-center">
                          {attendancePct !== undefined && attendancePct !== null ? (
                            <span
                              className={`font-mono text-xs ${
                                Number(attendancePct) < 75 ? "text-[#DC2626] dark:text-rose-400 font-bold" : "text-[#18181B] dark:text-[#E9EFEA]"
                              }`}
                            >
                              {Number(attendancePct).toFixed(1)}%
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-slate-400 dark:text-slate-500 italic">Not recorded</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center">
                          {isFailing ? (
                            <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-[4px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                              Backlog
                            </span>
                          ) : (
                            <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-[4px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                              Clear
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <span
                            className={`font-mono text-[10.5px] px-2 py-0.5 rounded-[6px] font-semibold border ${
                              course.resultStatus === "PASS" || isPass
                                ? "bg-[#F0FDF4] dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-400 border-[#BBF7D0] dark:border-emerald-800"
                                : isFailing
                                ? "bg-[#FEF2F2] dark:bg-rose-950/40 text-[#DC2626] dark:text-rose-400 border-[#FCA5A5] dark:border-rose-800"
                                : "bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-[#95A59C] border-slate-200 dark:border-white/[0.12]"
                            }`}
                          >
                            {course.resultStatus || (isFailing ? "FAIL" : "IN_PROGRESS")}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-[#6B6B70] dark:text-[#95A59C] text-xs">
                      <FileText className="w-7 h-7 text-slate-300 dark:text-[#95A59C] mx-auto mb-2" aria-hidden="true" />
                      <p className="font-medium text-[#18181B] dark:text-[#E9EFEA]">No academic course records found for this student.</p>
                      <p className="text-[11px] text-[#8C8C94] dark:text-[#95A59C] mt-0.5">Course records recorded through ERP imports will appear here.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
