import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { canAccessStudent } from "@/lib/auth/rbac";
import { recordAuditLog } from "@/lib/auth/audit";
import { CanonicalRiskService } from "@/lib/risk-engine/canonical-risk-service";
import { invalidateTenantCache } from "@/lib/cache/tenant-cache";
import type { CourseRecordSummary } from "@/lib/risk-engine/types";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

/**
 * GET /api/students/[id]/risk
 * Retrieves latest canonical risk assessment and historical assessments for authorized student.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(req);

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to view student risk assessments." },
      { status: 401 }
    );
  }

  const { id } = await params;

  try {
    const student = await SupabaseRepository.findStudentById(id, session.institutionId);
    if (!student) {
      return NextResponse.json(
        { error: "Not Found", message: `Student '${id}' not found in your institution.` },
        { status: 404 }
      );
    }

    if (!canAccessStudent(session, student)) {
      return NextResponse.json(
        { error: "Forbidden", message: "You are not authorized to access this student's risk assessment." },
        { status: 403 }
      );
    }

    const academicRecords = await SupabaseRepository.listAcademicRecords({
      institutionId: session.institutionId,
      studentId: student.studentId,
    });

    const coursesSummary: CourseRecordSummary[] = academicRecords.map((r: any) => ({
      courseCode: r.courseCode,
      courseName: r.courseName,
      credits: r.credits,
      attendancePercentage: r.attendancePercentage,
      midtermScore: r.midtermScore,
      endSemScore: r.endSemScore,
      totalMarks: r.totalMarks,
      letterGrade: r.letterGrade,
      gradePoint: r.gradePoint,
      resultStatus: r.resultStatus,
      isBacklog: r.isBacklog,
      attemptNumber: r.attemptNumber,
      reExamStatus: r.reExamStatus,
      assignmentSubmissionRate: r.assignmentSubmissionRate,
      assignmentsCompleted: r.assignmentsCompleted,
      totalAssignments: r.totalAssignments,
    }));

    const instConfig = await SupabaseRepository.getInstitutionConfig(session.institutionId);
    const assessment = CanonicalRiskService.evaluateStudent(
      student,
      coursesSummary,
      instConfig?.institutionPolicy,
      instConfig?.riskThresholds
    );

    // Reconcile and synchronize stale stored risk fields in Supabase if inconsistent
    if (
      student.currentRiskScore !== assessment.riskScore ||
      student.currentRiskLevel !== assessment.riskClassification
    ) {
      await SupabaseRepository.updateStudent(
        student.studentId || student.id,
        {
          currentRiskScore: assessment.riskScore,
          currentRiskLevel: assessment.riskClassification,
          lastAssessmentDate: new Date(assessment.assessedAt),
          isInsufficientData: assessment.isInsufficientData,
        },
        session.institutionId
      ).catch((syncErr) => {
        console.warn(`[RiskSync] Auto-synchronization notice for ${student.studentId}:`, syncErr?.message);
      });
      invalidateTenantCache(session.institutionId);
    }

    // Retrieve historical predictions from Supabase append-only table
    const history = await SupabaseRepository.getStudentRiskHistory(
      student.studentId,
      session.institutionId
    ).catch(() => []);

    return NextResponse.json({
      isDemoData: false,
      assessment,
      history,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to retrieve student risk assessment." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/students/[id]/risk
 * Explicitly triggers risk recalculation and stores an append-only snapshot in risk_predictions.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to trigger risk assessment." },
      { status: 401 }
    );
  }

  const { id } = await params;

  try {
    const student = await SupabaseRepository.findStudentById(id, session.institutionId);
    if (!student) {
      return NextResponse.json(
        { error: "Not Found", message: `Student '${id}' not found in your institution.` },
        { status: 404 }
      );
    }

    if (!canAccessStudent(session, student)) {
      return NextResponse.json(
        { error: "Forbidden", message: "You are not authorized to assess this student's risk." },
        { status: 403 }
      );
    }

    const academicRecords = await SupabaseRepository.listAcademicRecords({
      institutionId: session.institutionId,
      studentId: student.studentId,
    });

    const coursesSummary: CourseRecordSummary[] = academicRecords.map((r: any) => ({
      courseCode: r.courseCode,
      courseName: r.courseName,
      credits: r.credits,
      attendancePercentage: r.attendancePercentage,
      midtermScore: r.midtermScore,
      endSemScore: r.endSemScore,
      totalMarks: r.totalMarks,
      letterGrade: r.letterGrade,
      gradePoint: r.gradePoint,
      resultStatus: r.resultStatus,
      isBacklog: r.isBacklog,
      attemptNumber: r.attemptNumber,
      reExamStatus: r.reExamStatus,
      assignmentSubmissionRate: r.assignmentSubmissionRate,
      assignmentsCompleted: r.assignmentsCompleted,
      totalAssignments: r.totalAssignments,
    }));

    const instConfig = await SupabaseRepository.getInstitutionConfig(session.institutionId);
    const assessment = CanonicalRiskService.evaluateStudent(
      student,
      coursesSummary,
      instConfig?.institutionPolicy,
      instConfig?.riskThresholds
    );

    // Save append-only risk prediction to Supabase
    await SupabaseRepository.recordRiskPrediction({
      institutionId: session.institutionId,
      studentId: student.studentId,
      studentRef: student.id,
      classId: student.classId || null,
      targetType: "SEMESTER_FAILURE",
      targetSemester: student.semester || 1,
      predictedRiskScore: assessment.riskScore,
      riskLevel: assessment.riskClassification,
      confidenceScore: assessment.isInsufficientData ? 0.0 : 0.95,
      modelProvider: "DETERMINISTIC_RULE_ENGINE",
      modelName: "CanonicalRiskService",
      modelVersion: assessment.modelVersion || "rule-v2.0",
      explanation: assessment.explanation || "Deterministic rule evaluation completed",
      contributingFactors: assessment.contributingFactors || [],
      recommendedInterventions: assessment.recommendedActions || [],
      assessedByRole: session.role,
      assessedByUserId: session.userId,
    });

    // Update current risk status on student record
    await SupabaseRepository.updateStudent(
      student.studentId || student.id,
      {
        currentRiskScore: assessment.riskScore,
        currentRiskLevel: assessment.riskClassification,
        lastAssessmentDate: new Date(assessment.assessedAt),
        isInsufficientData: assessment.isInsufficientData,
      },
      session.institutionId
    );

    invalidateTenantCache(session.institutionId);

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "RISK_ASSESSMENT_COMPLETED",
      resourceType: "RISK_PREDICTION",
      resourceId: student.studentId,
      details: {
        studentId: student.studentId,
        riskScore: assessment.riskScore,
        riskClassification: assessment.riskClassification,
      },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      assessment,
      message: "Student risk assessment evaluated and saved successfully.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Assessment failed", message: err?.message || "Failed to evaluate risk." },
      { status: 500 }
    );
  }
}
