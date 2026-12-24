import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { canAccessStudent } from "@/lib/auth/rbac";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { predictStudentFailureProbability } from "@/lib/ml-engine/predictor";
import type { MLPredictionInput } from "@/lib/ml-engine/types";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId) {
      return NextResponse.json(
        { message: "Authentication required to generate ML prediction." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const student = await SupabaseRepository.findStudentById(id, session.institutionId);

    if (!student) {
      return NextResponse.json(
        { message: "Student record not found." },
        { status: 404 }
      );
    }

    if (!canAccessStudent(session, student)) {
      return NextResponse.json(
        { message: "You are not authorized to view ML predictions for this student." },
        { status: 403 }
      );
    }

    const mlInput: MLPredictionInput = {
      studentId: student.studentId || student.id,
      currentCgpa: student.currentCgpa ?? student.currentGpa ?? student.gpa ?? null,
      currentGpa: student.currentGpa ?? student.currentCgpa ?? student.gpa ?? null,
      currentSgpa: student.currentSgpa ?? null,
      attendanceRate: student.attendanceRate ?? null,
      subjectInternalMarks: student.subjectInternalMarks ?? null,
      midtermMarks: student.midtermMarks ?? null,
      assignmentSubmissionRate: student.assignmentSubmissionRate ?? null,
      lmsActivityHoursPerWeek: student.lmsActivityHoursPerWeek ?? null,
      semester: student.semester ?? null,
      activeBacklogsCount: student.activeBacklogsCount ?? student.courseFailuresCount ?? ((student.currentCgpa ?? student.currentGpa ?? 10) < 5.0 ? 1 : 0),
      courseFailuresCount: student.activeBacklogsCount ?? student.courseFailuresCount ?? ((student.currentCgpa ?? student.currentGpa ?? 10) < 5.0 ? 1 : 0),
      cgpaDropFlag: student.cgpaDropFlag ?? student.gpaDropFlag ?? 0,
      gpaDropFlag: student.gpaDropFlag ?? student.cgpaDropFlag ?? 0,
    };

    const prediction = predictStudentFailureProbability(mlInput);

    // Audit logging via SupabaseRepository
    await SupabaseRepository.recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "ML_PREDICTION_GENERATED",
      resourceType: "RISK_PREDICTION",
      resourceId: student.studentId || student.id,
      details: {
        studentId: student.studentId || student.id,
        modelVersion: prediction.modelVersion,
        estimatedProbability: prediction.estimatedProbability,
        predictedClass: prediction.predictedClass,
      },
    });

    return NextResponse.json({
      success: true,
      prediction,
      isOperational: false,
      datasetProvenance: "GENUINE_SUPABASE_INFERENCE",
      notice: "Phase 6 ML Evaluation: ML predictions are research prototypes and NOT validated for unilateral automated academic decisions. Operational early warning is governed by deterministic rules and requires authorized faculty review.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { message: "Failed to generate ML prediction.", error: err?.message },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return GET(req, { params });
}
