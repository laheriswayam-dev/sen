/**
 * EDU-INSIGHT — Unified Analytics Domain Service (Supabase-Only)
 *
 * Authoritative calculation engine for Dashboard KPIs, risk breakdowns,
 * cohort statistics, and analytics summaries. Operates exclusively against
 * Supabase PostgreSQL via SupabaseRepository.
 * Ensures 100% agreement across Directory, Dashboard, and Analytics views.
 */

import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { buildStudentQueryScope } from "@/lib/auth/rbac";
import type { SessionUserPayload } from "@/lib/auth/jwt";
import {
  computeDepartmentBreakdown,
  computeClassesBreakdown,
  computeFacultyViewData,
  computeMentorViewData,
  computeGpaDistribution,
  computeAttendanceDistribution,
} from "@/lib/academic/analytics-breakdown";
import { isCanonicalDepartmentMatch } from "@/lib/search/search-normalizer";

export interface AnalyticsFilterOptions {
  department?: string;
  cohort?: string;
  semester?: number;
  studyYear?: number;
  academicYear?: string;
  term?: string;
  status?: string;
}

export class AnalyticsService {
  /**
   * Retrieves dashboard statistics derived from the authoritative cohort in Supabase.
   */
  static async getDashboardStats(
    optionsOrSession: AnalyticsFilterOptions | SessionUserPayload,
    maybeSession?: SessionUserPayload
  ): Promise<any> {
    const session = (maybeSession || optionsOrSession) as SessionUserPayload;
    if (!session || !session.institutionId) {
      throw new Error("Authentication required to retrieve dashboard statistics.");
    }

    return SupabaseRepository.getDashboardStats(session);
  }

  /**
   * Retrieves comprehensive cohort analytics summary dynamically aggregated
   * from the authoritative Supabase dataset (guaranteeing exact count agreement with Directory).
   * Correctly handles missing observations without zero-coercion, and never treats
   * INSUFFICIENT_DATA students as LOW risk.
   */
  static async getAnalyticsSummary(
    optionsOrSession: AnalyticsFilterOptions | SessionUserPayload,
    maybeSession?: SessionUserPayload
  ): Promise<any> {
    const session = (maybeSession || optionsOrSession) as SessionUserPayload;
    const options = (maybeSession ? optionsOrSession : {}) as AnalyticsFilterOptions;
    if (!session || !session.institutionId) {
      throw new Error("Authentication required to retrieve analytics summary.");
    }

    const scope = buildStudentQueryScope(session);
    const targetStatus = options.status === "ALL" ? undefined : (options.status || "ENROLLED");
    const pageSize = 1000;
    const MAX_PAGES = 50;

    // Fetch page 1 with deterministic sort by studentId ascending
    const cohortRes = await SupabaseRepository.listStudents(
      { page: 1, limit: pageSize, status: targetStatus, sortBy: "studentId", sortOrder: "asc" },
      scope
    );

    const firstPageData = cohortRes.data || [];
    const pagination = cohortRes.pagination;

    // Explicitly verify pagination metadata authoritativeness
    // Reject both missing pagination object and null/undefined total
    if (!pagination || typeof pagination.total !== "number") {
      throw new Error(
        "[AnalyticsService.getAnalyticsSummary] Missing or invalid pagination total count metadata from repository."
      );
    }

    const expectedTotal = pagination.total;
    const seenStudentIds = new Set<string>();
    let students: any[] = [];

    for (const s of firstPageData) {
      const idKey = s.id || s.studentId || s.student_id;
      if (!idKey) {
        throw new Error(
          "[AnalyticsService.getAnalyticsSummary] Malformed student record encountered with missing canonical identifier."
        );
      }
      if (!seenStudentIds.has(idKey)) {
        seenStudentIds.add(idKey);
        students.push(s);
      }
    }

    // If expectedTotal > initial page, paginate remaining records deterministically
    if (expectedTotal > students.length) {
      let page = 2;
      while (students.length < expectedTotal) {
        if (page > MAX_PAGES) {
          throw new Error(
            `[AnalyticsService.getAnalyticsSummary] Pagination ceiling reached: retrieved ${students.length} of ${expectedTotal} expected students after ${MAX_PAGES} pages.`
          );
        }

        let nextPage: any;
        try {
          nextPage = await SupabaseRepository.listStudents(
            { page, limit: pageSize, status: targetStatus, sortBy: "studentId", sortOrder: "asc" },
            scope
          );
        } catch (pageErr: any) {
          console.error(`[AnalyticsService.getAnalyticsSummary] Pagination error on page ${page}:`, pageErr);
          throw new Error(
            `[AnalyticsService.getAnalyticsSummary] Pagination failed on page ${page}: ${pageErr?.message || pageErr}`
          );
        }

        if (!nextPage.data || nextPage.data.length === 0) {
          break;
        }

        for (const s of nextPage.data) {
          const idKey = s.id || s.studentId || s.student_id;
          if (!idKey) {
            throw new Error(
              "[AnalyticsService.getAnalyticsSummary] Malformed student record encountered with missing canonical identifier."
            );
          }
          if (!seenStudentIds.has(idKey)) {
            seenStudentIds.add(idKey);
            students.push(s);
          }
        }
        page++;
      }

      // Verify completeness: fail closed if retrieved count does not strictly equal expected total
      if (students.length !== expectedTotal) {
        throw new Error(
          `[AnalyticsService.getAnalyticsSummary] Incomplete student cohort retrieved: expected exactly ${expectedTotal}, got ${students.length}.`
        );
      }
    }

    const intItems = await SupabaseRepository.listInterventions({
      institutionId: session.institutionId,
      department:
        session.role === "DEPARTMENT_HEAD" || session.role === "FACULTY_MEMBER"
          ? session.department
          : undefined,
      assignedStaffEmail:
        session.role === "MENTOR" || session.role === "FACULTY_MENTOR"
          ? session.email
          : undefined,
    });

    // Apply department, cohort, and semester filters if specified
    if (options.department && options.department !== "ALL" && options.department !== "All Departments") {
      students = students.filter((s: any) =>
        isCanonicalDepartmentMatch(s.department, options.department)
      );
    }
    if (options.cohort && options.cohort !== "ALL") {
      students = students.filter((s: any) => s.cohort === options.cohort);
    }
    if (options.semester && !isNaN(Number(options.semester))) {
      students = students.filter((s: any) => Number(s.semester) === Number(options.semester));
    }
    if (options.studyYear && !isNaN(Number(options.studyYear))) {
      students = students.filter((s: any) => Number(s.studyYear) === Number(options.studyYear));
    }

    const totalStudents = students.length;

    // Categorize students strictly (INSUFFICIENT_DATA must never be counted as LOW)
    let criticalCount = 0;
    let moderateCount = 0;
    let lowCount = 0;
    let unassessedCount = 0;

    let totalGpa = 0;
    let gpaRecordedCount = 0;

    let totalAttendance = 0;
    let attendanceRecordedCount = 0;
    let chronicAbsenteeismCount = 0;

    let totalActiveBacklogs = 0;
    let studentsWithBacklogsCount = 0;

    for (const s of students) {
      const risk = s.currentRiskLevel || s.riskLevel;
      if (risk === "CRITICAL") criticalCount++;
      else if (risk === "MODERATE") moderateCount++;
      else if (risk === "LOW") lowCount++;
      else unassessedCount++;

      // GPA handling: preserve null / undefined; do not average with 0.0
      const cgpa = s.currentCgpa !== null && s.currentCgpa !== undefined ? Number(s.currentCgpa) : s.currentGpa;
      if (typeof cgpa === "number" && !isNaN(cgpa)) {
        totalGpa += cgpa;
        gpaRecordedCount++;
      }

      // Attendance handling: preserve null / undefined; do not average with 0%
      if (typeof s.attendanceRate === "number" && !isNaN(s.attendanceRate)) {
        totalAttendance += s.attendanceRate;
        attendanceRecordedCount++;
        if (s.attendanceRate < 75.0) {
          chronicAbsenteeismCount++;
        }
      }

      const backlogs = Number(s.activeBacklogsCount || s.activeBacklogs || 0);
      if (backlogs > 0) {
        totalActiveBacklogs += backlogs;
        studentsWithBacklogsCount++;
      }
    }

    const assessedStudents = criticalCount + moderateCount + lowCount;
    const assessmentCoveragePct = totalStudents > 0 ? Number(((assessedStudents / totalStudents) * 100).toFixed(1)) : 0.0;
    const avgGpa = gpaRecordedCount > 0 ? Number((totalGpa / gpaRecordedCount).toFixed(2)) : null;
    const avgAttendance = attendanceRecordedCount > 0 ? Number((totalAttendance / attendanceRecordedCount).toFixed(1)) : null;

    // Active and overdue interventions
    const now = new Date();
    let activeInterventions = 0;
    let overdueInterventions = 0;
    let resolvedInterventions = 0;

    for (const inv of intItems) {
      if (["OPEN", "IN_PROGRESS", "FOLLOW_UP_REQUIRED"].includes(inv.status)) {
        activeInterventions++;
      }
      if (inv.dueDate && new Date(inv.dueDate) < now && !["RESOLVED", "COMPLETED", "CANCELLED"].includes(inv.status)) {
        overdueInterventions++;
      }
      if (["RESOLVED", "COMPLETED"].includes(inv.status)) {
        resolvedInterventions++;
      }
    }

    const departmentBreakdown = computeDepartmentBreakdown(students);
    const classesBreakdown = computeClassesBreakdown(students, session.department);
    const gpaDistribution = computeGpaDistribution(students);
    const attendanceDistribution = computeAttendanceDistribution(students);

    return {
      isDemoData: false,
      institutionId: session.institutionId,
      kpis: {
        totalStudents,
        assessedStudents,
        unassessedStudents: unassessedCount,
        assessmentCoverageRate: assessmentCoveragePct,
        assessmentCoverageText: `${assessedStudents} of ${totalStudents.toLocaleString()} evaluated`,
        criticalRiskCount: criticalCount,
        moderateRiskCount: moderateCount,
        lowRiskCount: lowCount,
        needingAttentionCount: criticalCount + moderateCount,
        averageGpa: avgGpa,
        averageGpaDisplay: avgGpa !== null ? `${avgGpa.toFixed(2)} / 10.0` : "N/A",
        averageAttendance: avgAttendance,
        averageAttendanceDisplay: avgAttendance !== null ? `${avgAttendance}%` : "Not recorded",
        chronicAbsenteeismCount,
        totalActiveBacklogs,
        studentsWithBacklogsCount,
        activeInterventionsCount: activeInterventions,
        overdueInterventionsCount: overdueInterventions,
        resolvedInterventionsCount: resolvedInterventions,
      },
      departmentBreakdown,
      classesBreakdown,
      gpaDistribution,
      attendanceDistribution,
      totalStudents,
    };
  }
}
