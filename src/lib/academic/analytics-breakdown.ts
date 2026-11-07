/**
 * EDU-INSIGHT — Authoritative Academic Analytics & Roster Breakdown Service
 *
 * Provides deterministic computations for department comparisons, class breakdown,
 * faculty rosters, mentorship caseloads, and grade/attendance distributions.
 * Ensures strict agreement across live Supabase PostgreSQL and synthetic demo repositories.
 */

import {
  resolveCanonicalDepartmentCode,
  resolveCanonicalDepartmentName,
} from "@/lib/search/search-normalizer";

export interface DepartmentStat {
  code: string;
  name: string;
  classCount: number;
  studentCount: number;
  criticalRiskCount: number;
  moderateRiskCount: number;
  needingAttentionCount: number;
  averageAttendance: number;
  averageCgpa: number;
  totalBacklogs: number;
  studentsWithBacklogsCount: number;
  hodName: string;
  hodEmail: string;
  mentorName: string;
  mentorEmail: string;
}

export interface ClassStat {
  classId: string;
  classCode: string;
  className: string;
  academicYear: string;
  division: string;
  studentCount: number;
  assignedTeacherName: string;
  assignedTeacherEmail: string;
  criticalRiskCount: number;
  moderateRiskCount: number;
  needingAttentionCount: number;
  averageAttendance: number;
  averageCgpa: number;
  totalBacklogs: number;
  studentsWithBacklogsCount: number;
}

export interface DistributionBucket {
  range: string;
  count: number;
  percentage: number;
}

export const CANONICAL_DEPARTMENTS_CONFIG = [
  {
    code: "CSE",
    name: "Computer Science & Engineering",
    hodName: "Dr. Rajesh Sharma",
    hodEmail: "depthead.cs@mitadt.edu.in",
    mentorName: "Prof. Ananya Roy",
    mentorEmail: "mentor.sharma@mitadt.edu.in",
    defaultClassCount: 8,
  },
  {
    code: "IT",
    name: "Information Technology",
    hodName: "Dr. Priya Patil",
    hodEmail: "hod.it@mitadt.edu.in",
    mentorName: "Prof. Vikram Deshmukh",
    mentorEmail: "mentor.it@mitadt.edu.in",
    defaultClassCount: 8,
  },
  {
    code: "ENTC",
    name: "Electronics & Telecommunication",
    hodName: "Dr. Sanjay More",
    hodEmail: "hod.entc@mitadt.edu.in",
    mentorName: "Prof. Pooja Chavan",
    mentorEmail: "mentor.entc@mitadt.edu.in",
    defaultClassCount: 8,
  },
  {
    code: "MECH",
    name: "Mechanical Engineering",
    hodName: "Dr. Suresh Kulkarni",
    hodEmail: "hod.mech@mitadt.edu.in",
    mentorName: "Prof. Nilesh Shinde",
    mentorEmail: "mentor.mech@mitadt.edu.in",
    defaultClassCount: 8,
  },
  {
    code: "CIVIL",
    name: "Civil Engineering",
    hodName: "Dr. Amit Joshi",
    hodEmail: "hod.civil@mitadt.edu.in",
    mentorName: "Prof. Sneha Kadam",
    mentorEmail: "mentor.civil@mitadt.edu.in",
    defaultClassCount: 8,
  },
  {
    code: "AS",
    name: "Applied Sciences",
    hodName: "Dr. Meena Iyer",
    hodEmail: "hod.as@mitadt.edu.in",
    mentorName: "Prof. Rohan Jadhav",
    mentorEmail: "mentor.as@mitadt.edu.in",
    defaultClassCount: 8,
  },
  {
    code: "BBA",
    name: "Business Administration",
    hodName: "Pending Designation",
    hodEmail: "",
    mentorName: "Pending Designation",
    mentorEmail: "",
    defaultClassCount: 4,
  },
];

function normalizeYearKey(yr?: string | null): "FY" | "SY" | "TY" | "LY" {
  const clean = (yr || "").trim().toUpperCase();
  if (clean === "FY" || clean === "FIRST YEAR" || clean === "1") return "FY";
  if (clean === "SY" || clean === "SECOND YEAR" || clean === "2") return "SY";
  if (clean === "TY" || clean === "THIRD YEAR" || clean === "3") return "TY";
  if (clean === "LY" || clean === "FINAL YEAR" || clean === "FOURTH YEAR" || clean === "4") return "LY";
  return "TY";
}

function normalizeDivisionKey(div?: string | null): "1" | "2" {
  const clean = (div || "").trim().toUpperCase();
  if (clean === "1" || clean === "A" || clean === "DIV 1" || clean === "DIVISION 1") return "1";
  if (clean === "2" || clean === "B" || clean === "DIV 2" || clean === "DIVISION 2") return "2";
  return "1";
}

/**
 * Computes comparative department performance across all registered students.
 * Uses strict canonical department code resolution (never substring matching)
 * and deduplicates by distinct studentId and canonical class key.
 */
export function computeDepartmentBreakdown(students: any[]): DepartmentStat[] {
  return CANONICAL_DEPARTMENTS_CONFIG.map((deptConfig) => {
    const seenStudentIds = new Set<string>();
    const deptStudents: any[] = [];

    for (const s of students) {
      const studentDeptCode = resolveCanonicalDepartmentCode(s.department);
      if (studentDeptCode !== deptConfig.code) continue;
      const sid = String(s.studentId || s.student_id || s.id || s._id || "").trim().toUpperCase();
      if (sid) {
        if (seenStudentIds.has(sid)) continue;
        seenStudentIds.add(sid);
      }
      deptStudents.push(s);
    }

    let criticalCount = 0;
    let moderateCount = 0;
    let totalAtt = 0;
    let countAtt = 0;
    let totalCgpa = 0;
    let countCgpa = 0;
    let totalBacklogs = 0;
    let studentsWithBacklogsCount = 0;
    const classes = new Set<string>();

    for (const s of deptStudents) {
      const risk = s.riskClassification || s.currentRiskLevel || s.current_risk_level;
      if (risk === "CRITICAL") criticalCount++;
      else if (risk === "MODERATE") moderateCount++;

      const rawAtt =
        s.attendanceRate !== undefined && s.attendanceRate !== null
          ? s.attendanceRate
          : s.attendance_rate !== undefined && s.attendance_rate !== null
            ? s.attendance_rate
            : null;
      const att = rawAtt !== null ? Number(rawAtt) : null;
      if (att !== null && !isNaN(att) && att >= 0) {
        totalAtt += att;
        countAtt++;
      }

      const rawCgpa =
        s.currentCgpa !== undefined && s.currentCgpa !== null
          ? s.currentCgpa
          : s.current_cgpa !== undefined && s.current_cgpa !== null
            ? s.current_cgpa
            : s.currentGpa !== undefined && s.currentGpa !== null
              ? s.currentGpa
              : s.current_gpa !== undefined && s.current_gpa !== null
                ? s.current_gpa
                : null;
      const cgpa = rawCgpa !== null ? Number(rawCgpa) : null;
      if (cgpa !== null && !isNaN(cgpa) && cgpa >= 0 && cgpa <= 10) {
        totalCgpa += cgpa;
        countCgpa++;
      }

      const backlogs = Number(
        s.activeBacklogsCount ?? s.active_backlogs_count ?? s.activeBacklogs ?? 0
      ) || 0;
      totalBacklogs += backlogs;
      if (backlogs > 0) {
        studentsWithBacklogsCount++;
      }

      const yr = normalizeYearKey(s.academicYear || s.academic_year);
      const div = normalizeDivisionKey(s.division);
      classes.add(`${deptConfig.code}-${yr}-${div}`);
    }

    const studentCount = deptStudents.length;
    const avgAttendance = countAtt > 0 ? Number((totalAtt / countAtt).toFixed(1)) : 0.0;
    const avgCgpa = countCgpa > 0 ? Number((totalCgpa / countCgpa).toFixed(2)) : 0.0;

    return {
      code: deptConfig.code,
      name: deptConfig.name,
      classCount: deptConfig.defaultClassCount, // 8 official classes per department = 48 classes across campus
      studentCount,
      criticalRiskCount: criticalCount,
      moderateRiskCount: moderateCount,
      needingAttentionCount: criticalCount + moderateCount,
      averageAttendance: avgAttendance,
      averageCgpa: avgCgpa,
      totalBacklogs,
      studentsWithBacklogsCount,
      hodName: deptConfig.hodName,
      hodEmail: deptConfig.hodEmail,
      mentorName: deptConfig.mentorName,
      mentorEmail: deptConfig.mentorEmail,
    };
  });
}

/**
 * Computes class-by-class metrics for Department Head overview.
 * Produces the 8 canonical classes (FY/SY/TY/LY × Division 1/2) for the target department.
 */
export function computeClassesBreakdown(
  students: any[],
  departmentName?: string,
  dbClasses?: any[]
): ClassStat[] {
  const targetDeptCode = departmentName
    ? resolveCanonicalDepartmentCode(departmentName)
    : "CSE";
  const deptPrefix = targetDeptCode || "CSE";

  const deptStudents = departmentName
    ? students.filter((s) => {
        const stuCode = resolveCanonicalDepartmentCode(s.department);
        return targetDeptCode ? stuCode === targetDeptCode : true;
      })
    : students;

  const classMap = new Map<string, any>();
  const YEARS: Array<"FY" | "SY" | "TY" | "LY"> = ["FY", "SY", "TY", "LY"];
  const DIVS: Array<"1" | "2"> = ["1", "2"];

  const YEAR_LABELS: Record<string, string> = {
    FY: "First Year",
    SY: "Second Year",
    TY: "Third Year",
    LY: "Final Year",
  };

  // Pre-seed canonical 8 classes for the department
  YEARS.forEach((yr) => {
    DIVS.forEach((div) => {
      const key = `${yr}-${div}`;
      const matchedDbClass = (dbClasses || []).find((c) => {
        const cDeptCode = resolveCanonicalDepartmentCode(c.department);
        const cYr = normalizeYearKey(c.academicYear || c.academic_year);
        const cDiv = normalizeDivisionKey(c.division);
        return (!targetDeptCode || cDeptCode === targetDeptCode) && cYr === yr && cDiv === div;
      });

      classMap.set(key, {
        classId:
          matchedDbClass?.id ||
          matchedDbClass?._id ||
          `cls-inst-mitadt-pune-${deptPrefix.toLowerCase()}-${yr.toLowerCase()}-${div}`,
        classCode: matchedDbClass?.classCode || matchedDbClass?.class_code || `${deptPrefix}-${yr}-${div}`,
        className: matchedDbClass?.name || `${YEAR_LABELS[yr] || yr} · Division ${div}`,
        academicYear: yr,
        division: div,
        studentCount: 0,
        assignedTeacherName:
          matchedDbClass?.primaryTeacherName ||
          matchedDbClass?.primary_teacher_name ||
          `Prof. ${deptPrefix} Advisor (${yr}-${div})`,
        assignedTeacherEmail:
          matchedDbClass?.primaryTeacherEmail ||
          matchedDbClass?.primary_teacher_email ||
          `faculty.${deptPrefix.toLowerCase()}.${yr.toLowerCase()}${div}@mitadt.edu.in`,
        criticalRiskCount: 0,
        moderateRiskCount: 0,
        needingAttentionCount: 0,
        totalAttendance: 0,
        countAttendance: 0,
        totalCgpa: 0,
        countCgpa: 0,
        totalBacklogs: 0,
        studentsWithBacklogsCount: 0,
      });
    });
  });

  const seenStudentIds = new Set<string>();
  for (const s of deptStudents) {
    const sid = String(s.studentId || s.student_id || s.id || s._id || "").trim().toUpperCase();
    if (sid) {
      if (seenStudentIds.has(sid)) continue;
      seenStudentIds.add(sid);
    }

    const yr = normalizeYearKey(s.academicYear || s.academic_year);
    const div = normalizeDivisionKey(s.division);
    const key = `${yr}-${div}`;
    const cObj = classMap.get(key);
    if (!cObj) continue;

    cObj.studentCount++;
    const risk = s.riskClassification || s.currentRiskLevel || s.current_risk_level;
    if (risk === "CRITICAL") cObj.criticalRiskCount++;
    else if (risk === "MODERATE") cObj.moderateRiskCount++;

    const rawAtt = s.attendanceRate ?? s.attendance_rate;
    if (rawAtt !== undefined && rawAtt !== null) {
      const att = Number(rawAtt);
      if (!isNaN(att) && att >= 0) {
        cObj.totalAttendance += att;
        cObj.countAttendance++;
      }
    }

    const rawCgpa = s.currentCgpa ?? s.current_cgpa ?? s.currentGpa ?? s.current_gpa;
    if (rawCgpa !== undefined && rawCgpa !== null) {
      const cgpa = Number(rawCgpa);
      if (!isNaN(cgpa) && cgpa >= 0 && cgpa <= 10) {
        cObj.totalCgpa += cgpa;
        cObj.countCgpa++;
      }
    }

    const backlogs = Number(
      s.activeBacklogsCount ?? s.active_backlogs_count ?? s.activeBacklogs ?? 0
    ) || 0;
    cObj.totalBacklogs += backlogs;
    if (backlogs > 0) {
      cObj.studentsWithBacklogsCount++;
    }
  }

  return Array.from(classMap.values()).map((c) => ({
    classId: c.classId,
    classCode: c.classCode,
    className: c.className,
    academicYear: c.academicYear,
    division: c.division,
    studentCount: c.studentCount,
    assignedTeacherName: c.assignedTeacherName,
    assignedTeacherEmail: c.assignedTeacherEmail,
    criticalRiskCount: c.criticalRiskCount,
    moderateRiskCount: c.moderateRiskCount,
    needingAttentionCount: c.criticalRiskCount + c.moderateRiskCount,
    averageAttendance: c.countAttendance > 0 ? Number((c.totalAttendance / c.countAttendance).toFixed(1)) : 0.0,
    averageCgpa: c.countCgpa > 0 ? Number((c.totalCgpa / c.countCgpa).toFixed(2)) : 0.0,
    totalBacklogs: c.totalBacklogs,
    studentsWithBacklogsCount: c.studentsWithBacklogsCount,
  }));
}

/**
 * Computes assigned class info and class students list for Faculty overview.
 */
export function computeFacultyViewData(students: any[], session: any) {
  const canonicalDept = resolveCanonicalDepartmentName(
    session?.department || "Computer Science & Engineering"
  );
  const deptCode = resolveCanonicalDepartmentCode(canonicalDept) || "CSE";
  const yr = session?.assignedAcademicYear || "TY";
  const div = session?.assignedDivision || "1";

  const assignedClassInfo = {
    classId: session?.assignedClassId || `cls-inst-mitadt-pune-${deptCode.toLowerCase()}-${yr.toLowerCase()}-${div}`,
    classCode: `${deptCode}-${yr}-${div}`,
    className: `${yr} · Division ${div}`,
    academicYear: yr,
    division: div,
    department: canonicalDept,
    programCode: `BTECH-${deptCode}`,
  };

  const classStudents = students.map((s) => ({
    id: s.id || s._id,
    studentId: s.studentId || s.student_id,
    name: s.name || `${s.firstName || s.first_name || ""} ${s.lastName || s.last_name || ""}`.trim(),
    email: s.email,
    attendanceRate: s.attendanceRate ?? s.attendance_rate,
    currentCgpa: s.currentCgpa ?? s.current_cgpa ?? s.currentGpa ?? s.current_gpa,
    currentSgpa: s.currentSgpa ?? s.current_sgpa,
    currentRiskLevel: s.isInsufficientData || s.is_insufficient_data ? "INSUFFICIENT_DATA" : (s.riskClassification || s.currentRiskLevel || s.current_risk_level || "LOW"),
    riskClassification: s.isInsufficientData || s.is_insufficient_data ? "INSUFFICIENT_DATA" : (s.riskClassification || s.currentRiskLevel || s.current_risk_level || "LOW"),
    currentRiskScore: s.riskScore ?? s.currentRiskScore ?? s.current_risk_score ?? 0,
    riskScore: s.riskScore ?? s.currentRiskScore ?? s.current_risk_score ?? 0,
    activeBacklogsCount: s.activeBacklogsCount ?? s.active_backlogs_count ?? s.activeBacklogs ?? 0,
    activeBacklogs: s.activeBacklogsCount ?? s.active_backlogs_count ?? s.activeBacklogs ?? 0,
    provenanceState: s.provenanceState ?? s.provenance_state ?? "SOURCE_VERIFIED",
    academicYear: s.academicYear ?? s.academic_year ?? yr,
    division: s.division ?? div,
  }));

  return { assignedClassInfo, classStudents };
}

/**
 * Computes mentee list for Mentor overview.
 */
export function computeMentorViewData(students: any[]) {
  return students.map((s) => ({
    id: s.id || s._id,
    studentId: s.studentId || s.student_id,
    name: s.name || `${s.firstName || s.first_name || ""} ${s.lastName || s.last_name || ""}`.trim(),
    department: resolveCanonicalDepartmentName(s.department),
    academicYear: s.academicYear ?? s.academic_year ?? "TY",
    division: s.division ?? "1",
    attendanceRate: s.attendanceRate ?? s.attendance_rate,
    currentCgpa: s.currentCgpa ?? s.current_cgpa ?? s.currentGpa ?? s.current_gpa,
    currentRiskLevel: s.isInsufficientData || s.is_insufficient_data ? "INSUFFICIENT_DATA" : (s.riskClassification || s.currentRiskLevel || s.current_risk_level || "LOW"),
    riskClassification: s.isInsufficientData || s.is_insufficient_data ? "INSUFFICIENT_DATA" : (s.riskClassification || s.currentRiskLevel || s.current_risk_level || "LOW"),
    currentRiskScore: s.riskScore ?? s.currentRiskScore ?? s.current_risk_score ?? 0,
    riskScore: s.riskScore ?? s.currentRiskScore ?? s.current_risk_score ?? 0,
    activeBacklogsCount: s.activeBacklogsCount ?? s.active_backlogs_count ?? s.activeBacklogs ?? 0,
    activeBacklogs: s.activeBacklogsCount ?? s.active_backlogs_count ?? s.activeBacklogs ?? 0,
  }));
}

/**
 * Computes CGPA intervals (CBCS 10-point scale).
 */
export function computeGpaDistribution(students: any[]): DistributionBucket[] {
  const gpaBuckets = [
    { range: "< 5.0 (Critical)", min: 0, max: 5.0 },
    { range: "5.0 - 6.24 (Pass)", min: 5.0, max: 6.25 },
    { range: "6.25 - 7.49 (Second Class)", min: 6.25, max: 7.5 },
    { range: "7.5 - 8.74 (First Class)", min: 7.5, max: 8.75 },
    { range: "8.75 - 10.0 (Distinction)", min: 8.75, max: 10.01 },
  ];

  const total = students.length;
  return gpaBuckets.map((b) => {
    const count = students.filter((s) => {
      const raw = s.currentCgpa ?? s.current_cgpa ?? s.currentGpa ?? s.current_gpa;
      if (raw === undefined || raw === null) return false;
      const gpa = Number(raw);
      if (isNaN(gpa) || gpa < 0) return false;
      return gpa >= b.min && gpa < b.max;
    }).length;
    const percentage = total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0;
    return { range: b.range, count, percentage };
  });
}

/**
 * Computes Attendance intervals (75% statutory benchmark).
 */
export function computeAttendanceDistribution(students: any[]): DistributionBucket[] {
  const attBuckets = [
    { range: "< 70% (Critical)", min: 0, max: 70.0 },
    { range: "70% - 74.9% (Warning)", min: 70.0, max: 75.0 },
    { range: "75% - 79.9% (Watch)", min: 75.0, max: 80.0 },
    { range: "80% - 89.9%", min: 80.0, max: 90.0 },
    { range: "90% - 100%", min: 90.0, max: 100.01 },
  ];

  const total = students.length;
  return attBuckets.map((b) => {
    const count = students.filter((s) => {
      const raw = s.attendanceRate ?? s.attendance_rate;
      if (raw === undefined || raw === null) return false;
      const att = Number(raw);
      if (isNaN(att) || att < 0) return false;
      return att >= b.min && att < b.max;
    }).length;
    const percentage = total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0;
    return { range: b.range, count, percentage };
  });
}

