import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { buildStudentQueryScope } from "@/lib/auth/rbac";
import { CanonicalRiskService } from "@/lib/risk-engine/canonical-risk-service";
import { invalidateTenantCache } from "@/lib/cache/tenant-cache";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import type { CourseRecordSummary } from "@/lib/risk-engine/types";

export const dynamic = "force-dynamic";

const batchAssessSchema = z.object({
  department: z.string().optional(),
  limit: z.coerce.number().min(1).max(2000).default(1000),
  page: z.coerce.number().min(1).default(1),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);

    if (!session || !session.institutionId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "Authentication required to run batch risk assessments." },
        { status: 401 }
      );
    }

    // Role authorization: Admin, Dept Head, or Faculty can run batch assessments
    if (
      session.role !== "SUPER_ADMIN" &&
      session.role !== "INSTITUTION_ADMIN" &&
      session.role !== "DEPARTMENT_HEAD" &&
      session.role !== "FACULTY_MEMBER" &&
      session.role !== "FACULTY_MENTOR"
    ) {
      return NextResponse.json(
        { error: "Forbidden", message: "Your role is not authorized to execute batch risk assessments." },
        { status: 403 }
      );
    }

    let body: unknown = {};
    try {
      const text = await req.text();
      if (text) body = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parseResult = batchAssessSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { department, limit, page } = parseResult.data;

    const instConfig = await SupabaseRepository.getInstitutionConfig(session.institutionId);
    const scopeFilter = buildStudentQueryScope(session, department);
    const studentResult = await SupabaseRepository.listStudents(
      { limit, page, department },
      scopeFilter
    );
    const students = (studentResult.data || []).filter((s: any) => s.status !== "WITHDRAWN");

    let criticalCount = 0;
    let moderateCount = 0;
    let lowCount = 0;
    const assessedStudents: Array<{ studentId: string; riskScore: number | null; riskLevel: string }> = [];

    for (const student of students) {
      const records = await SupabaseRepository.listAcademicRecords({
        institutionId: session.institutionId,
        studentId: student.studentId,
      });

      const coursesSummary: CourseRecordSummary[] = (records || []).map((r: any) => ({
        courseCode: r.courseCode,
        courseName: r.courseName,
        credits: r.credits,
        attendancePercentage: r.attendancePercentage,
        midtermScore: r.midtermScore,
        assignmentSubmissionRate: r.assignmentSubmissionRate,
        assignmentsCompleted: r.assignmentsCompleted,
        totalAssignments: r.totalAssignments,
        letterGrade: r.letterGrade,
        gradePoint: r.gradePoint,
        resultStatus: r.resultStatus,
      }));

      const result = CanonicalRiskService.evaluateStudent(
        student,
        coursesSummary,
        instConfig?.institutionPolicy,
        instConfig?.riskThresholds
      );

      if (result.riskClassification === "CRITICAL") criticalCount++;
      else if (result.riskClassification === "MODERATE") moderateCount++;
      else lowCount++;

      await SupabaseRepository.updateStudent(student.id || student.studentId, {
        currentRiskScore: result.riskScore,
        currentRiskLevel: result.riskClassification,
        lastAssessmentDate: new Date(result.assessedAt),
        isInsufficientData: result.isInsufficientData,
      });

      // Persist snapshot to risk_predictions table
      try {
        await SupabaseRepository.recordRiskPrediction({
          institutionId: session.institutionId,
          studentId: student.studentId,
          studentRef: student.id,
          classId: student.classId || null,
          targetType: "SEMESTER_FAILURE",
          targetSemester: student.semester || 1,
          predictedRiskScore: result.riskScore,
          riskLevel: result.riskClassification,
          confidenceScore: result.isInsufficientData ? 0.0 : 0.95,
          modelProvider: "DETERMINISTIC_RULE_ENGINE",
          modelName: "CanonicalRiskService",
          modelVersion: result.modelVersion || "rule-v2.0",
          explanation: result.explanation || "Batch risk assessment calculated.",
          contributingFactors: result.contributingFactors || [],
          recommendedInterventions: result.recommendedActions || [],
          assessedByRole: session.role,
          assessedByUserId: session.userId,
        });
      } catch (err) {
        // Non-fatal if risk prediction snapshot fails
        console.warn(`[Batch Risk Assessment] Failed to persist risk prediction for ${student.studentId}:`, err);
      }

      assessedStudents.push({
        studentId: student.studentId,
        riskScore: result.riskScore,
        riskLevel: result.riskClassification,
      });
    }

    invalidateTenantCache(session.institutionId);

    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "BATCH_RISK_ASSESSMENT_EXECUTED",
      resourceType: "BATCH_ASSESSMENT",
      details: {
        departmentFilter: department || "ALL",
        studentsProcessed: assessedStudents.length,
        criticalCount,
        moderateCount,
        lowCount,
      },
    });

    return NextResponse.json({
      success: true,
      isDemoData: false,
      processedCount: assessedStudents.length,
      totalMatching: studentResult.pagination?.total ?? assessedStudents.length,
      page,
      limit,
      resultsSummary: {
        criticalCount,
        moderateCount,
        lowCount,
      },
      assessedStudents,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Internal Server Error", message: err?.message || "Failed to execute batch risk assessment." },
      { status: 500 }
    );
  }
}
