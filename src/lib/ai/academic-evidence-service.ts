/**
 * EDU-INSIGHT — Academic Evidence Service
 *
 * Gathers strictly-scoped, de-identified, minimal academic evidence DTOs
 * for the AI Advisory Layer. Enforces strict institution isolation, RBAC,
 * mentor-to-student scoping, and zero PII exposure to external AI models.
 */

import { StudentService } from "../services/student-service.ts";
import { AcademicRecordService } from "../services/academic-record-service.ts";
import { AnalyticsService } from "../services/analytics-service.ts";
import { SupabaseRepository } from "../db/supabase-repository.ts";
import { canAccessStudent } from "../auth/rbac.ts";
import { calculateStudentRisk, buildRiskEngineConfig, DEFAULT_RISK_CONFIG_V2 } from "../risk-engine/engine.ts";
import { DEFAULT_INSTITUTION_POLICY, type IInstitutionPolicy } from "../academic/institution-policy.ts";
import type { SessionUserPayload } from "../auth/jwt.ts";
import type {
  StudentAdvisingEvidenceDTO,
  SubjectEvidenceDTO,
  CohortGroundedEvidenceDTO,
} from "./types.ts";

export class AcademicEvidenceService {
  /**
   * Retrieves and constructs a bounded, de-identified evidence DTO for student advising.
   * Fails closed if session or institution scope is missing or unauthorized.
   */
  static async buildStudentAdvisingEvidence(
    studentIdentifier: string,
    session: SessionUserPayload
  ): Promise<StudentAdvisingEvidenceDTO> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication and institution scope required to retrieve academic evidence.");
      err.statusCode = 401;
      throw err;
    }

    // 1. Resolve student record strictly scoped to institution
    const student = await StudentService.getStudentInInstitution(studentIdentifier, session.institutionId);
    if (!student) {
      const err: any = new Error("Student record not found in your institution.");
      err.statusCode = 404;
      throw err;
    }

    // 2. Strict RBAC & Mentor Assignment Verification
    if (!canAccessStudent(session, student)) {
      const err: any = new Error("You are not authorized to view academic records or AI advisories for this student.");
      err.statusCode = 403;
      throw err;
    }

    // 3. Resolve Institutional Policy from Supabase
    const instConfig = await SupabaseRepository.getInstitutionConfig(session.institutionId).catch(() => null);
    const policy: IInstitutionPolicy = (instConfig?.institutionPolicy as IInstitutionPolicy) || DEFAULT_INSTITUTION_POLICY;

    // 4. Retrieve Academic Coursework Records
    let recordsData: any = null;
    try {
      recordsData = await AcademicRecordService.listRecordsByStudent(student.studentId, session);
    } catch {
      recordsData = { records: [] };
    }

    const rawRecords: any[] = recordsData?.records || [];

    // Map minimal subject summaries (Zero PII, attendance as attended/conducted, backlogs)
    const courses: SubjectEvidenceDTO[] = rawRecords.map((r) => {
      const attended = typeof r.lecturesAttended === "number" ? r.lecturesAttended : undefined;
      const conducted = typeof r.lecturesConducted === "number" ? r.lecturesConducted : undefined;
      const attPct = typeof r.attendancePercentage === "number" ? r.attendancePercentage : undefined;
      const isFail = r.resultStatus === "FAIL" || r.gradePoint === 0;

      return {
        courseCode: r.courseCode,
        courseName: r.courseName,
        credits: r.credits,
        lecturesAttended: attended,
        lecturesConducted: conducted,
        attendancePercentage: attPct,
        midtermScore: r.midtermScore,
        letterGrade: r.letterGrade,
        gradePoint: r.gradePoint,
        resultStatus: r.resultStatus,
        isBacklog: r.isBacklog ?? isFail,
      };
    });

    // Count active backlogs
    const activeBacklogsCount = courses.filter((c) => c.isBacklog || c.resultStatus === "FAIL").length;

    // 5. Compute Deterministic Risk Assessment (rule-v2.0)
    const riskInput = {
      studentId: student.studentId,
      institutionId: session.institutionId,
      currentCgpa: student.currentCgpa ?? student.currentGpa,
      currentGpa: student.currentCgpa ?? student.currentGpa,
      currentSgpa: student.currentSgpa,
      attendanceRate: student.attendanceRate,
      assignmentSubmissionRate: student.assignmentSubmissionRate,
      lmsActivityHoursPerWeek: student.lmsActivityHoursPerWeek,
      semester: student.semester,
      backlogCount: activeBacklogsCount,
      courses: courses.map((c) => ({
        courseCode: c.courseCode,
        courseName: c.courseName,
        credits: c.credits,
        attendancePercentage: c.attendancePercentage,
        midtermScore: c.midtermScore,
        letterGrade: c.letterGrade,
        gradePoint: c.gradePoint,
        resultStatus: c.resultStatus,
        isBacklog: c.isBacklog,
      })),
      institutionPolicy: policy,
    };

    const riskConfig = buildRiskEngineConfig(
      instConfig?.riskThresholds || null,
      "rule-v2.0"
    );

    const deterministicAssessment = calculateStudentRisk(riskInput, riskConfig, policy);

    // 6. Assemble Typed Minimal Evidence DTO (Guaranteed Zero PII)
    return {
      studentIdentifier: `STUDENT-${student.studentId}`,
      department: student.department || "General",
      academicYear: student.academicYear || "Unknown",
      cohort: student.cohort || "Active",
      semester: student.semester || 1,

      currentCgpa: student.currentCgpa ?? student.currentGpa ?? null,
      currentSgpa: student.currentSgpa ?? null,
      academicStanding: student.academicStanding || "EVALUATING",
      attendanceRate: student.attendanceRate ?? null,
      assignmentSubmissionRate: student.assignmentSubmissionRate ?? null,
      lmsActivityHoursPerWeek: student.lmsActivityHoursPerWeek ?? null,
      activeBacklogsCount,

      courses,

      deterministicAssessment: {
        riskScore: deterministicAssessment.riskScore,
        riskLevel: deterministicAssessment.riskLevel,
        modelVersion: deterministicAssessment.modelVersion,
        confidenceScore: deterministicAssessment.confidenceScore,
        contributingFactors: deterministicAssessment.contributingFactors,
        recommendedActions: deterministicAssessment.recommendedActions,
        isInsufficientData: deterministicAssessment.dataCoverage.isInsufficientData,
        missingFields: deterministicAssessment.dataCoverage.missingFields,
        policyContext: deterministicAssessment.policyContext,
      },

      policyContext: {
        minAttendanceRate: policy.attendancePolicy.minAttendanceRate,
        debarmentThreshold: policy.attendancePolicy.debarmentThreshold,
        maxBacklogsWarning: policy.backlogPolicy.maxActiveBacklogsWarning,
        maxBacklogsProbation: policy.backlogPolicy.maxActiveBacklogsProbation,
        passingMarksThreshold: policy.gradingPolicy.passingMarksThreshold,
      },

      provenance: {
        isDemoData: false,
        evidenceGeneratedAt: new Date().toISOString(),
        dataSource: "VERIFIED_INSTITUTIONAL_STORE",
      },
    };
  }

  /**
   * Retrieves aggregated cohort evidence for general academic assistant queries.
   * Completely decoupled from direct MongoDB/Mongoose database access.
   */
  static async buildCohortGroundedEvidence(
    session: SessionUserPayload
  ): Promise<CohortGroundedEvidenceDTO> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to retrieve cohort evidence.");
      err.statusCode = 401;
      throw err;
    }

    const [statsResult, summaryResult] = await Promise.all([
      AnalyticsService.getDashboardStats({}, session),
      AnalyticsService.getAnalyticsSummary({}, session),
    ]);

    const stats = statsResult?.metrics || statsResult || {};
    const activeAcademicTerm = stats.activeAcademicTerm || "Active Academic Term";

    return {
      institutionName: session.institutionId === "inst-mitadt-pune" ? "MIT Art, Design and Technology University, Pune" : session.institutionId,
      reportingPeriod: activeAcademicTerm,
      userRole: session.role,
      departmentScope: session.department,
      totalMonitoredStudents: stats.totalStudents || 0,
      riskDistribution: {
        criticalRiskCount: stats.criticalRiskCount || 0,
        moderateRiskCount: stats.moderateRiskCount || 0,
        lowRiskCount: stats.lowRiskCount || 0,
        unassessedRiskCount: stats.unassessedRiskCount || 0,
      },
      academicMetrics: {
        cohortAverageAttendance: `${stats.averageAttendanceRate ?? 0}%`,
        cohortAverageGpa: `${stats.gpaAverage ?? 0} / 10.0`,
        avgLmsHoursPerWeek: `${stats.avgLmsHours ?? 0} hrs/wk`,
        chronicAbsenteeismCount: stats.chronicAbsenteeismCount || 0,
        institutionalAttendanceTarget: `${stats.institutionalAttendanceTarget ?? 75.0}%`,
      },
      interventionWorkload: {
        activeCases: stats.activeInterventionsCount || 0,
        overdueCases: stats.overdueInterventionsCount || 0,
      },
      disclaimer: "Data Source: Unified Domain Service Layer. Grounded evidence reflects verified student metrics and does not contain raw student PII.",
    };
  }
}
