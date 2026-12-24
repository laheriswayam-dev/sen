"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ArrowRight, BellRing, Search, ExternalLink, Loader2, X } from "lucide-react";
import { RiskBadge } from "@/components/ui/badge";
import { formatSafeCgpa, formatSafeAttendance } from "@/lib/utils/safe-display";

interface FlaggedStudent {
  _id?: string;
  id?: string;
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  semester?: number;
  academicYear?: string;
  currentCgpa?: number | null;
  currentGpa?: number | null;
  attendanceRate: number;
  currentRiskLevel: string;
  currentRiskScore: number;
  riskClassification?: string;
  riskLevel?: string;
  riskScore?: number;
  isInsufficientData?: boolean;
  activeBacklogsCount?: number;
  lecturesAttended?: number;
  lecturesConducted?: number;
}

export function RecentAlertsTable() {
  const [students, setStudents] = React.useState<FlaggedStudent[]>([]);
  const [totalMatches, setTotalMatches] = React.useState<number>(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedDept, setSelectedDept] = React.useState("ALL");

  React.useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          limit: searchQuery.trim() ? "25" : "12",
          sortBy: "riskScore",
          sortOrder: "desc",
        });
        if (searchQuery.trim()) {
          params.set("search", searchQuery.trim());
        } else {
          params.set("riskLevel", "CRITICAL");
        }
        if (selectedDept !== "ALL") {
          params.set("department", selectedDept);
        }

        const res = await fetch(`/api/students?${params.toString()}`, {
          signal: controller.signal,
        });
        if (res.ok && active) {
          const data = await res.json();
          const rows = data.data || [];
          setStudents(rows);
          setTotalMatches(data.pagination?.total ?? rows.length);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError" && active) {
          setStudents([]);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, selectedDept]);

  const filteredStudents = students;

  return (
    <Card className="col-span-full card-olvara bg-[#FBFCFA] dark:bg-[#172621] border border-[rgba(20,32,27,0.08)] dark:border-white/[0.08] rounded-[22px] shadow-[0_1px_2px_rgba(20,32,27,0.04),0_18px_40px_-28px_rgba(20,40,32,0.28)] dark:shadow-none overflow-hidden">
      <CardHeader className="flex flex-col md:flex-row md:items-center justify-between pb-3 pt-5 px-5 sm:px-6 gap-3 border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[12px] bg-[rgba(20,32,27,0.055)] dark:bg-white/[0.06] text-[#16201B] dark:text-[#E9EFEA]">
            <BellRing className="w-4 h-4 text-[#B23A2A]" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-[16px] sm:text-[17px] font-semibold text-[#16201B] dark:text-[#E9EFEA]">
                Students Needing Review
              </CardTitle>
              <span className="font-mono text-[10.5px] uppercase tracking-wider font-semibold px-2.5 py-0.5 rounded-[12px] bg-[rgba(178,58,42,0.08)] text-[#B23A2A] border border-[rgba(178,58,42,0.2)]">
                Action Priority
              </span>
            </div>
            <CardDescription className="text-xs text-[#59645E] dark:text-[#95A59C] mt-0.5">
              Top critical-risk students ranked by deterministic early-warning score
            </CardDescription>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#59645E] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search student name, PRN, email..."
              aria-label="Search students needing review"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 pr-7 text-xs rounded-[18px] border border-[rgba(20,32,27,0.10)] dark:border-white/[0.08] bg-[#FBFCFA] dark:bg-[#121E1A] text-[#16201B] dark:text-[#E9EFEA] placeholder:text-[#59645E]/60 dark:placeholder:text-[#95A59C]/60 focus:outline-none focus:border-[#255446] w-56 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear review search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#59645E] dark:text-[#95A59C] hover:text-[#16201B] dark:hover:text-[#E9EFEA]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            aria-label="Filter review queue by department"
            className="h-8 px-3 text-xs rounded-[18px] border border-[rgba(20,32,27,0.10)] dark:border-white/[0.08] bg-[#FBFCFA] dark:bg-[#121E1A] text-[#16201B] dark:text-[#E9EFEA] focus:outline-none focus:border-[#255446] cursor-pointer"
          >
            <option value="ALL">All Departments</option>
            <option value="Computer Science & Engineering">Computer Science &amp; Engineering</option>
            <option value="Information Technology">Information Technology</option>
            <option value="Electronics & Telecommunication">Electronics &amp; Telecommunication</option>
            <option value="Mechanical Engineering">Mechanical Engineering</option>
            <option value="Civil Engineering">Civil Engineering</option>
            <option value="Applied Sciences">Applied Sciences</option>
          </select>

          {searchQuery.trim() && (
            <span className="font-mono text-[10.5px] text-[#59645E] dark:text-[#95A59C]">
              {totalMatches} match{totalMatches === 1 ? "" : "es"}
            </span>
          )}

          <Link href="/analytics">
            <span className="inline-flex items-center gap-1 text-xs text-[#255446] dark:text-[#34D399] hover:text-[#15241F] dark:hover:text-[#E9EFEA] font-semibold px-2.5 py-1 rounded-[14px] hover:bg-[#F3F5F1] dark:hover:bg-white/[0.06] transition-colors">
              <span>All Analytics</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </Link>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[rgba(20,32,27,0.06)] dark:border-white/[0.06] bg-[rgba(20,32,27,0.03)] dark:bg-white/[0.03] text-[#59645E] dark:text-[#95A59C] font-semibold text-[11px] uppercase tracking-wider">
                <th className="py-3 px-5">Student Name</th>
                <th className="py-3 px-3">PRN / ID</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3 text-center">Attendance</th>
                <th className="py-3 px-3 text-center">CGPA</th>
                <th className="py-3 px-3 text-center">Backlogs</th>
                <th className="py-3 px-3 text-center">Risk Tier</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(20,32,27,0.04)] dark:divide-white/[0.04]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#59645E] dark:text-[#95A59C]">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#255446] dark:text-[#34D399]" />
                      <span>Loading priority alerts...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#59645E] dark:text-[#95A59C]">
                    No students currently flagged in this view.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => (
                  <tr key={s.id || s._id} data-reveal className="hover:bg-[#F3F5F1]/80 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-5">
                      <div className="font-semibold text-[#16201B] dark:text-[#E9EFEA] text-[13px]">
                        {s.firstName} {s.lastName}
                      </div>
                      <div className="text-[10.5px] text-[#59645E] dark:text-[#95A59C] font-mono">{s.email}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] font-medium text-[#16201B] dark:text-[#E9EFEA]">
                      {s.studentId}
                    </td>
                    <td className="py-3 px-3 text-[#59645E] dark:text-[#95A59C]">
                      {s.department}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`font-mono font-semibold ${
                          s.attendanceRate < 75 ? "text-[#B23A2A]" : "text-[#2A7349]"
                        }`}
                      >
                        {formatSafeAttendance(s.attendanceRate)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-medium text-[#16201B] dark:text-[#E9EFEA]">
                      {formatSafeCgpa(s.currentCgpa ?? s.currentGpa, {
                        academicYear: s.academicYear,
                        semester: s.semester,
                        suffix: " / 10",
                      })}
                    </td>
                    <td className="py-3 px-3 text-center font-mono">
                      <span className={s.activeBacklogsCount && s.activeBacklogsCount > 0 ? "text-[#D39447] font-bold" : "text-[#59645E] dark:text-[#95A59C]"}>
                        {s.activeBacklogsCount ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <RiskBadge level={(s.riskClassification || s.currentRiskLevel || s.riskLevel as any) || "LOW"} size="sm" isInsufficientData={Boolean(s.isInsufficientData)} />
                    </td>
                    <td className="py-3 px-5 text-right">
                      <Link href={`/students/${s.studentId || s.id || s._id}`}>
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#255446] dark:text-[#34D399] hover:text-[#15241F] dark:hover:text-[#E9EFEA] hover:underline">
                          <span>View Profile</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
