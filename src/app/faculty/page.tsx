// src/app/faculty/page.tsx
"use client";

import * as React from "react";
import {
  GraduationCap,
  Search,
  Mail,
  BookOpen,
  CheckCircle2,
  Loader2,
  Building2,
  Sparkles,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { SelectDropdown } from "@/components/ui/select-dropdown";
import type { IFacultyProfile } from "@/types/domain";

export default function FacultyDirectoryPage() {
  const [faculty, setFaculty] = React.useState<IFacultyProfile[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [departmentFilter, setDepartmentFilter] = React.useState("ALL");
  const [designationFilter, setDesignationFilter] = React.useState("ALL");
  const [yearFilter, setYearFilter] = React.useState("ALL");

  React.useEffect(() => {
    async function loadFaculty() {
      setIsLoading(true);
      try {
        const res = await fetch("/api/faculty");
        if (res.ok) {
          const data = await res.json();
          setFaculty(data.faculty || []);
        }
      } catch (err) {
        console.error("Failed to load faculty directory:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadFaculty();
  }, []);

  const filteredFaculty = React.useMemo(() => {
    return faculty.filter((f) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        f.fullName.toLowerCase().includes(q) ||
        f.specialization.toLowerCase().includes(q) ||
        f.qualification.toLowerCase().includes(q) ||
        f.department.toLowerCase().includes(q) ||
        f.staffId.toLowerCase().includes(q) ||
        (f.assignedClassId && f.assignedClassId.toLowerCase().includes(q));

      const matchDepartment =
        departmentFilter === "ALL" || f.departmentCode === departmentFilter;

      const matchDesignation =
        designationFilter === "ALL" || f.designation === designationFilter;

      let matchYear = true;
      if (yearFilter !== "ALL") {
        matchYear = Boolean(f.assignedClassId && f.assignedClassId.includes(`-${yearFilter}-`));
      }

      return matchSearch && matchDepartment && matchDesignation && matchYear;
    });
  }, [faculty, searchQuery, departmentFilter, designationFilter, yearFilter]);

  const totalAssigned = faculty.filter((f) => f.assignedClassId).length;
  const csFacultyCount = faculty.filter((f) => f.departmentCode === "CS").length;
  const itFacultyCount = faculty.filter((f) => f.departmentCode === "IT").length;
  const bbaFacultyCount = faculty.filter((f) => f.departmentCode === "BBA").length;

  const avgExp =
    faculty.length > 0
      ? (
          faculty.reduce((acc, f) => acc + (f.experienceYears || 0), 0) /
          faculty.length
        ).toFixed(1)
      : "0";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E4E4E8] dark:border-white/[0.08] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-[10px] bg-[#EBF3F0] dark:bg-[#1E312B] text-[#255446] dark:text-[#34D399]">
              <GraduationCap className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-[#18181B] dark:text-[#E9EFEA]">
              Faculty Directory &amp; Class Mentors
            </h1>
          </div>
          <p className="text-xs text-[#6B6B70] dark:text-[#95A59C] mt-1 ml-9">
            MIT World Peace University / MIT ADT — School of Computing &amp; School of Business Faculty Directory
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#6B6B70] dark:text-[#95A59C]">
            Total Faculty Profiles
          </span>
          <span className="font-mono text-2xl font-bold block mt-1 text-[#18181B] dark:text-[#E9EFEA]">
            <AnimatedNumber value={faculty.length} />
          </span>
          <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] mt-0.5 block">
            {csFacultyCount} CS &bull; {itFacultyCount} IT &bull; {bbaFacultyCount} BBA
          </span>
        </div>

        <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#6B6B70] dark:text-[#95A59C]">
            Active Class Mentors
          </span>
          <span className="font-mono text-2xl font-bold block mt-1 text-emerald-600 dark:text-emerald-400">
            <AnimatedNumber value={totalAssigned} /> / 33
          </span>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5 block">
            100% Coverage (25 CS + 4 IT + 4 BBA)
          </span>
        </div>

        <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#6B6B70] dark:text-[#95A59C]">
            Professors &amp; Associates
          </span>
          <span className="font-mono text-2xl font-bold block mt-1 text-[#18181B] dark:text-[#E9EFEA]">
            <AnimatedNumber value={faculty.filter((f) => f.designation.includes("Professor") && !f.designation.includes("Assistant")).length} />
          </span>
          <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] mt-0.5 block">
            Senior Academic Leadership
          </span>
        </div>

        <div className="p-4 rounded-[14px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs">
          <span className="text-[10px] font-semibold uppercase tracking-wider font-mono text-[#6B6B70] dark:text-[#95A59C]">
            Average Experience
          </span>
          <span className="font-mono text-2xl font-bold block mt-1 text-[#18181B] dark:text-[#E9EFEA]">
            <AnimatedNumber value={`${avgExp} yrs`} />
          </span>
          <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] mt-0.5 block">
            Postgraduate &amp; Doctoral Level
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-[16px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08] shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#6B6B70] dark:text-[#95A59C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, specialization, staff ID, class, or department..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-[10px] border border-[#E4E4E8] dark:border-white/[0.12] bg-[#F8F9FA] dark:bg-white/[0.04] text-xs text-[#18181B] dark:text-[#E9EFEA] placeholder:text-[#6B6B70] focus:outline-hidden focus:ring-1 focus:ring-[#255446]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Department Filter */}
          <SelectDropdown
            value={departmentFilter}
            onChange={(val) => setDepartmentFilter(val)}
            widthClass="w-full sm:w-56"
            size="sm"
            options={[
              { value: "ALL", label: `All Departments (${faculty.length})` },
              { value: "CS", label: `Computer Science & Eng (${csFacultyCount})` },
              { value: "IT", label: `Information Technology (${itFacultyCount})` },
              { value: "BBA", label: `Business Administration (${bbaFacultyCount})` },
            ]}
          />

          {/* Designation Filter */}
          <SelectDropdown
            value={designationFilter}
            onChange={(val) => setDesignationFilter(val)}
            widthClass="w-full sm:w-44"
            size="sm"
            options={[
              { value: "ALL", label: "All Designations" },
              { value: "Professor", label: "Professor" },
              { value: "Associate Professor", label: "Associate Professor" },
              { value: "Assistant Professor", label: "Assistant Professor" },
            ]}
          />

          {/* Year Filter */}
          <SelectDropdown
            value={yearFilter}
            onChange={(val) => setYearFilter(val)}
            widthClass="w-full sm:w-44"
            size="sm"
            options={[
              { value: "ALL", label: "All Cohort Years" },
              { value: "FY", label: "First Year (FY)" },
              { value: "SY", label: "Second Year (SY)" },
              { value: "TY", label: "Third Year (TY)" },
              { value: "LY", label: "Final Year (LY)" },
            ]}
          />
        </div>
      </div>

      {/* Directory Grid */}
      {isLoading ? (
        <div className="py-24 text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#255446] dark:text-[#34D399] mb-3" />
          <p className="text-xs font-medium text-[#18181B] dark:text-[#E9EFEA]">
            Loading institutional faculty profiles...
          </p>
        </div>
      ) : filteredFaculty.length === 0 ? (
        <div className="p-12 text-center rounded-[16px] bg-white dark:bg-[#121E1A] border border-[#E4E4E8] dark:border-white/[0.08]">
          <p className="text-sm font-semibold text-[#18181B] dark:text-[#E9EFEA]">
            No faculty members match the selected filters.
          </p>
          <p className="text-xs text-[#6B6B70] dark:text-[#95A59C] mt-1">
            Try resetting your search query or department filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFaculty.map((f) => {
            const initials = f.fullName
              .replace(/^(Dr\.|Prof\.)\s*/, "")
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();

            const isBba = f.departmentCode === "BBA";
            const isIt = f.departmentCode === "IT";

            return (
              <Card
                key={f.id}
                className="rounded-[16px] border border-[#E4E4E8] dark:border-white/[0.08] bg-white dark:bg-[#121E1A] shadow-xs hover:border-[#255446]/40 transition-all flex flex-col justify-between overflow-hidden"
              >
                <CardContent className="p-5 space-y-4">
                  {/* Top Row: Avatar & Name */}
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-[12px] font-bold text-sm flex items-center justify-center shrink-0 border ${
                        isBba
                          ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800"
                          : isIt
                          ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                          : "bg-[#EBF3F0] dark:bg-[#1E312B] text-[#255446] dark:text-[#34D399] border-[#255446]/20"
                      }`}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="text-sm font-bold text-[#18181B] dark:text-[#E9EFEA] truncate">
                          {f.fullName}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 shrink-0">
                          {f.experienceYears}y exp
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#255446] dark:text-[#34D399] mt-0.5 truncate">
                        {f.designation}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C] font-mono truncate">
                          {f.staffId}
                        </span>
                        <span
                          className={`text-[9px] font-semibold font-mono uppercase px-1.5 py-0.2 rounded-[4px] ${
                            isBba
                              ? "bg-amber-100/60 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40"
                              : isIt
                              ? "bg-blue-100/60 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40"
                              : "bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {f.departmentCode}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Assigned Class / Role Banner */}
                  <div className="p-2.5 rounded-[12px] bg-[#F8F9FA] dark:bg-white/[0.03] border border-[#E4E4E8] dark:border-white/[0.06] flex items-center justify-between">
                    <span className="text-[11px] text-[#6B6B70] dark:text-[#95A59C]">
                      Class Teacher &amp; Mentor:
                    </span>
                    {f.assignedClassId ? (
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#18181B] dark:text-[#E9EFEA] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400 px-2 py-0.5 rounded-[6px] border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{f.assignedClassId}</span>
                      </span>
                    ) : f.assignedCourses && f.assignedCourses.length > 0 ? (
                      <span className="text-[11px] text-teal-700 dark:text-teal-400 font-mono font-semibold bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 rounded-[6px] border border-teal-200 dark:border-teal-800">
                        Course Instructor
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        Subject Specialist
                      </span>
                    )}
                  </div>

                  {/* Qualification & Specialization */}
                  <div className="space-y-1.5 text-xs">
                    <div>
                      <span className="text-[10px] font-mono font-semibold uppercase text-[#6B6B70] dark:text-[#95A59C] block">
                        Qualification
                      </span>
                      <p className="text-[#18181B] dark:text-[#E9EFEA] font-medium leading-snug">
                        {f.qualification}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono font-semibold uppercase text-[#6B6B70] dark:text-[#95A59C] block">
                        Specialization
                      </span>
                      <p className="text-[#18181B] dark:text-[#E9EFEA] font-medium leading-snug">
                        {f.specialization}
                      </p>
                    </div>

                    {/* Assigned Courses if available */}
                    {f.assignedCourses && f.assignedCourses.length > 0 && (
                      <div className="pt-1">
                        <span className="text-[10px] font-mono font-semibold uppercase text-[#6B6B70] dark:text-[#95A59C] block mb-1">
                          Curriculum Courses ({f.assignedCourses.length})
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {f.assignedCourses.map((cStr, idx) => {
                            const [code, ...rest] = cStr.split(" — ");
                            const title = rest.join(" — ");
                            return (
                              <span
                                key={idx}
                                title={title}
                                className="text-[10px] font-mono px-1.5 py-0.5 rounded-[5px] bg-[#F1F5F3] dark:bg-white/[0.05] text-[#255446] dark:text-[#34D399] border border-[#255446]/10"
                              >
                                {code}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Email & Status */}
                  <div className="pt-2 border-t border-[#EDEDF0] dark:border-white/[0.06] flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 text-[#6B6B70] dark:text-[#95A59C] truncate max-w-[200px]">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{f.email}</span>
                    </div>

                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        f.isGenerated
                          ? "bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-400"
                          : "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400"
                      }`}
                    >
                      {f.isGenerated ? "Pending Activation" : "Active Staff"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
