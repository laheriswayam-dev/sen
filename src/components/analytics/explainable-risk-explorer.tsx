"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Sliders, ArrowRight, ShieldCheck, CheckCircle2, Search, X } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { RiskBadge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { matchesStudentSearch } from "@/lib/search/search-normalizer";
import { formatSafeCgpa, formatSafeAttendance, isMissingValue } from "@/lib/utils/safe-display";

interface StudentRecord {
  _id?: string;
  studentId: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  department?: string;
  currentCgpa?: number;
  currentGpa?: number;
  attendanceRate?: number;
  currentRiskLevel?: string;
  riskLevel?: string;
  riskClassification?: string;
  riskScore?: number;
  isInsufficientData?: boolean;
  activeBacklogsCount?: number;
}

interface ExplainableRiskExplorerProps {
  students: StudentRecord[];
  criticalCount: number;
  moderateCount: number;
  lowCount: number;
  isLoading?: boolean;
}

export function ExplainableRiskExplorer({
  students,
  criticalCount,
  moderateCount,
  lowCount,
  isLoading,
}: ExplainableRiskExplorerProps) {
  const [searchQuery, setSearchQuery] = React.useState("");

  const atRiskStudents = React.useMemo(() => {
    const flagged = students.filter((s) => {
      const lvl = s.currentRiskLevel || s.riskLevel;
      return lvl === "CRITICAL" || lvl === "MODERATE";
    });
    if (!searchQuery.trim()) return flagged;
    return flagged.filter((s) => matchesStudentSearch(s as any, searchQuery));
  }, [students, searchQuery]);

  return (
    <div className="space-y-6">
      {/* 1. Risk Standing Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] border-l-4 border-l-rose-600 dark:border-l-rose-500 shadow-xs">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-xs font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider flex items-center justify-between">
              <span>Critical Priority Roster</span>
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 dark:bg-rose-500" aria-hidden="true" />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <div className="text-3xl font-bold font-mono text-rose-600 dark:text-rose-400">
              <AnimatedNumber value={criticalCount} />
            </div>
            <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
              Score &ge; 60 pts: Critical attendance (&lt;70%), CGPA &lt; 5.0, or course backlogs
            </p>
          </CardContent>
        </Card>

        <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] border-l-4 border-l-amber-500 dark:border-l-amber-400 shadow-xs">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-xs font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider flex items-center justify-between">
              <span>Moderate Priority Roster</span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-amber-400" aria-hidden="true" />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <div className="text-3xl font-bold font-mono text-amber-700 dark:text-amber-400">
              <AnimatedNumber value={moderateCount} />
            </div>
            <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
              Score 30–59 pts: Early drift in attendance (70–75%), submission lags, or LMS drop
            </p>
          </CardContent>
        </Card>

        <Card className="border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] border-l-4 border-l-emerald-600 dark:border-l-emerald-400 shadow-xs">
          <CardHeader className="pb-2 pt-4 px-5">
            <CardTitle className="text-xs font-bold text-[#59645E] dark:text-[#95A59C] uppercase tracking-wider flex items-center justify-between">
              <span>Low Risk Cohort</span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-4">
            <div className="text-3xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
              <AnimatedNumber value={lowCount} />
            </div>
            <p className="text-xs text-[#59645E] dark:text-[#95A59C] mt-1">
              Score &lt; 30 pts: Consistently compliant attendance and sound academic progression
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 2. Deterministic 4-Pillar Scoring Weights */}
      <Card className="card-olvara">
        <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-3 pt-4 px-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#255446] dark:text-emerald-400" aria-hidden="true" />
                Deterministic Risk Engine Benchmarks (rule-v2.0)
              </CardTitle>
              <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
                Rule-based, transparent point accumulation evaluated across institutional student records (Max 100 pts)
              </CardDescription>
            </div>
            <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-[12px] bg-[rgba(20,32,27,0.06)] dark:bg-white/[0.08] text-[#16201B] dark:text-[#E9EFEA] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.1]">
              Deterministic &bull; Zero ML Black-Box
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] block">Attendance Pillar</span>
              <span className="text-base font-bold font-mono text-[#255446] dark:text-emerald-400 block mt-0.5">
                Max <AnimatedNumber value={35} /> Pts
              </span>
              <div className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-2 space-y-1">
                <div>&bull; &lt; 70%: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+35 pts</strong> (Critical)</div>
                <div>&bull; 70–75%: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+20 pts</strong> (Warning)</div>
                <div>&bull; 75–80%: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+10 pts</strong> (Watch)</div>
              </div>
            </div>

            <div className="p-3.5 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] block">CGPA & Performance</span>
              <span className="text-base font-bold font-mono text-[#255446] dark:text-emerald-400 block mt-0.5">
                Max <AnimatedNumber value={30} /> Pts
              </span>
              <div className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-2 space-y-1">
                <div>&bull; CGPA &lt; 5.0: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+30 pts</strong> (Critical)</div>
                <div>&bull; CGPA 5.0–6.25: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+18 pts</strong> (Warning)</div>
                <div>&bull; CGPA 6.25–7.0: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+8 pts</strong> (Watch)</div>
              </div>
            </div>

            <div className="p-3.5 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] block">Coursework Compliance</span>
              <span className="text-base font-bold font-mono text-[#255446] dark:text-emerald-400 block mt-0.5">
                Max <AnimatedNumber value={15} /> Pts
              </span>
              <div className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-2 space-y-1">
                <div>&bull; Submissions &lt; 60%: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+15 pts</strong></div>
                <div>&bull; Submissions 60–75%: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+8 pts</strong></div>
                <div>&bull; High assignment lag: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+5 pts</strong></div>
              </div>
            </div>

            <div className="p-3.5 rounded-[14px] bg-[#F3F5F1] dark:bg-[#121E1A] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08]">
              <span className="text-xs font-semibold text-[#16201B] dark:text-[#E9EFEA] block">LMS & Active Backlogs</span>
              <span className="text-base font-bold font-mono text-[#255446] dark:text-emerald-400 block mt-0.5">
                Max <AnimatedNumber value={20} /> Pts
              </span>
              <div className="text-[11px] text-[#59645E] dark:text-[#95A59C] mt-2 space-y-1">
                <div>&bull; LMS &lt; 2 hrs/wk: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+10 pts</strong></div>
                <div>&bull; Active course backlog: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+10 pts / course</strong></div>
                <div>&bull; Zero portal logins: <strong className="text-[#16201B] dark:text-[#E9EFEA]">+5 pts</strong></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Priority Early Warning Queue */}
      <Card className="card-olvara overflow-hidden">
        <CardHeader className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] pb-3 pt-4 px-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-bold text-[#16201B] dark:text-[#E9EFEA]">
                Priority Early Warning Queue
              </CardTitle>
              <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C]">
                Students flagged with Critical or Moderate priority by rule-v2.0
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search flagged student, PRN, dept..."
                  aria-label="Search Priority Early Warning Queue"
                  className="w-full h-8 pl-8 pr-7 text-xs rounded-[12px] border border-[rgba(20,32,27,0.1)] dark:border-white/[0.1] bg-[#F3F5F1] dark:bg-[#121E1A] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/70 dark:placeholder:text-[#95A59C]/60 focus:outline-none focus:border-[#255446]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear queue search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-xs font-medium text-[#59645E] dark:text-[#95A59C] whitespace-nowrap">
                Showing <strong className="text-[#16201B] dark:text-[#E9EFEA]">{atRiskStudents.length}</strong> Flagged Students
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
                <TableHead className="font-semibold text-[#59645E] dark:text-[#95A59C] text-xs py-3">Student</TableHead>
                <TableHead className="font-semibold text-[#59645E] dark:text-[#95A59C] text-xs py-3">Department</TableHead>
                <TableHead className="font-semibold text-[#59645E] dark:text-[#95A59C] text-xs py-3 text-right">CGPA (10.0)</TableHead>
                <TableHead className="font-semibold text-[#59645E] dark:text-[#95A59C] text-xs py-3 text-right">Attendance</TableHead>
                <TableHead className="font-semibold text-[#59645E] dark:text-[#95A59C] text-xs py-3 text-center">Risk Standing</TableHead>
                <TableHead className="font-semibold text-[#59645E] dark:text-[#95A59C] text-xs py-3 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-[#59645E] dark:text-[#95A59C] text-xs">
                    Loading flagged student records...
                  </TableCell>
                </TableRow>
              ) : atRiskStudents.length > 0 ? (
                atRiskStudents.slice(0, 25).map((student) => {
                  const studentName = student.name || `${student.firstName || ""} ${student.lastName || ""}`.trim() || student.studentId;
                  const cgpaVal = student.currentCgpa ?? student.currentGpa;
                  const riskLvl = (student.riskClassification || student.currentRiskLevel || student.riskLevel || "LOW") as any;
                  const cgpaMissing = isMissingValue(cgpaVal);
                  const attMissing = isMissingValue(student.attendanceRate);

                  return (
                    <TableRow key={student.studentId} className="transition-colors">
                      <TableCell className="py-2.5">
                        <div className="font-semibold text-xs text-[#16201B] dark:text-[#E9EFEA]">{studentName}</div>
                        <div className="font-mono text-[10px] text-[#59645E] dark:text-[#95A59C]">{student.studentId}</div>
                      </TableCell>
                      <TableCell className="text-xs text-[#59645E] dark:text-[#95A59C] py-2.5">
                        {student.department || "Computer Science & Engineering"}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-[#16201B] dark:text-[#E9EFEA] text-right py-2.5">
                        {cgpaMissing ? (
                          <span className="text-[11px] font-sans italic text-[#59645E] dark:text-[#95A59C]">
                            {formatSafeCgpa(cgpaVal, { semester: (student as any).semester })}
                          </span>
                        ) : (
                          formatSafeCgpa(cgpaVal, { semester: (student as any).semester })
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-right py-2.5">
                        {!attMissing ? (
                          <span className={Number(student.attendanceRate) < 75 ? "text-rose-600 dark:text-rose-400 font-semibold" : "text-[#16201B] dark:text-[#E9EFEA]"}>
                            {formatSafeAttendance(student.attendanceRate)}
                          </span>
                        ) : (
                          <span className="text-[11px] font-sans italic text-[#59645E] dark:text-[#95A59C]">
                            {formatSafeAttendance(student.attendanceRate)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center py-2.5">
                        <RiskBadge level={riskLvl} />
                      </TableCell>
                      <TableCell className="text-right py-2.5">
                        <Link
                          href={`/students/${student.studentId}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#255446] dark:text-emerald-400 hover:text-[#15241F] dark:hover:text-emerald-300"
                        >
                          Profile
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-[#59645E] dark:text-[#95A59C] text-xs">
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {searchQuery.trim()
                          ? `No flagged students match "${searchQuery}".`
                          : "No students currently flagged in the critical or moderate priority queues."}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
