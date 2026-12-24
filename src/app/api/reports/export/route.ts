import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { hasPermission, buildStudentQueryScope } from "@/lib/auth/rbac";
import { buildCsvString, CSVColumn, CSVExportMetadata } from "@/lib/reports/csv-export";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

const VALID_REPORT_TYPES = [
  "RISK_SUMMARY",
  "COURSE_FAILURES",
  "ATTENDANCE_COMPLIANCE",
  "INTERVENTION_LOG",
  "COHORT_SUMMARY",
] as const;

type ReportType = (typeof VALID_REPORT_TYPES)[number];

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);

    // 1. Enforce Authentication (Fail-Closed)
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to export institutional reports." },
        { status: 401 }
      );
    }

    // 2. Enforce RBAC (students:export_reports is limited to INSTITUTION_ADMIN & DEPARTMENT_HEAD)
    if (!hasPermission(session.role, "students:export_reports")) {
      return NextResponse.json(
        { error: "Forbidden", message: "Your role does not have permission to export institutional reports." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const rawType = (searchParams.get("type") || "RISK_SUMMARY").toUpperCase();
    const departmentParam = searchParams.get("department");
    const cohortParam = searchParams.get("cohort");
    const semesterParam = searchParams.get("semester");
    const riskLevelParam = searchParams.get("riskLevel");
    const requestedLimit = searchParams.get("limit");

    // Validate Report Type
    if (!VALID_REPORT_TYPES.includes(rawType as ReportType)) {
      return NextResponse.json(
        {
          error: "BadRequest",
          message: `Invalid report type '${rawType}'. Supported types: ${VALID_REPORT_TYPES.join(", ")}`,
        },
        { status: 400 }
      );
    }
    const reportType = rawType as ReportType;

    // Bounded Row Limit (Default 500, Max 1000, Min 1)
    const parsedLimit = parseInt(requestedLimit || "500", 10);
    const maxRows = Math.min(1000, Math.max(1, isNaN(parsedLimit) ? 500 : parsedLimit));

    // Validate & Scope Department (Department Heads cannot override their assigned department)
    let effectiveDepartment = "ALL";
    if (session.role === "DEPARTMENT_HEAD") {
      effectiveDepartment = session.department || "General";
    } else if (departmentParam && departmentParam !== "ALL") {
      effectiveDepartment = departmentParam.trim();
    }

    // Validate Semester filter
    let effectiveSemester: number | undefined = undefined;
    if (semesterParam && semesterParam !== "ALL") {
      const s = parseInt(semesterParam, 10);
      if (!isNaN(s) && s >= 1 && s <= 12) {
        effectiveSemester = s;
      }
    }

    // Validate Risk Level filter
    let effectiveRiskLevel: string | undefined = undefined;
    if (riskLevelParam && riskLevelParam !== "ALL") {
      const upper = riskLevelParam.toUpperCase().trim();
      if (["CRITICAL", "MODERATE", "LOW"].includes(upper)) {
        effectiveRiskLevel = upper;
      }
    }

    const effectiveCohort = cohortParam && cohortParam !== "ALL" ? cohortParam.trim() : undefined;

    let csvData = "";
    let recordCount = 0;
    const nowIso = new Date().toISOString();

    const appliedFilters: Record<string, any> = {
      institutionId: session.institutionId,
      department: effectiveDepartment,
      cohort: effectiveCohort || "ALL",
      semester: effectiveSemester ?? "ALL",
      riskLevel: effectiveRiskLevel || "ALL",
      maxLimit: maxRows,
    };

    const metadata: CSVExportMetadata = {
      reportTitle: `EDU-INSIGHT Institutional ${reportType.replace(/_/g, " ")}`,
      reportType,
      generatedAt: nowIso,
      generatedByEmail: session.email,
      generatedByRole: session.role,
      institutionId: session.institutionId,
      appliedFilters,
      totalRows: 0,
      provenance: "OFFICIAL_INSTITUTIONAL_RECORDS",
      confidentialityNotice: "CONFIDENTIAL — Official Institutional Academic Records. Unauthorized reproduction, distribution, or disclosure is strictly prohibited.",
    };

    const baseScope = buildStudentQueryScope(session);

    if (reportType === "INTERVENTION_LOG") {
      let interventions = await SupabaseRepository.listInterventions({
        institutionId: session.institutionId,
        department: session.role === "DEPARTMENT_HEAD" ? session.department : effectiveDepartment !== "ALL" ? effectiveDepartment : undefined,
      });
      interventions = interventions.slice(0, maxRows);

      recordCount = interventions.length;
      metadata.totalRows = recordCount;
      metadata.metricDefinitions = {
        "Intervention Case Log": "Chronological history of academic and mentoring support sessions and follow-up tracking.",
      };

      const columns: CSVColumn[] = [
        { header: "Case ID", accessor: (r) => String(r.id || r._id) },
        { header: "Student ID", accessor: (r) => r.studentId },
        { header: "Student Name", accessor: (r) => r.studentName || "N/A" },
        { header: "Department", accessor: (r) => r.department || "General" },
        { header: "Title", accessor: (r) => r.title },
        { header: "Type", accessor: (r) => r.interventionType || "ACADEMIC_TUTORING" },
        { header: "Priority", accessor: (r) => r.priority || "MEDIUM" },
        { header: "Status", accessor: (r) => r.status || "OPEN" },
        { header: "Assigned Staff", accessor: (r) => r.assignedStaffEmail || r.assignedStaffName || "Unassigned" },
        { header: "Assigned Role", accessor: (r) => r.assignedStaffRole || "N/A" },
        { header: "Due Date", accessor: (r) => (r.dueDate ? new Date(r.dueDate).toISOString().split("T")[0] : "None") },
        { header: "Follow-Up Count", accessor: (r) => (Array.isArray(r.followUps) ? r.followUps.length : 0) },
        { header: "Created At", accessor: (r) => (r.createdAt ? new Date(r.createdAt).toISOString().split("T")[0] : "N/A") },
      ];

      csvData = buildCsvString(interventions, columns, metadata);
    } else if (reportType === "COHORT_SUMMARY") {
      const res = await SupabaseRepository.listStudents(
        {
          limit: maxRows,
          maxLimit: maxRows,
          department: effectiveDepartment !== "ALL" ? effectiveDepartment : undefined,
          cohort: effectiveCohort,
          semester: effectiveSemester,
          riskLevel: effectiveRiskLevel,
        },
        baseScope
      );
      const students = res.data || [];
      const groups: Record<string, any> = {};
      for (const s of students) {
        const key = `${s.department || "Unassigned"}__${s.cohort || "General"}`;
        if (!groups[key]) {
          groups[key] = {
            _id: { department: s.department || "Unassigned", cohort: s.cohort || "General" },
            totalStudents: 0,
            gpaSum: 0,
            gpaCount: 0,
            attSum: 0,
            attCount: 0,
            criticalCount: 0,
            moderateCount: 0,
            lowCount: 0,
          };
        }
        const g = groups[key];
        g.totalStudents++;
        const gpa = s.currentCgpa ?? s.currentGpa;
        if (typeof gpa === "number" && gpa > 0) {
          g.gpaSum += gpa;
          g.gpaCount++;
        }
        if (typeof s.attendanceRate === "number" && s.attendanceRate >= 0) {
          g.attSum += s.attendanceRate;
          g.attCount++;
        }
        if (s.currentRiskLevel === "CRITICAL") g.criticalCount++;
        else if (s.currentRiskLevel === "MODERATE") g.moderateCount++;
        else if (s.currentRiskLevel === "LOW") g.lowCount++;
      }
      const deptAgg = Object.values(groups).map((g: any) => ({
        _id: g._id,
        totalStudents: g.totalStudents,
        avgGpa: g.gpaCount > 0 ? g.gpaSum / g.gpaCount : null,
        avgAttendance: g.attCount > 0 ? g.attSum / g.attCount : null,
        criticalCount: g.criticalCount,
        moderateCount: g.moderateCount,
        lowCount: g.lowCount,
      }));

      recordCount = deptAgg.length;
      metadata.totalRows = recordCount;
      metadata.metricDefinitions = {
        "Average GPA": "Cohort average CGPA on Indian University CBCS 10.0-Point Scale.",
        "Average Attendance": "Cohort average attendance percentage.",
        "Critical Risk Count": "Students evaluated at >= 60 risk points.",
      };

      const columns: CSVColumn[] = [
        { header: "Department", accessor: (r) => r._id?.department || "Unassigned" },
        { header: "Cohort", accessor: (r) => r._id?.cohort || "Unknown" },
        { header: "Total Students", accessor: (r) => r.totalStudents },
        { header: "Average GPA", accessor: (r) => (r.avgGpa ? Number(r.avgGpa.toFixed(2)) : "N/A") },
        {
          header: "Average Attendance (%)",
          accessor: (r) => (r.avgAttendance ? Number(r.avgAttendance.toFixed(1)) : "NOT_RECORDED"),
        },
        { header: "Critical Risk Count", accessor: (r) => r.criticalCount },
        { header: "Moderate Risk Count", accessor: (r) => r.moderateCount },
        { header: "Low Risk Count", accessor: (r) => r.lowCount },
      ];

      csvData = buildCsvString(deptAgg, columns, metadata);
    } else {
      let liveDebarmentThreshold: number | undefined = undefined;
      let hasLiveDebarmentPolicy = false;
      try {
        const config = await SupabaseRepository.getInstitutionConfig(session.institutionId);
        const rawLiveThreshold = (config as any)?.institutionPolicy?.attendancePolicy?.debarmentThreshold;
        if (typeof rawLiveThreshold === "number" && !isNaN(rawLiveThreshold)) {
          liveDebarmentThreshold = rawLiveThreshold;
          hasLiveDebarmentPolicy = true;
        }
      } catch {
        // Fallback gracefully
      }

      const res = await SupabaseRepository.listStudents(
        {
          limit: maxRows,
          maxLimit: maxRows,
          department: effectiveDepartment !== "ALL" ? effectiveDepartment : undefined,
          cohort: effectiveCohort,
          semester: effectiveSemester,
          riskLevel: effectiveRiskLevel,
        },
        baseScope
      );
      const students = res.data || [];
      recordCount = students.length;
      metadata.totalRows = recordCount;

      const columns: CSVColumn[] = [
        { header: "Student ID", accessor: (r) => r.studentId },
        { header: "First Name", accessor: (r) => r.firstName },
        { header: "Last Name", accessor: (r) => r.lastName },
        { header: "Department", accessor: (r) => r.department || "General" },
        { header: "Semester", accessor: (r) => r.semester ?? "N/A" },
        { header: "Cohort", accessor: (r) => r.cohort || "General" },
        { header: "Academic Standing", accessor: (r) => r.academicStanding || "NOT_EVALUATED" },
        {
          header: "Current SGPA",
          accessor: (r) => (typeof r.currentSgpa === "number" ? r.currentSgpa.toFixed(2) : "N/A"),
        },
        {
          header: "Cumulative CGPA",
          accessor: (r) => {
            const cgpa = r.currentCgpa ?? r.currentGpa;
            return typeof cgpa === "number" ? cgpa.toFixed(2) : "N/A";
          },
        },
        ...(reportType === "COURSE_FAILURES"
          ? [
            {
              header: "Active Backlogs",
              accessor: (r: any) =>
                typeof r.activeBacklogsCount === "number"
                  ? r.activeBacklogsCount
                  : (r.currentRiskLevel === "CRITICAL" ? 1 : 0),
            },
          ]
          : []),
        {
          header: "Attendance (%)",
          accessor: (r) => (typeof r.attendanceRate === "number" ? `${r.attendanceRate.toFixed(1)}%` : "NOT_RECORDED"),
        },
        {
          header: "Debarment Status",
          accessor: (r) => {
            if (!hasLiveDebarmentPolicy || liveDebarmentThreshold === undefined) {
              return "POLICY_UNAVAILABLE";
            }
            return typeof r.attendanceRate === "number"
              ? r.attendanceRate < liveDebarmentThreshold
                ? "DEBARMENT_WARNING"
                : "COMPLIANT"
              : "NOT_EVALUATED";
          },
        },
        {
          header: "Coursework (%)",
          accessor: (r) =>
            typeof r.assignmentSubmissionRate === "number" ? `${r.assignmentSubmissionRate.toFixed(1)}%` : "NOT_RECORDED",
        },
        {
          header: "Risk Level",
          accessor: (r) => {
            if (r.isInsufficientData || r.riskClassification === "INSUFFICIENT_DATA") return "ASSESSMENT_PENDING";
            return r.riskClassification || r.currentRiskLevel || r.riskLevel || "NOT_ASSESSED";
          },
        },
        {
          header: "Risk Score",
          accessor: (r) => {
            if (r.isInsufficientData || r.riskClassification === "INSUFFICIENT_DATA") return "PENDING";
            return typeof r.riskScore === "number" ? r.riskScore : typeof r.currentRiskScore === "number" ? r.currentRiskScore : "NOT_ASSESSED";
          },
        },
        {
          header: "Assigned Mentor",
          accessor: (r) => r.assignedMentorEmail || "Unassigned",
        },
      ];

      csvData = buildCsvString(students, columns, metadata);
    }

    // Persist Immutable Security Audit Trail via SupabaseRepository
    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "REPORT_EXPORTED",
      resourceType: "REPORT",
      resourceId: reportType,
      details: {
        reportType,
        recordCount,
        appliedFilters,
        provenance: metadata.provenance,
        confidentialityNotice: metadata.confidentialityNotice,
        metricDefinitions: metadata.metricDefinitions,
      },
    });

    const filename = `edu_insight_${reportType.toLowerCase()}_${nowIso.split("T")[0]}.csv`;

    const responseHeaders: Record<string, string> = {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "X-EduInsight-Report-Title": metadata.reportTitle,
      "X-EduInsight-Report-Type": reportType,
      "X-EduInsight-Generated-At": nowIso,
      "X-EduInsight-Data-Provenance": metadata.provenance || "OFFICIAL_INSTITUTIONAL_RECORDS",
      "X-EduInsight-Institution-Id": session.institutionId,
      "X-EduInsight-Record-Count": String(recordCount),
      "X-EduInsight-Filter-Scope": JSON.stringify(appliedFilters),
      "X-EduInsight-Query-Default-Limit": "500",
      "X-EduInsight-Query-Max-Ceiling": "1000",
      "X-EduInsight-Format-Standard": "RFC-4180-STRICT",
    };

    return new NextResponse(csvData, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: "InternalServerError", message: error?.message || "Failed to generate report export." },
      { status: 500 }
    );
  }
}
