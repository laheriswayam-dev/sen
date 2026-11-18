import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import {
  CloudflareAdvisorClient,
  isTranscriptGroundedFacultyQuestion,
  reconcileAcademicEvidence,
} from "@/lib/ai/cloudflare-advisor-client";
import { evaluateStudentBaseline } from "@/lib/ai-evaluation/evaluation-baseline";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { buildStudentQueryScope, canAccessStudent } from "@/lib/auth/rbac";
import { CanonicalRiskService } from "@/lib/risk-engine/canonical-risk-service";
import { DEFAULT_INSTITUTION_POLICY } from "@/lib/academic/institution-policy";
import type { StudentAdvisoryProfile } from "@/types/domain/student";

export const dynamic = "force-dynamic";

const AUTHORIZED_ADVISOR_ROLES: ReadonlySet<string> = new Set([
  "SUPER_ADMIN",
  "INSTITUTION_ADMIN",
  "DEPARTMENT_HEAD",
  "FACULTY_MEMBER",
  "FACULTY_MENTOR",
  "MENTOR",
]);

const requestSchema = z.object({
  studentId: z.string().trim().min(1, "Student ID is required"),
  facultyQuestion: z
    .string()
    .trim()
    .max(1000, "Faculty inquiry cannot exceed 1000 characters")
    .optional(),
  forceRefresh: z.boolean().optional(),
  mode: z.string().optional(),
  stream: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId || session.institutionId.trim().length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Valid authenticated user session with active institution scope required to access the AI Academic Advisor.",
        },
        { status: 401 }
      );
    }

    if (!AUTHORIZED_ADVISOR_ROLES.has(session.role)) {
      return NextResponse.json(
        {
          success: false,
          error: "FORBIDDEN",
          message: `Role "${session.role}" is not authorized to access the AI Academic Advisor. Only authorized faculty and administrative roles may access advisory intelligence.`,
        },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request payload." },
        { status: 400 }
      );
    }

    const parseResult = requestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation Error",
          details: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { studentId, facultyQuestion } = parseResult.data;

    // 1. Resolve student exclusively through Supabase
    let dbStudent: any = null;
    try {
      dbStudent = await SupabaseRepository.findStudentById(studentId, session.institutionId);
    } catch (err: any) {
      console.warn(`[Advisory] Supabase query for student '${studentId}' failed:`, err?.message);
      dbStudent = null;
    }

    // 2. Return HTTP 404 when requested student does not exist (Strictly zero synthetic fallback)
    if (!dbStudent) {
      return NextResponse.json(
        {
          success: false,
          error: "STUDENT_NOT_FOUND",
          message: `Student record '${studentId}' was not found in your institution.`,
        },
        { status: 404 }
      );
    }

    // 3. Enforce strict institution ownership
    if (
      session.role !== "SUPER_ADMIN" &&
      session.institutionId.toLowerCase() !== dbStudent.institutionId.toLowerCase()
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "FORBIDDEN_CROSS_INSTITUTION",
          message: `Cross-institution access denied. User institution "${session.institutionId}" is not authorized to access student records belonging to institution "${dbStudent.institutionId}".`,
        },
        { status: 403 }
      );
    }

    // 4. Enforce faculty class and HOD department scope via RBAC
    if (!canAccessStudent(session, dbStudent)) {
      return NextResponse.json(
        {
          success: false,
          error: "FORBIDDEN_STUDENT_ACCESS",
          message: `Access denied. You are not authorized to view academic advisory records for student '${studentId}' outside your assigned class or department.`,
        },
        { status: 403 }
      );
    }

    // 5. Concurrently retrieve academic records, interventions, attendance summary, and institution config
    const [academicRecords, existingInterventions, attendanceSummary, instConfig] = await Promise.all([
      SupabaseRepository.listAcademicRecords({
        institutionId: session.institutionId,
        studentId: dbStudent.studentId,
      }).catch((err: any) => {
        console.warn(`[Advisory] Academic records query failed for '${dbStudent.studentId}':`, err?.message);
        return [] as any[];
      }),
      SupabaseRepository.listInterventions({
        institutionId: session.institutionId,
        studentId: dbStudent.studentId,
      }).catch((err: any) => {
        console.warn(`[Advisory] Interventions query failed for '${dbStudent.studentId}':`, err?.message);
        return [] as any[];
      }),
      SupabaseRepository.getStudentAttendanceSummary(dbStudent.studentId).catch((err: any) => {
        console.warn(`[Advisory] Attendance summary query failed for '${dbStudent.studentId}':`, err?.message);
        return null;
      }),
      SupabaseRepository.getInstitutionConfig(session.institutionId).catch((err: any) => {
        console.warn(`[Advisory] Institution config query failed for '${session.institutionId}':`, err?.message);
        return null;
      }),
    ]);

    // Resolve institutional attendance target using configuration precedence:
    // institutionPolicy.attendancePolicy.minAttendanceRate -> riskThresholds.minAttendanceRate -> DEFAULT_INSTITUTION_POLICY.attendancePolicy.minAttendanceRate
    const rawTarget =
      instConfig?.institutionPolicy?.attendancePolicy?.minAttendanceRate ??
      instConfig?.riskThresholds?.minAttendanceRate ??
      DEFAULT_INSTITUTION_POLICY.attendancePolicy.minAttendanceRate;
    const numericTarget = typeof rawTarget === "number" && !Number.isNaN(rawTarget) && rawTarget > 0 ? rawTarget : 75.0;
    const institutionalAttendanceTarget =
      numericTarget < 1 ? Number((numericTarget * 100).toFixed(1)) : Number(numericTarget.toFixed(1));

    // Resolve attendance counts and percentage from attendance summary (with fallback to course records if populated)
    let totalLecturesAttended: number | null = null;
    let totalLecturesConducted: number | null = null;
    let totalLecturesMissed: number | null = null;
    let hasLectureCounts = false;

    if (
      attendanceSummary &&
      attendanceSummary.hasRecordedAttendance &&
      typeof attendanceSummary.totalConducted === "number" &&
      attendanceSummary.totalConducted > 0 &&
      typeof attendanceSummary.totalAttended === "number"
    ) {
      totalLecturesAttended = attendanceSummary.totalAttended;
      totalLecturesConducted = attendanceSummary.totalConducted;
      totalLecturesMissed = Math.max(0, totalLecturesConducted - totalLecturesAttended);
      hasLectureCounts = true;
    } else {
      let recAttended = 0;
      let recConducted = 0;
      for (const r of academicRecords) {
        if (
          typeof r.lecturesAttended === "number" &&
          typeof r.lecturesConducted === "number" &&
          r.lecturesConducted > 0
        ) {
          recAttended += r.lecturesAttended;
          recConducted += r.lecturesConducted;
          hasLectureCounts = true;
        }
      }
      if (hasLectureCounts) {
        totalLecturesAttended = recAttended;
        totalLecturesConducted = recConducted;
        totalLecturesMissed = Math.max(0, recConducted - recAttended);
      }
    }

    const summaryAttendancePercentage =
      attendanceSummary?.hasRecordedAttendance && attendanceSummary.attendancePercentage !== null && attendanceSummary.attendancePercentage !== undefined
        ? Number(attendanceSummary.attendancePercentage.toFixed(1))
        : hasLectureCounts && totalLecturesConducted !== null && totalLecturesConducted > 0 && totalLecturesAttended !== null
        ? Number(((totalLecturesAttended / totalLecturesConducted) * 100).toFixed(1))
        : null;

    const calculatedAttendanceRate = summaryAttendancePercentage ?? (dbStudent.attendanceRate ?? null);

    // Check for any discrepancy between live finalized attendance summary and stored student snapshot used by rule-v2.0
    let attendanceDiscrepancyNote: string | null = null;
    if (
      summaryAttendancePercentage !== null &&
      dbStudent.attendanceRate !== null &&
      dbStudent.attendanceRate !== undefined &&
      Math.abs(Number(dbStudent.attendanceRate) - summaryAttendancePercentage) >= 0.1
    ) {
      attendanceDiscrepancyNote = `Live finalized attendance register summary is ${summaryAttendancePercentage.toFixed(1)}% (${totalLecturesAttended}/${totalLecturesConducted} lectures), whereas the stored profile snapshot evaluated by rule-v2.0 is ${Number(dbStudent.attendanceRate).toFixed(1)}%. Official rule-v2.0 risk score remains unmodified.`;
    }

    const subjectAttMap = new Map(
      (attendanceSummary?.subjectBreakdown || []).map((s) => [String(s.courseCode || "").trim().toUpperCase(), s])
    );

    // Evaluate Canonical Rule-v2.0 Risk Assessment Breakdown (Read-Only, never modifies official score)
    let canonicalAssessment: any = null;
    try {
      canonicalAssessment = CanonicalRiskService.evaluateStudent(dbStudent, academicRecords);
    } catch (riskErr) {
      console.warn("[Advisory] Canonical risk evaluation error:", riskErr);
    }

    const distinctSemesters = new Set(
      academicRecords.map((r: any) => r.semester || r.academicTerm).filter(Boolean)
    );

    // 6. Map genuine Supabase student into advisory model
    const studentDto: StudentAdvisoryProfile = {
      id: dbStudent.id || dbStudent.studentId,
      token: `STU-${dbStudent.studentId}`,
      displayName: `${dbStudent.firstName} ${dbStudent.lastName}`,
      archetypeLabel: `${dbStudent.department || "Academic"} Student`,
      institutionId: dbStudent.institutionId,
      department: dbStudent.department || "Computer Science",
      program: dbStudent.programName || `${dbStudent.department || "Academic"} Program`,
      semester: dbStudent.semester || 1,
      academicYear: `Year ${dbStudent.studyYear || 1}`,
      division: dbStudent.section || dbStudent.division || "A",
      currentSgpa: dbStudent.currentSgpa ?? null,
      currentCgpa: dbStudent.currentCgpa ?? dbStudent.currentGpa ?? null,
      activeBacklogsCount: dbStudent.activeBacklogsCount ?? 0,
      totalCreditsEarned: dbStudent.totalCreditsEarned ?? null,
      totalCreditsRegistered: dbStudent.totalCreditsRegistered ?? null,
      attendanceRate: calculatedAttendanceRate,
      assignmentSubmissionRate: dbStudent.assignmentSubmissionRate ?? null,
      lmsActivityHoursPerWeek: dbStudent.lmsActivityHoursPerWeek ?? null,
      currentRiskScore: canonicalAssessment?.riskScore ?? dbStudent.currentRiskScore ?? null,
      currentRiskLevel: canonicalAssessment?.riskClassification ?? dbStudent.currentRiskLevel ?? null,
      totalLecturesAttended: hasLectureCounts ? totalLecturesAttended : null,
      totalLecturesConducted: hasLectureCounts ? totalLecturesConducted : null,
      totalLecturesMissed: hasLectureCounts ? totalLecturesMissed : null,
      institutionalAttendanceTarget,
      attendanceDiscrepancyNote,
      riskFactors: (canonicalAssessment?.contributingFactors || []).map((f: any) => ({
        factor: f.factor,
        category: f.category,
        impact: f.impact,
        score: typeof f.pointsContributed === "number" ? f.pointsContributed : (f.score ?? 0),
        pointsContributed: typeof f.pointsContributed === "number" ? f.pointsContributed : (f.score ?? 0),
        description: f.details || f.description || "",
        details: f.details || f.description || "",
      })),
      previousInterventions: existingInterventions.map((i: any) => ({
        id: i.id,
        title: i.title,
        type: i.interventionType,
        status: i.status,
        priority: i.priority,
        outcome: i.outcome || null,
        createdAt: i.createdAt,
      })),
      courseRecords: academicRecords.map((r: any) => {
        const subjAtt = subjectAttMap.get(String(r.courseCode || "").trim().toUpperCase());
        return {
          courseCode: r.courseCode,
          courseName: r.courseName,
          credits: r.credits || 3,
          creditsEarned: r.creditsEarned ?? undefined,
          grade: r.letterGrade || r.grade || "P",
          gradePoint: r.gradePoint ?? 7,
          resultStatus: r.resultStatus || ((r.letterGrade === "F" || r.grade === "F") ? "FAIL" : "PASS"),
          isBacklog: r.isBacklog ?? (r.resultStatus === "FAIL" || r.letterGrade === "F"),
          attemptNumber: r.attemptNumber ?? 1,
          reExamStatus: r.reExamStatus ?? undefined,
          semester: r.semester ?? dbStudent.semester ?? 1,
          academicTerm: r.academicTerm ?? undefined,
          attendancePercentage: r.attendancePercentage ?? subjAtt?.percentage ?? null,
          lecturesAttended: r.lecturesAttended ?? subjAtt?.attended ?? null,
          lecturesConducted: r.lecturesConducted ?? subjAtt?.conducted ?? null,
          midtermScore: r.midtermScore ?? null,
          endSemScore: r.endSemScore ?? null,
          practicalScore: r.practicalScore ?? null,
        };
      }),
      missingIndicators: [
        ...(dbStudent.currentSgpa === null || dbStudent.currentSgpa === undefined ? ["SGPA_UNRECORDED"] : []),
        ...(dbStudent.currentCgpa === null || dbStudent.currentCgpa === undefined ? ["CGPA_UNRECORDED"] : []),
        ...(calculatedAttendanceRate === null || calculatedAttendanceRate === undefined ? ["ATTENDANCE_UNRECORDED"] : []),
        ...(dbStudent.assignmentSubmissionRate === null || dbStudent.assignmentSubmissionRate === undefined ? ["ASSIGNMENTS_UNRECORDED"] : []),
        ...(dbStudent.lmsActivityHoursPerWeek === null || dbStudent.lmsActivityHoursPerWeek === undefined ? ["LMS_UNRECORDED"] : []),
      ],
      simulationNotes: "Genuine Supabase academic student profile evaluated.",
      hasLongitudinalHistory: distinctSemesters.size > 1,
      applicableRegulations: "UGC_CBCS_2020",
    };

    const reconciledAcademic = reconcileAcademicEvidence(studentDto);
    studentDto.courseRecords = reconciledAcademic.reconciledCourses;
    studentDto.activeBacklogsCount = reconciledAcademic.officialActiveBacklogsCount;
    studentDto.hasLongitudinalHistory = reconciledAcademic.hasMultiSemesterHistory;

    // 7. Evaluate Deterministic Research Baseline
    const baseline = evaluateStudentBaseline({
      studentRef: studentDto.token || studentDto.id,
      currentSgpa: studentDto.currentSgpa,
      currentCgpa: studentDto.currentCgpa,
      activeBacklogsCount: studentDto.activeBacklogsCount,
      department: studentDto.department,
      semester: studentDto.semester,
      academicYear: studentDto.academicYear,
    });

    // 8. Handle Streaming Request (Server-Sent Events)
    if (parseResult.data.stream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const sendEvent = (event: string, data: any) => {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
          };

          sendEvent("stage", { stage: "GATHERING_EVIDENCE", message: "Academic records and attendance evidence gathered." });
          sendEvent("stage", { stage: "RETRIEVING_KNOWLEDGE", message: "Retrieving relevant course knowledge from library..." });
          sendEvent("stage", { stage: "ANALYZING_PERFORMANCE", message: "Analyzing student performance with Gemma 4..." });

          try {
            const advisory = await CloudflareAdvisorClient.generateAcademicAdvisory({
              student: studentDto,
              baseline,
              facultyQuestion,
              forceRefresh: parseResult.data.forceRefresh,
              allowTranscriptInferenceWithoutRag:
                !facultyQuestion || isTranscriptGroundedFacultyQuestion(facultyQuestion, studentDto),
              stream: true,
              onToken: (token) => {
                sendEvent("token", { delta: token });
              },
            });

            sendEvent("stage", { stage: "VALIDATING_REPORT", message: "Validating final academic report against 11 evidence criteria..." });

            // Record Immutable Audit Log
            try {
              await SupabaseRepository.recordAuditLog({
                institutionId: session.institutionId,
                actorId: session.userId,
                actorEmail: session.email,
                actorRole: session.role,
                action: "AI_RISK_EXPLAINED",
                resourceType: "RISK_PREDICTION",
                resourceId: studentDto.id,
                details: {
                  studentToken: studentDto.token,
                  studentId: dbStudent.studentId,
                  model: advisory.model,
                  latencyMs: advisory.latencyMs,
                  success: advisory.success,
                  neuronsUsed: advisory.neuronsUsed,
                  hasFacultyQuestion: Boolean(facultyQuestion),
                  isEvidenceConstrained: true,
                  isInsufficientEvidence: Boolean(advisory.isInsufficientEvidence),
                  isGenuineStudent: true,
                },
              });
            } catch (auditErr) {
              console.warn("Audit logging non-fatal failure:", auditErr);
            }

            if (!advisory.success) {
              sendEvent("error", {
                code: advisory.error?.code || "PROVIDER_ERROR",
                message: advisory.error?.message || "Failed to generate AI advisory.",
                retryAfterSeconds: advisory.error?.retryAfterSeconds,
                quotaExhausted: advisory.error?.quotaExhausted,
              });
            } else {
              sendEvent("complete", {
                success: true,
                isSimulatedDemo: false,
                isEvidenceConstrained: true,
                student: studentDto,
                baseline,
                advisory,
              });
            }
          } catch (streamErr: any) {
            sendEvent("error", {
              code: "STREAM_ERROR",
              message: streamErr?.message || "An error occurred during advisory synthesis.",
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    // 9. Standard Non-Streaming Execution (Direct Call)
    const advisory = await CloudflareAdvisorClient.generateAcademicAdvisory({
      student: studentDto,
      baseline,
      facultyQuestion,
      forceRefresh: parseResult.data.forceRefresh,
      allowTranscriptInferenceWithoutRag:
        !facultyQuestion || isTranscriptGroundedFacultyQuestion(facultyQuestion, studentDto),
    });

    // 9. Record Immutable Audit Log via SupabaseRepository
    try {
      await SupabaseRepository.recordAuditLog({
        institutionId: session.institutionId,
        actorId: session.userId,
        actorEmail: session.email,
        actorRole: session.role,
        action: "AI_RISK_EXPLAINED",
        resourceType: "RISK_PREDICTION",
        resourceId: studentDto.id,
        details: {
          studentToken: studentDto.token,
          studentId: dbStudent.studentId,
          model: advisory.model,
          latencyMs: advisory.latencyMs,
          success: advisory.success,
          neuronsUsed: advisory.neuronsUsed,
          hasFacultyQuestion: Boolean(facultyQuestion),
          isEvidenceConstrained: true,
          isInsufficientEvidence: Boolean(advisory.isInsufficientEvidence),
          isGenuineStudent: true,
        },
      });
    } catch (auditErr) {
      console.warn("Audit logging non-fatal failure:", auditErr);
    }

    if (!advisory.success) {
      const status =
        advisory.error?.code === "AUTH_FAILED"
          ? 401
          : advisory.error?.code === "RATE_LIMITED"
          ? 429
          : advisory.error?.code === "TIMEOUT"
          ? 504
          : advisory.error?.code === "VALIDATION_FAILED"
          ? 422
          : 502;

      return NextResponse.json(
        {
          success: false,
          error: advisory.error?.code,
          message: advisory.error?.message,
          retryAfterSeconds: advisory.error?.retryAfterSeconds,
          quotaExhausted: advisory.error?.quotaExhausted,
          isSimulatedDemo: false,
          isEvidenceConstrained: true,
          student: studentDto,
          baseline,
        },
        { status }
      );
    }

    return NextResponse.json({
      success: true,
      isSimulatedDemo: false,
      isEvidenceConstrained: true,
      student: studentDto,
      baseline,
      advisory,
    });
  } catch (err: any) {
    console.error("Unhandled error in /api/ai/advisory:", err);
    return NextResponse.json(
      {
        success: false,
        error: "SERVER_ERROR",
        message: err.message || "An unexpected error occurred during advisory generation.",
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId || session.institutionId.trim().length === 0) {
      return NextResponse.json(
        { error: "UNAUTHORIZED", message: "Valid authenticated user session with active institution scope required." },
        { status: 401 }
      );
    }

    if (!AUTHORIZED_ADVISOR_ROLES.has(session.role)) {
      return NextResponse.json(
        {
          error: "FORBIDDEN",
          message: `Role "${session.role}" is not authorized to access the AI Academic Advisor.`,
        },
        { status: 403 }
      );
    }

    const isConfigured = CloudflareAdvisorClient.isConfigured();

    // Query genuine students exclusively from Supabase
    let availableProfiles: any[] = [];
    try {
      const scope = buildStudentQueryScope(session);
      const studentResult = await SupabaseRepository.listStudents({ limit: 50 }, scope);
      availableProfiles = (studentResult.data || []).map((s: any) => ({
        id: s.id,
        token: `STU-${s.studentId}`,
        studentId: s.studentId,
        displayName: `${s.firstName} ${s.lastName}`,
        department: s.department,
        semester: s.semester,
        currentSgpa: s.currentSgpa ?? null,
        currentCgpa: s.currentCgpa ?? s.currentGpa ?? null,
        activeBacklogsCount: s.activeBacklogsCount ?? 0,
        totalCreditsEarned: s.totalCreditsEarned ?? null,
        totalCreditsRegistered: s.totalCreditsRegistered ?? null,
        attendanceRate: s.attendanceRate ?? null,
        assignmentSubmissionRate: s.assignmentSubmissionRate ?? null,
        lmsActivityHoursPerWeek: s.lmsActivityHoursPerWeek ?? null,
        currentRiskScore: s.currentRiskScore ?? null,
        currentRiskLevel: s.currentRiskLevel ?? null,
        missingIndicators: [
          ...(s.currentSgpa === null || s.currentSgpa === undefined ? ["SGPA_UNRECORDED"] : []),
          ...(s.currentCgpa === null || s.currentCgpa === undefined ? ["CGPA_UNRECORDED"] : []),
          ...(s.attendanceRate === null || s.attendanceRate === undefined ? ["ATTENDANCE_UNRECORDED"] : []),
          ...(s.assignmentSubmissionRate === null || s.assignmentSubmissionRate === undefined ? ["ASSIGNMENTS_UNRECORDED"] : []),
          ...(s.lmsActivityHoursPerWeek === null || s.lmsActivityHoursPerWeek === undefined ? ["LMS_UNRECORDED"] : []),
        ],
        applicableRegulations: "UGC_CBCS_2020",
      }));
    } catch {
      // If query fails, return empty list without synthetic fallback
      availableProfiles = [];
    }

    return NextResponse.json({
      success: true,
      isSimulatedDemo: false,
      isEvidenceConstrained: true,
      provider: "Cloudflare Workers AI",
      model: process.env.CLOUDFLARE_AI_MODEL || "@cf/google/gemma-4-26b-a4b-it",
      isConfigured,
      processSafeguards: {
        maxCallsPerMinute: 15,
        maxCallsPerDay: 50,
        workerFreeNeuronAllowanceDaily: 10_000,
        scope: "per-process in-memory safeguard",
      },
      availableProfiles,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "SERVER_ERROR", message: err?.message || "Failed to retrieve advisory profiles." },
      { status: 500 }
    );
  }
}
