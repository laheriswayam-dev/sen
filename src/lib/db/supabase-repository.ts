/**
 * EDU-INSIGHT — Supabase Repository & Data Mapper
 *
 * Implements persistent CRUD operations against Supabase PostgreSQL via HTTPS.
 * Maps between PostgreSQL snake_case columns and Next.js domain camelCase models.
 * Completely covers all 13 PostgreSQL tables from initial schema and A4 migration.
 */

import { getSupabaseClient } from "./supabase";

// Pure Domain Types (Decoupled from Mongoose/MongoDB)
import type {
  IUser,
  UserRole,
  UserStatus,
  IClass,
  IStudent,
  StudentStatus,
  AcademicStanding,
  IAcademicRecord,
  IIntervention,
  IFollowUpEntry,
  RiskLevel,
  ProvenanceState,
  IAssessment,
  IStudentAssessmentScore,
  IAssessmentSummary,
  DetailedAssessmentType,
  SubmissionStatus,
  IAcademicPerformanceSnapshot,
  SnapshotCheckpoint,
  SnapshotOutcomeStatus,
  ISnapshotOutcomeAttachment,
  IRiskPrediction,
  IAuditLog,
  IInstitutionERPConfig,
  IERPSyncLog,
  ERPProviderType,
  IAttendanceSession,
  IAttendanceRecord,
  IStudentAttendanceSummary,
  IClassAttendanceSummary,
  AttendanceStatus,
  AttendanceSessionStatus,
  IFacultyProfile,
  IAssignment,
  IAssignmentSubmission,
  ISubmissionVersion,
  IAssignmentGrade,
  IAssignmentAnalyticsSummary,
  AssignmentStatus,
  AssignmentSubmissionStatus,
  AssignmentType,
  IAttachment,
  IRubricCriterion,
} from "@/types/domain";

import {
  computeDepartmentBreakdown,
  computeClassesBreakdown,
  computeFacultyViewData,
  computeMentorViewData,
} from "@/lib/academic/analytics-breakdown";
import {
  findPartialTokenSuggestions,
  getDatabaseDepartmentAliases,
  isCanonicalDepartmentMatch,
  normalizeSearchText,
  normalizeSearchTokens,
  resolveCanonicalDepartmentCode,
  resolveCanonicalDepartmentName,
  scoreStudentSearchMatch,
} from "@/lib/search/search-normalizer";
import { CanonicalRiskService } from "@/lib/risk-engine/canonical-risk-service";
import { resolveCourseCatalogEntry } from "@/lib/academic/course-titles-catalog";

function expandClassIdVariants(classId: string): string[] {
  const clean = classId.trim();
  const variants = new Set<string>([clean, clean.toLowerCase()]);
  variants.add(clean.toLowerCase().replace(/-btech-/g, "-"));
  variants.add(clean.toLowerCase().replace(/-entc-/g, "-ece-"));
  variants.add(clean.toLowerCase().replace(/-btech-/g, "-").replace(/-entc-/g, "-ece-"));

  // Also support short class codes like "CSE-FY-1" or "ENTC-SY-2"
  const shortMatch = clean.match(/^([A-Za-z]+)[-\s]+(FY|SY|TY|LY)[-\s]+([12AB])$/i);
  if (shortMatch) {
    const deptCode = resolveCanonicalDepartmentCode(shortMatch[1]) || shortMatch[1].toUpperCase();
    const dbDeptSlug = deptCode === "ENTC" ? "ece" : deptCode.toLowerCase();
    const yr = shortMatch[2].toLowerCase();
    const div = shortMatch[3].toUpperCase() === "A" ? "1" : shortMatch[3].toUpperCase() === "B" ? "2" : shortMatch[3];
    variants.add(`cls-inst-mitadt-pune-${dbDeptSlug}-${yr}-${div}`);
    variants.add(`cls-inst-mitadt-pune-btech-${dbDeptSlug}-${yr}-${div}`);
  }
  return Array.from(variants);
}

// ============================================================================
// 1. DATA MAPPERS (snake_case <-> camelCase)
// ============================================================================

export function mapUserFromDb(row: any): any {
  if (!row) return null;
  const canonicalDept = row.department
    ? resolveCanonicalDepartmentName(row.department)
    : row.department;
  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    name: row.name ? String(row.name).replace(/\s+/g, " ").trim() : row.name,
    email: row.email ? String(row.email).toLowerCase().trim() : row.email,
    role: row.role as UserRole,
    department: canonicalDept,
    originalDepartment: row.department,
    assignedClassId: row.assigned_class_id,
    assignedDivision: row.assigned_division,
    assignedAcademicYear: row.assigned_academic_year,
    assignedProgram: row.assigned_program,
    passwordHash: row.password_hash,
    status: row.status as UserStatus,
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at) : undefined,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function mapClassFromDb(row: any): any {
  if (!row) return null;
  const canonicalDept = row.department
    ? resolveCanonicalDepartmentName(row.department)
    : row.department;
  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    classCode: row.class_code,
    name: row.name,
    department: canonicalDept,
    originalDepartment: row.department,
    departmentCode: row.department_code,
    programCode: row.program_code,
    programName: row.program_name,
    academicYear: row.academic_year,
    division: row.division,
    studyYear: row.study_year !== null && row.study_year !== undefined ? Number(row.study_year) : undefined,
    section: row.section,
    capacity: row.capacity !== null && row.capacity !== undefined ? Number(row.capacity) : 40,
    status: row.status || "ACTIVE",
    primaryTeacherId: row.primary_teacher_id,
    primaryTeacherName: row.primary_teacher_name,
    primaryTeacherEmail: row.primary_teacher_email,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function mapStudentFromDb(row: any): any {
  if (!row) return null;
  const firstName = row.first_name ? String(row.first_name).replace(/\s+/g, " ").trim() : "";
  const lastName = row.last_name ? String(row.last_name).replace(/\s+/g, " ").trim() : "";
  const canonicalDept = row.department
    ? resolveCanonicalDepartmentName(row.department)
    : row.department;
  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    studentId: row.student_id ? String(row.student_id).trim().toUpperCase() : row.student_id,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`.replace(/\s+/g, " ").trim(),
    email: row.email ? String(row.email).toLowerCase().trim() : row.email,
    department: canonicalDept,
    originalDepartment: row.department,
    departmentCode: row.department_code,
    cohort: row.cohort,
    semester: Number(row.semester),
    studyYear: row.study_year !== null && row.study_year !== undefined ? Number(row.study_year) : undefined,
    section: row.section,
    classRef: row.class_ref,
    status: row.status as StudentStatus,
    currentSgpa: row.current_sgpa !== null && row.current_sgpa !== undefined ? Number(row.current_sgpa) : null,
    currentCgpa: row.current_cgpa !== null && row.current_cgpa !== undefined ? Number(row.current_cgpa) : null,
    currentGpa: row.current_gpa !== null && row.current_gpa !== undefined ? Number(row.current_gpa) : null,
    legacyGpa4Scale: row.legacy_gpa_4_scale !== null && row.legacy_gpa_4_scale !== undefined ? Number(row.legacy_gpa_4_scale) : null,
    totalCreditsEarned: Number(row.total_credits_earned || 0),
    totalCreditsRegistered: Number(row.total_credits_registered || 0),
    academicStanding: row.academic_standing as AcademicStanding,
    activeBacklogsCount: Number(row.active_backlogs_count || 0),
    activeBacklogs: Number(row.active_backlogs_count || 0),
    gpaScaleVersion: row.gpa_scale_version,
    attendanceRate: row.attendance_rate !== null && row.attendance_rate !== undefined ? Number(row.attendance_rate) : null,
    assignmentSubmissionRate: row.assignment_submission_rate !== null && row.assignment_submission_rate !== undefined ? Number(row.assignment_submission_rate) : null,
    lmsActivityHoursPerWeek: row.lms_activity_hours_per_week !== null && row.lms_activity_hours_per_week !== undefined ? Number(row.lms_activity_hours_per_week) : null,
    ...(() => {
      const canonical = CanonicalRiskService.resolveCanonicalRisk({
        studentId: row.student_id,
        currentRiskScore: row.current_risk_score,
        currentRiskLevel: row.current_risk_level,
        currentCgpa: row.current_cgpa,
        current_cgpa: row.current_cgpa,
        currentGpa: row.current_gpa,
        current_gpa: row.current_gpa,
        attendanceRate: row.attendance_rate,
        attendance_rate: row.attendance_rate,
        activeBacklogsCount: row.active_backlogs_count,
        active_backlogs_count: row.active_backlogs_count,
        semester: row.semester,
        lastAssessmentDate: row.last_assessment_date,
        isInsufficientData: row.is_insufficient_data,
      });
      return {
        currentRiskLevel: canonical.riskClassification,
        currentRiskScore: canonical.riskScore,
        riskLevel: canonical.riskClassification,
        riskScore: canonical.riskScore,
        riskClassification: canonical.riskClassification,
        riskModelVersion: canonical.modelVersion,
        isInsufficientData: canonical.isInsufficientData,
      };
    })(),
    assignedMentorId: row.assigned_mentor_id,
    assignedMentorName: row.assigned_mentor_name,
    assignedMentorEmail: row.assigned_mentor_email,
    academicYear: row.academic_year,
    division: row.division,
    classId: row.class_id,
    specialization: row.specialization,
    program: row.program,
    sourceSystem: row.source_system,
    provenanceState: (row.provenance_state as ProvenanceState) || "LIVE_OPERATIONAL",
    externalSourceId: row.external_source_id,
    lastAssessmentDate: row.last_assessment_date ? new Date(row.last_assessment_date) : undefined,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function mapAcademicRecordFromDb(row: any): any {
  if (!row) return null;
  const catalogEntry = resolveCourseCatalogEntry(row.course_code, row.course_name);
  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    studentId: row.student_id,
    studentRef: row.student_ref,
    classId: row.class_id,
    classRef: row.class_ref,
    academicTerm: row.academic_term,
    semester: row.semester !== null && row.semester !== undefined ? Number(row.semester) : undefined,
    studyYear: row.study_year !== null && row.study_year !== undefined ? Number(row.study_year) : undefined,
    academicYear: row.academic_year,
    courseCode: row.course_code,
    courseName: catalogEntry.courseName,
    credits: Number(row.credits || catalogEntry.credits || 3),
    attendancePercentage: row.attendance_percentage !== null && row.attendance_percentage !== undefined ? Number(row.attendance_percentage) : null,
    lecturesAttended: row.lectures_attended !== null && row.lectures_attended !== undefined ? Number(row.lectures_attended) : undefined,
    lecturesConducted: row.lectures_conducted !== null && row.lectures_conducted !== undefined ? Number(row.lectures_conducted) : undefined,
    midtermScore: row.midterm_score !== null && row.midterm_score !== undefined ? Number(row.midterm_score) : undefined,
    endSemScore: row.end_sem_score !== null && row.end_sem_score !== undefined ? Number(row.end_sem_score) : undefined,
    internalScore: row.internal_score !== null && row.internal_score !== undefined ? Number(row.internal_score) : undefined,
    practicalScore: row.practical_score !== null && row.practical_score !== undefined ? Number(row.practical_score) : undefined,
    totalMarks: row.total_marks !== null && row.total_marks !== undefined ? Number(row.total_marks) : undefined,
    letterGrade: row.letter_grade,
    gradePoint: row.grade_point !== null && row.grade_point !== undefined ? Number(row.grade_point) : null,
    resultStatus: row.result_status,
    creditsEarned: Number(row.credits_earned || 0),
    isBacklog: Boolean(row.is_backlog),
    attemptNumber: Number(row.attempt_number || 1),
    reExamStatus: row.re_exam_status,
    assessmentType: row.assessment_type,
    provenanceState: (row.provenance_state as ProvenanceState) || "LIVE_OPERATIONAL",
    assignmentSubmissionRate: Number(row.assignment_submission_rate || 0),
    assignmentsCompleted: Number(row.assignments_completed || 0),
    totalAssignments: Number(row.total_assignments || 0),
    lmsActivityHoursPerWeek: Number(row.lms_activity_hours_per_week || 0),
    estimatedGrade: row.estimated_grade,
    finalGrade: row.final_grade,
    isCurrentTerm: Boolean(row.is_current_term),
    sourceSystem: row.source_system,
    originalGradeScale: row.original_grade_scale,
    migrationRunId: row.migration_run_id,
    resultPublishedAt: row.result_published_at ? new Date(row.result_published_at) : undefined,
    verificationStatus: row.verification_status || "UNVERIFIED",
    verifiedAt: row.verified_at ? new Date(row.verified_at) : undefined,
    verifiedBy: row.verified_by,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function mapInterventionFromDb(row: any, studentLookup?: Map<string, any>): any {
  if (!row) return null;
  const studentKey = String(row.student_id || "").toUpperCase().trim();
  const matchedStudent = studentLookup?.get(studentKey);
  const studentName = matchedStudent
    ? `${matchedStudent.firstName || ""} ${matchedStudent.lastName || ""}`.trim()
    : row.student_name || row.student_id;
  const canonicalDept = matchedStudent?.department
    || resolveCanonicalDepartmentName(row.department, undefined, undefined, row.student_id);

  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    studentId: row.student_id,
    studentName,
    studentEmail: matchedStudent?.email || row.student_email,
    studentRef: row.student_ref,
    title: row.title,
    department: canonicalDept,
    assignedMentorId: row.assigned_mentor_id,
    assignedStaffId: row.assigned_staff_id,
    assignedStaffName: row.assigned_staff_name || row.mentor_name || "Assigned Faculty",
    assignedStaffEmail: row.assigned_staff_email,
    assignedStaffRole: row.assigned_staff_role,
    mentorName: row.mentor_name || row.assigned_staff_name,
    interventionType: row.intervention_type,
    priority: row.priority,
    status: row.status,
    sessionDate: new Date(row.session_date),
    dueDate: row.due_date ? new Date(row.due_date) : undefined,
    notes: row.notes,
    actionItems: Array.isArray(row.action_items) ? row.action_items : [],
    nextFollowUpDate: row.next_follow_up_date ? new Date(row.next_follow_up_date) : undefined,
    outcomeSummary: row.outcome_summary,
    linkedRiskScore: row.linked_risk_score !== null && row.linked_risk_score !== undefined ? Number(row.linked_risk_score) : undefined,
    linkedRiskLevel: row.linked_risk_level,
    triggerReason: row.trigger_reason,
    followUps: Array.isArray(row.follow_ups) ? row.follow_ups.map((f: any) => ({
      ...f,
      date: new Date(f.date),
      createdAt: f.createdAt ? new Date(f.createdAt) : new Date(f.date),
      nextFollowUpDate: f.nextFollowUpDate ? new Date(f.nextFollowUpDate) : undefined,
    })) : [],
    completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
    completedBy: row.completed_by,
    completionNotes: row.completion_notes,
    finalOutcome: row.final_outcome,
    baselineSnapshot: row.baseline_snapshot,
    postOutcomeSnapshot: row.post_outcome_snapshot,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function mapAuditLogFromDb(row: any): any {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    actorId: row.actor_id,
    actorEmail: row.actor_email,
    actorRole: row.actor_role,
    action: row.action,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    details: row.details || {},
    ipAddress: row.ip_address,
    userAgent: row.user_agent,
    timestamp: new Date(row.created_at || row.timestamp),
  };
}

export function mapAssessmentFromDb(row: any): any {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    classId: row.class_id,
    classRef: row.class_ref,
    departmentCode: row.department_code,
    academicTerm: row.academic_term,
    studyYear: Number(row.study_year),
    semester: Number(row.semester),
    courseCode: row.course_code,
    courseName: row.course_name,
    assessmentType: row.assessment_type as DetailedAssessmentType,
    title: row.title,
    maxMarks: Number(row.max_marks),
    weightagePercentage: row.weightage_percentage !== null && row.weightage_percentage !== undefined ? Number(row.weightage_percentage) : null,
    assessmentDate: row.assessment_date,
    resultPublicationDate: row.result_publication_date ? new Date(row.result_publication_date) : null,
    provenanceState: (row.provenance_state as ProvenanceState) || "LIVE_OPERATIONAL",
    createdBy: row.created_by,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function mapStudentAssessmentScoreFromDb(row: any): any {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    assessmentId: row.assessment_id,
    studentId: row.student_id ? String(row.student_id).trim().toUpperCase() : row.student_id,
    studentRef: row.student_ref,
    marksObtained: row.marks_obtained !== null && row.marks_obtained !== undefined ? Number(row.marks_obtained) : null,
    submissionStatus: row.submission_status as SubmissionStatus,
    remarks: row.remarks,
    recordedTimestamp: new Date(row.recorded_timestamp),
    updatedAt: new Date(row.updated_at),
    assessmentTitle: row.assessments?.title,
    courseCode: row.assessments?.course_code,
    courseName: row.assessments?.course_name,
    maxMarks: row.assessments?.max_marks !== undefined ? Number(row.assessments.max_marks) : undefined,
    assessmentType: row.assessments?.assessment_type,
    academicTerm: row.assessments?.academic_term,
    semester: row.assessments?.semester !== undefined ? Number(row.assessments.semester) : undefined,
  };
}

export function mapPerformanceSnapshotFromDb(row: any): any {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    studentId: row.student_id ? String(row.student_id).trim().toUpperCase() : row.student_id,
    studentRef: row.student_ref,
    classId: row.class_id,
    classRef: row.class_ref,
    departmentCode: row.department_code,
    academicTerm: row.academic_term,
    studyYear: Number(row.study_year),
    semester: Number(row.semester),
    subjectCode: row.subject_code,
    snapshotTimestamp: new Date(row.snapshot_timestamp),
    snapshotCheckpoint: row.snapshot_checkpoint as SnapshotCheckpoint,
    attendancePercentage: row.attendance_percentage !== null && row.attendance_percentage !== undefined ? Number(row.attendance_percentage) : null,
    lecturesAttended: row.lectures_attended !== null && row.lectures_attended !== undefined ? Number(row.lectures_attended) : null,
    lecturesConducted: row.lectures_conducted !== null && row.lectures_conducted !== undefined ? Number(row.lectures_conducted) : null,
    internalMarksAvailable: row.internal_marks_available !== null && row.internal_marks_available !== undefined ? Number(row.internal_marks_available) : null,
    maxInternalMarksAvailable: row.max_internal_marks_available !== null && row.max_internal_marks_available !== undefined ? Number(row.max_internal_marks_available) : null,
    assignmentSubmissionRate: row.assignment_submission_rate !== null && row.assignment_submission_rate !== undefined ? Number(row.assignment_submission_rate) : null,
    assignmentsCompleted: row.assignments_completed !== null && row.assignments_completed !== undefined ? Number(row.assignments_completed) : null,
    totalAssignments: row.total_assignments !== null && row.total_assignments !== undefined ? Number(row.total_assignments) : null,
    lmsActivityHoursPerWeek: row.lms_activity_hours_per_week !== null && row.lms_activity_hours_per_week !== undefined ? Number(row.lms_activity_hours_per_week) : null,
    previousSemesterSgpa: row.previous_semester_sgpa !== null && row.previous_semester_sgpa !== undefined ? Number(row.previous_semester_sgpa) : null,
    cumulativeCgpa: row.cumulative_cgpa !== null && row.cumulative_cgpa !== undefined ? Number(row.cumulative_cgpa) : null,
    activeBacklogsCount: row.active_backlogs_count !== null && row.active_backlogs_count !== undefined ? Number(row.active_backlogs_count) : null,
    dataCompletenessScore: Number(row.data_completeness_score || 1.0),
    featurePayload: typeof row.feature_payload === "object" && row.feature_payload !== null ? row.feature_payload : {},
    provenanceState: (row.provenance_state as ProvenanceState) || "LIVE_OPERATIONAL",
    isImmutable: Boolean(row.is_immutable),
    version: Number(row.version || 1),
    createdAt: new Date(row.created_at),
    actualOutcomeStatus: row.actual_outcome_status as SnapshotOutcomeStatus | null,
    actualFinalGrade: row.actual_final_grade,
    actualTotalMarks: row.actual_total_marks !== null && row.actual_total_marks !== undefined ? Number(row.actual_total_marks) : null,
    actualOutcomePublishedAt: row.actual_outcome_published_at ? new Date(row.actual_outcome_published_at) : null,
    outcomeRecordedAt: row.outcome_recorded_at ? new Date(row.outcome_recorded_at) : null,
  };
}

export function mapRiskPredictionFromDb(row: any): any {
  if (!row) return null;
  // Preserve exact raw precision of predicted_failure_probability (NUMERIC 4,3)
  const failureProb = row.predicted_failure_probability !== null && row.predicted_failure_probability !== undefined
    ? Number(row.predicted_failure_probability)
    : null;

  // Preserve exact raw precision of predicted_risk_score (NUMERIC 5,2) e.g. 82.8
  const rawRiskScore = row.predicted_risk_score !== null && row.predicted_risk_score !== undefined
    ? Number(row.predicted_risk_score)
    : null;

  // Prioritize explicit predicted_risk_score; fallback to failure probability integer calculation; else null
  const computedScore = rawRiskScore !== null
    ? rawRiskScore
    : (failureProb !== null ? Math.round(failureProb * 100) : null);

  return {
    _id: row.id,
    id: row.id,
    institutionId: row.institution_id,
    studentId: row.student_id ? String(row.student_id).trim().toUpperCase() : row.student_id,
    studentRef: row.student_ref,
    classId: row.class_id,
    targetType: row.target_type,
    targetSubjectCode: row.target_subject_code,
    targetSemester: row.target_semester !== null && row.target_semester !== undefined ? Number(row.target_semester) : undefined,
    predictedRiskScore: rawRiskScore,
    predictedFailureProbability: failureProb,
    riskLevel: row.risk_level as RiskLevel,
    riskScore: computedScore,
    confidenceScore: row.confidence_score !== null && row.confidence_score !== undefined ? Number(row.confidence_score) : undefined,
    modelProvider: row.model_provider,
    modelName: row.model_name,
    modelVersion: row.model_version,
    featureSnapshotId: row.feature_snapshot_id,
    predictionTimestamp: new Date(row.prediction_timestamp || row.created_at),
    predictionHorizon: row.prediction_horizon,
    dataQualityStatus: row.data_quality_status,
    explanation: row.explanation,
    contributingFactors: Array.isArray(row.contributing_factors) ? row.contributing_factors : [],
    recommendedInterventions: Array.isArray(row.recommended_interventions) ? row.recommended_interventions : [],
    recommendedActions: Array.isArray(row.recommended_interventions) ? row.recommended_interventions : [],
    assessedByRole: row.assessed_by_role || null,
    assessedByUserId: row.assessed_by_user_id || null,
    calibrationVersion: row.calibration_version,
    createdAt: new Date(row.created_at),
  };
}

export function mapInstitutionERPConfigFromDb(row: any): any {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    institutionId: row.institution_id,
    provider: row.provider,
    providerType: row.provider as ERPProviderType,
    providerName: row.provider,
    endpointUrl: row.api_endpoint,
    apiEndpoint: row.api_endpoint,
    authType: row.auth_type,
    syncFrequency: row.sync_frequency,
    lastSyncAt: row.last_sync_at ? new Date(row.last_sync_at) : undefined,
    syncStatus: row.sync_status,
    fieldMappings: row.field_mappings || {},
    isActive: Boolean(row.is_enabled),
    isEnabled: Boolean(row.is_enabled),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function mapERPSyncLogFromDb(row: any): any {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    institutionId: row.institution_id,
    triggerType: row.trigger_type,
    status: row.status,
    recordsProcessed: Number(row.records_processed || 0),
    recordsCreated: Number(row.records_created || 0),
    recordsUpdated: Number(row.records_updated || 0),
    recordsFailed: Number(row.records_failed || 0),
    errorDetails: row.error_details || {},
    durationMs: Number(row.duration_ms || 0),
    createdAt: new Date(row.created_at),
  };
}

// ============================================================================
// 2. SUPABASE REPOSITORY METHODS
// ============================================================================

export class SupabaseRepository {
  // --- USERS ---
  static async findUserByEmail(email: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("users").select("*").eq("email", email.toLowerCase().trim());
    if (institutionId) {
      query = query.eq("institution_id", institutionId);
    }
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Supabase user lookup failed: ${error.message}`);
    return mapUserFromDb(data);
  }

  static async findUserById(id: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("users").select("*").eq("id", id);
    if (institutionId) {
      query = query.eq("institution_id", institutionId);
    }
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Supabase user lookup failed: ${error.message}`);
    return mapUserFromDb(data);
  }

  static async createUser(userData: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: userData.institutionId,
      name: userData.name,
      email: userData.email.toLowerCase().trim(),
      role: userData.role,
      department: userData.department,
      assigned_class_id: userData.assignedClassId,
      assigned_division: userData.assignedDivision,
      assigned_academic_year: userData.assignedAcademicYear,
      assigned_program: userData.assignedProgram,
      password_hash: userData.passwordHash,
      status: userData.status || "ACTIVE",
    };
    const { data, error } = await supabase.from("users").insert(row).select().single();
    if (error) {
      if (error.code === "23505") {
        throw new Error("User already exists with this email address for this institution.");
      }
      throw new Error(`Failed to create user: ${error.message}`);
    }
    return mapUserFromDb(data);
  }

  static async updateUser(id: string, updates: any, institutionId?: string) {
    const supabase = getSupabaseClient();
    const rowUpdates: any = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) rowUpdates.name = updates.name;
    if (updates.role !== undefined) rowUpdates.role = updates.role;
    if (updates.department !== undefined) rowUpdates.department = updates.department;
    if (updates.assignedClassId !== undefined) rowUpdates.assigned_class_id = updates.assignedClassId;
    if (updates.assignedDivision !== undefined) rowUpdates.assigned_division = updates.assignedDivision;
    if (updates.assignedAcademicYear !== undefined) rowUpdates.assigned_academic_year = updates.assignedAcademicYear;
    if (updates.assignedProgram !== undefined) rowUpdates.assigned_program = updates.assignedProgram;
    if (updates.passwordHash !== undefined) rowUpdates.password_hash = updates.passwordHash;
    if (updates.status !== undefined) rowUpdates.status = updates.status;
    if (updates.lastLoginAt !== undefined) rowUpdates.last_login_at = updates.lastLoginAt?.toISOString();

    let query = supabase.from("users").update(rowUpdates).eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { data, error } = await query.select().single();
    if (error) throw new Error(`Failed to update user: ${error.message}`);
    return mapUserFromDb(data);
  }

  static async listUsers(institutionId: string) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("users")
      .select("id, institution_id, name, email, role, department, status, assigned_class_id, assigned_division, assigned_academic_year, assigned_program, created_at, updated_at")
      .eq("institution_id", institutionId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Failed to list users: ${error.message}`);
    return (data || []).map(mapUserFromDb);
  }

  // --- CLASSES & FACULTY ASSIGNMENTS ---
  static async listClasses(
    institutionId: string,
    filter?: { departmentCode?: string; studyYear?: number; section?: string; status?: string }
  ) {
    const supabase = getSupabaseClient();
    let query = supabase
      .from("classes")
      .select("*")
      .eq("institution_id", institutionId);

    if (filter?.status) {
      query = query.eq("status", filter.status);
    } else {
      query = query.neq("status", "ARCHIVED");
    }

    if (filter?.departmentCode) {
      query = query.eq("department_code", filter.departmentCode);
    }
    if (filter?.studyYear !== undefined) {
      query = query.eq("study_year", filter.studyYear);
    }
    if (filter?.section) {
      query = query.eq("section", filter.section);
    }

    const { data, error } = await query
      .order("program_code", { ascending: true })
      .order("academic_year", { ascending: true })
      .order("division", { ascending: true });
    if (error) throw new Error(`Failed to list classes: ${error.message}`);
    return (data || []).map(mapClassFromDb);
  }

  static async findClassById(id: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("classes").select("*");
    if (institutionId) query = query.eq("institution_id", institutionId);

    if (id.includes("-") && id.length === 36) {
      const { data: byId } = await query.eq("id", id).maybeSingle();
      if (byId) return mapClassFromDb(byId);
    }

    let query2 = supabase.from("classes").select("*");
    if (institutionId) query2 = query2.eq("institution_id", institutionId);
    const { data: byCode, error } = await query2.eq("class_code", id).maybeSingle();
    if (error) throw new Error(`Failed to find class: ${error.message}`);
    return mapClassFromDb(byCode);
  }

  static async findClassByCode(classCode: string, institutionId: string) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("class_code", classCode)
      .maybeSingle();
    if (error) throw new Error(`Failed to find class by code: ${error.message}`);
    return mapClassFromDb(data);
  }

  static async createClass(classData: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: classData.institutionId,
      class_code: classData.classCode,
      name: classData.name,
      department: classData.department,
      department_code: classData.departmentCode || resolveCanonicalDepartmentCode(classData.department) || "CS",
      program_code: classData.programCode,
      program_name: classData.programName,
      academic_year: classData.academicYear,
      division: classData.division,
      study_year: classData.studyYear !== undefined ? Number(classData.studyYear) : 1,
      section: classData.section || (classData.division === "2" || classData.division === "B" ? "B" : "A"),
      capacity: classData.capacity !== undefined ? Number(classData.capacity) : 40,
      primary_teacher_id: classData.primaryTeacherId,
      primary_teacher_name: classData.primaryTeacherName,
      primary_teacher_email: classData.primaryTeacherEmail?.toLowerCase().trim(),
    };
    const { data, error } = await supabase.from("classes").insert(row).select().single();
    if (error) throw new Error(`Failed to create class: ${error.message}`);
    return mapClassFromDb(data);
  }

  static async updateClass(id: string, updates: any, institutionId?: string) {
    const supabase = getSupabaseClient();
    const rowUpdates: any = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) rowUpdates.name = updates.name;
    if (updates.capacity !== undefined) rowUpdates.capacity = Number(updates.capacity);
    if (updates.primaryTeacherId !== undefined) rowUpdates.primary_teacher_id = updates.primaryTeacherId;
    if (updates.primaryTeacherName !== undefined) rowUpdates.primary_teacher_name = updates.primaryTeacherName;
    if (updates.primaryTeacherEmail !== undefined) rowUpdates.primary_teacher_email = updates.primaryTeacherEmail?.toLowerCase().trim();

    let query = supabase.from("classes").update(rowUpdates);
    if (institutionId) query = query.eq("institution_id", institutionId);

    if (id.includes("-") && id.length === 36) {
      const { data, error } = await query.eq("id", id).select().single();
      if (error) throw new Error(`Failed to update class: ${error.message}`);
      return mapClassFromDb(data);
    }

    const { data, error } = await query.eq("class_code", id).select().single();
    if (error) throw new Error(`Failed to update class: ${error.message}`);
    return mapClassFromDb(data);
  }

  /**
   * Atomically assigns a primary faculty member to a class using PostgreSQL RPC function.
   * Ensures class and user updates occur inside a single atomic database transaction.
   */
  static async assignFacultyToClass(
    classId: string,
    facultyId: string,
    facultyNameOrInstitutionId: string,
    facultyEmail?: string,
    institutionId?: string
  ) {
    let facultyName: string | null = null;
    let cleanEmail: string | null = null;
    let instId = facultyNameOrInstitutionId;

    if (institutionId) {
      // 5-arg signature: (classId, facultyId, facultyName, facultyEmail, institutionId)
      facultyName = facultyNameOrInstitutionId || null;
      cleanEmail = facultyEmail || null;
      instId = institutionId;
    } else if (facultyEmail) {
      // 4-arg signature: (classId, facultyId, facultyEmail, institutionId)
      cleanEmail = facultyNameOrInstitutionId || null;
      instId = facultyEmail;
    } else {
      // 3-arg signature: (classId, facultyId, institutionId)
      instId = facultyNameOrInstitutionId;
    }

    const supabase = getSupabaseClient();

    const { data, error } = await supabase.rpc("fn_assign_faculty_to_class", {
      p_institution_id: instId,
      p_class_id_or_code: classId,
      p_faculty_id: facultyId,
      p_faculty_name: facultyName,
      p_faculty_email: cleanEmail,
    });

    if (error) {
      throw new Error(`Failed to assign faculty to class: ${error.message}`);
    }

    return mapClassFromDb(data);
  }

  static async assignHODToDepartment(
    departmentCode: string,
    userId: string,
    institutionId: string
  ) {
    const supabase = getSupabaseClient();
    const canonicalDeptName = resolveCanonicalDepartmentName(departmentCode);
    const { data, error } = await supabase
      .from("users")
      .update({
        role: "DEPARTMENT_HEAD",
        department: canonicalDeptName,
        updated_at: new Date().toISOString(),
      })
      .eq("institution_id", institutionId)
      .eq("id", userId)
      .select()
      .single();

    if (error) throw new Error(`Failed to assign HOD to department: ${error.message}`);
    return mapUserFromDb(data);
  }

  static async getClassCapacitySummary(classIdOrRef: string, institutionId: string) {
    const supabase = getSupabaseClient();
    let classQuery = supabase.from("classes").select("*").eq("institution_id", institutionId);
    if (classIdOrRef.includes("-") && classIdOrRef.length === 36) {
      classQuery = classQuery.eq("id", classIdOrRef);
    } else {
      classQuery = classQuery.eq("class_code", classIdOrRef);
    }
    const { data: cls, error: clsErr } = await classQuery.maybeSingle();
    if (clsErr) throw new Error(`Failed to query class capacity: ${clsErr.message}`);
    if (!cls) throw new Error(`Class ${classIdOrRef} not found in institution ${institutionId}`);

    const capacity = Number(cls.capacity || 40);

    // Count enrolled students matching class_ref UUID or class_code
    const { count, error: countErr } = await supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("institution_id", institutionId)
      .eq("status", "ENROLLED")
      .or(`class_ref.eq.${cls.id},class_id.eq.${cls.class_code}`);

    if (countErr) throw new Error(`Failed to count enrolled students: ${countErr.message}`);
    const enrolledCount = count || 0;

    return {
      classId: cls.id,
      classCode: cls.class_code,
      name: cls.name,
      departmentCode: cls.department_code,
      studyYear: cls.study_year,
      section: cls.section,
      capacity,
      enrolledCount,
      remainingSeats: Math.max(0, capacity - enrolledCount),
      isAtCapacity: enrolledCount >= capacity,
    };
  }

  // --- STUDENTS ---
  static async listStudents(params: any, scope: any) {
    const supabase = getSupabaseClient();
    const page = Math.max(1, params.page || 1);
    const maxAllowed = params.maxLimit || 2000;
    const limit = Math.min(maxAllowed, Math.max(1, params.limit || 10));
    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const searchQuery = params.search ? String(params.search).trim() : "";

    let query = supabase.from("students").select("*", { count: "exact" });

    // Scope restrictions
    if (scope.institutionId) {
      query = query.eq("institution_id", scope.institutionId);
    }
    if (scope.classId) {
      const variants = expandClassIdVariants(scope.classId);
      query = query.in("class_id", variants);
    }
    if (scope.division) {
      query = query.eq("division", scope.division);
    }
    if (scope.academicYear) {
      query = query.eq("academic_year", scope.academicYear);
    }
    if (scope.assignedMentorEmail) {
      query = query.eq("assigned_mentor_email", scope.assignedMentorEmail.toLowerCase().trim());
    }

    const effectiveDept =
      scope.department && scope.department !== "ALL" && scope.department !== "All Departments"
        ? scope.department
        : params.department && params.department !== "ALL" && params.department !== "All Departments"
          ? params.department
          : null;

    if (effectiveDept) {
      const aliases = getDatabaseDepartmentAliases(effectiveDept);
      if (aliases.length > 0) {
        query = query.in("department", aliases);
      } else {
        query = query.ilike("department", `%${effectiveDept}%`);
      }
    }

    // Additional query filters
    if (params.status && params.status !== "ALL") {
      query = query.eq("status", params.status);
    }
    if (params.riskLevel && params.riskLevel !== "ALL") {
      query = query.eq("current_risk_level", params.riskLevel);
    }
    if (params.classId && !scope.classId) {
      const variants = expandClassIdVariants(params.classId);
      query = query.in("class_id", variants);
    }
    if (params.division && params.division !== "ALL" && !scope.division) {
      query = query.eq("division", params.division);
    }
    if (params.academicYear && params.academicYear !== "ALL" && !scope.academicYear) {
      const yr = params.academicYear === "Final Year" ? "LY" : params.academicYear;
      query = query.eq("academic_year", yr);
    }
    if (params.cohort && params.cohort !== "ALL") {
      query = query.eq("cohort", params.cohort);
    }
    if (params.semester && params.semester !== "ALL") {
      query = query.eq("semester", Number(params.semester));
    }
    if (params.departmentCode && params.departmentCode !== "ALL") {
      query = query.eq("department_code", params.departmentCode);
    }
    if (params.studyYear && params.studyYear !== "ALL") {
      query = query.eq("study_year", Number(params.studyYear));
    }
    if (params.section && params.section !== "ALL") {
      query = query.eq("section", params.section);
    }
    if (params.provenanceState && params.provenanceState !== "ALL") {
      query = query.eq("provenance_state", params.provenanceState);
    }

    const sortByParam = params.sortBy || "riskScore";
    const sortCol =
      sortByParam === "riskScore"
        ? "current_risk_score"
        : sortByParam === "attendance" || sortByParam === "attendanceRate"
          ? "attendance_rate"
          : sortByParam === "cgpa" || sortByParam === "currentCgpa" || sortByParam === "currentGpa"
            ? "current_cgpa"
            : sortByParam === "sgpa" || sortByParam === "currentSgpa"
              ? "current_sgpa"
              : sortByParam === "lastName"
                ? "last_name"
                : sortByParam === "studentId"
                  ? "student_id"
                  : "current_risk_score";
    const ascending = params.sortOrder === "asc";

    if (searchQuery.length > 0) {
      const sanitizedSearch = searchQuery.replace(/[%_,()]/g, " ").trim();
      if (sanitizedSearch.length > 0) {
        query = query.or(
          `student_id.ilike.%${sanitizedSearch}%,first_name.ilike.%${sanitizedSearch}%,last_name.ilike.%${sanitizedSearch}%,email.ilike.%${sanitizedSearch}%`
        );
      }
      const { data: rawRows, error } = await query
        .order(sortCol, { ascending })
        .limit(2000);
      if (error) throw new Error(`Supabase student search failed: ${error.message}`);

      const mapped = (rawRows || []).map(mapStudentFromDb);
      const scored: Array<{ student: any; score: number }> = [];

      for (const stu of mapped) {
        const score = scoreStudentSearchMatch(stu, searchQuery);
        if (score > 0) {
          scored.push({ student: stu, score });
        }
      }

      scored.sort((a, b) => b.score - a.score);

      const total = scored.length;
      const paged = scored.slice(from, to + 1).map((item) => item.student);

      const partialSuggestions =
        total === 0 && normalizeSearchTokens(searchQuery).length >= 2
          ? findPartialTokenSuggestions(mapped, searchQuery, 5)
          : [];

      return {
        isDemoData: false,
        data: paged,
        partialSuggestions,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      };
    }

    query = query.order(sortCol, { ascending }).range(from, to);

    const { data, count, error } = await query;
    if (error) throw new Error(`Supabase student list failed: ${error.message}`);

    const total = count || 0;
    return {
      isDemoData: false,
      data: (data || []).map(mapStudentFromDb),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  static async findStudentById(studentIdOrId: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("students").select("*");
    if (institutionId) query = query.eq("institution_id", institutionId);

    const { data: byStudentId } = await query.eq("student_id", studentIdOrId.toUpperCase().trim()).maybeSingle();
    if (byStudentId) return mapStudentFromDb(byStudentId);

    let query2 = supabase.from("students").select("*");
    if (institutionId) query2 = query2.eq("institution_id", institutionId);
    const { data: byId } = await query2.eq("id", studentIdOrId).maybeSingle();
    return mapStudentFromDb(byId);
  }

  static async getStudentByRegistrationId(studentId: string, institutionId: string) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("students")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("student_id", studentId.toUpperCase().trim())
      .maybeSingle();
    if (error) throw new Error(`Failed to get student by registration ID: ${error.message}`);
    return mapStudentFromDb(data);
  }

  static async createStudent(s: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: s.institutionId,
      student_id: s.studentId.toUpperCase().trim(),
      first_name: s.firstName,
      last_name: s.lastName,
      email: s.email.toLowerCase().trim(),
      department: s.department,
      department_code: s.departmentCode || resolveCanonicalDepartmentCode(s.department) || "CS",
      cohort: s.cohort,
      semester: Number(s.semester || 1),
      study_year: s.studyYear !== undefined ? Number(s.studyYear) : Math.ceil(Number(s.semester || 1) / 2),
      section: s.section || (s.division === "2" || s.division === "B" ? "B" : "A"),
      status: s.status || "ENROLLED",
      current_sgpa: s.currentSgpa !== undefined ? s.currentSgpa : null,
      current_cgpa: s.currentCgpa !== undefined ? s.currentCgpa : null,
      current_gpa: s.currentGpa !== undefined ? s.currentGpa : null,
      legacy_gpa_4_scale: s.legacyGpa4Scale !== undefined ? s.legacyGpa4Scale : null,
      total_credits_earned: Number(s.totalCreditsEarned || 0),
      total_credits_registered: Number(s.totalCreditsRegistered || 0),
      academic_standing: s.academicStanding || "NOT_EVALUATED",
      active_backlogs_count: Number(s.activeBacklogsCount || 0),
      gpa_scale_version: s.gpaScaleVersion,
      attendance_rate: s.attendanceRate !== undefined ? s.attendanceRate : null,
      assignment_submission_rate: s.assignmentSubmissionRate !== undefined ? s.assignmentSubmissionRate : null,
      lms_activity_hours_per_week: s.lmsActivityHoursPerWeek !== undefined ? s.lmsActivityHoursPerWeek : null,
      current_risk_level: s.currentRiskLevel || "LOW",
      current_risk_score: Number(s.currentRiskScore || 0),
      is_insufficient_data: Boolean(s.isInsufficientData),
      assigned_mentor_name: s.assignedMentorName,
      assigned_mentor_email: s.assignedMentorEmail,
      academic_year: s.academicYear,
      division: s.division,
      class_id: s.classId,
      class_ref: s.classRef || null,
      specialization: s.specialization,
      program: s.program,
      source_system: s.sourceSystem || "MANUAL_SYSTEM",
      provenance_state: s.provenanceState || "LIVE_OPERATIONAL",
      external_source_id: s.externalSourceId,
    };
    const { data, error } = await supabase.from("students").insert(row).select().single();
    if (error) throw new Error(`Failed to create student: ${error.message}`);
    return mapStudentFromDb(data);
  }

  static buildStudentRowUpdates(updates: any): Record<string, any> {
    const rowUpdates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (!updates || typeof updates !== "object") return rowUpdates;

    if (updates.firstName !== undefined) rowUpdates.first_name = updates.firstName;
    if (updates.lastName !== undefined) rowUpdates.last_name = updates.lastName;
    if (updates.email !== undefined) {
      rowUpdates.email =
        typeof updates.email === "string" ? updates.email.toLowerCase().trim() : updates.email;
    }
    if (updates.status !== undefined) rowUpdates.status = updates.status;
    if (updates.department !== undefined) {
      rowUpdates.department = updates.department;
      if (updates.departmentCode === undefined && typeof updates.department === "string") {
        const derivedCode = resolveCanonicalDepartmentCode(updates.department);
        if (derivedCode) rowUpdates.department_code = derivedCode;
      }
    }
    if (updates.departmentCode !== undefined) rowUpdates.department_code = updates.departmentCode;
    if (updates.cohort !== undefined) rowUpdates.cohort = updates.cohort;
    if (updates.program !== undefined) {
      rowUpdates.program = updates.program === "" ? null : updates.program;
    }
    if (updates.specialization !== undefined) {
      rowUpdates.specialization = updates.specialization === "" ? null : updates.specialization;
    }
    if (updates.studyYear !== undefined) {
      rowUpdates.study_year = updates.studyYear === null ? null : Number(updates.studyYear);
    }
    if (updates.section !== undefined) rowUpdates.section = updates.section;
    if (updates.classRef !== undefined) rowUpdates.class_ref = updates.classRef;
    if (updates.semester !== undefined) rowUpdates.semester = Number(updates.semester);
    if (updates.currentSgpa !== undefined) rowUpdates.current_sgpa = updates.currentSgpa;
    if (updates.currentCgpa !== undefined) rowUpdates.current_cgpa = updates.currentCgpa;
    if (updates.currentGpa !== undefined) rowUpdates.current_gpa = updates.currentGpa;
    if (updates.totalCreditsEarned !== undefined) {
      rowUpdates.total_credits_earned =
        updates.totalCreditsEarned === null ? null : Number(updates.totalCreditsEarned);
    }
    if (updates.totalCreditsRegistered !== undefined) {
      rowUpdates.total_credits_registered =
        updates.totalCreditsRegistered === null ? null : Number(updates.totalCreditsRegistered);
    }
    if (updates.academicStanding !== undefined) {
      rowUpdates.academic_standing = updates.academicStanding;
    }
    if (updates.activeBacklogsCount !== undefined) {
      rowUpdates.active_backlogs_count = updates.activeBacklogsCount;
    }
    if (updates.attendanceRate !== undefined) rowUpdates.attendance_rate = updates.attendanceRate;
    if (updates.assignmentSubmissionRate !== undefined) {
      rowUpdates.assignment_submission_rate = updates.assignmentSubmissionRate;
    }
    if (updates.lmsActivityHoursPerWeek !== undefined) {
      rowUpdates.lms_activity_hours_per_week = updates.lmsActivityHoursPerWeek;
    }
    if (updates.assignedMentorName !== undefined) {
      rowUpdates.assigned_mentor_name =
        updates.assignedMentorName === "" ? null : updates.assignedMentorName;
    }
    if (updates.assignedMentorEmail !== undefined) {
      rowUpdates.assigned_mentor_email =
        updates.assignedMentorEmail === null || updates.assignedMentorEmail === ""
          ? null
          : String(updates.assignedMentorEmail).toLowerCase().trim();
    }
    if (updates.currentRiskLevel !== undefined) rowUpdates.current_risk_level = updates.currentRiskLevel;
    if (updates.currentRiskScore !== undefined) rowUpdates.current_risk_score = updates.currentRiskScore;
    if (updates.isInsufficientData !== undefined) rowUpdates.is_insufficient_data = updates.isInsufficientData;
    if (updates.academicYear !== undefined) rowUpdates.academic_year = updates.academicYear;
    if (updates.division !== undefined) rowUpdates.division = updates.division;
    if (updates.classId !== undefined) {
      rowUpdates.class_id = updates.classId === "" ? null : updates.classId;
    }
    if (updates.provenanceState !== undefined) rowUpdates.provenance_state = updates.provenanceState;
    if (updates.lastAssessmentDate !== undefined) {
      rowUpdates.last_assessment_date =
        updates.lastAssessmentDate === null
          ? null
          : typeof updates.lastAssessmentDate === "string"
          ? updates.lastAssessmentDate
          : updates.lastAssessmentDate?.toISOString();
    }

    return rowUpdates;
  }

  static async updateStudent(studentIdOrId: string, updates: any, institutionId?: string) {
    const supabase = getSupabaseClient();
    const rowUpdates = this.buildStudentRowUpdates(updates);

    let query = supabase.from("students").update(rowUpdates);
    if (institutionId) query = query.eq("institution_id", institutionId);

    const { data: updatedByStuId, error: stuIdError } = await query
      .eq("student_id", studentIdOrId.toUpperCase().trim())
      .select()
      .maybeSingle();
    if (stuIdError) {
      const err: any = new Error(`Failed to update student: ${stuIdError.message}`);
      if (stuIdError.code === "23505") err.statusCode = 409;
      throw err;
    }
    if (updatedByStuId) return mapStudentFromDb(updatedByStuId);

    let query2 = supabase.from("students").update(rowUpdates).eq("id", studentIdOrId);
    if (institutionId) query2 = query2.eq("institution_id", institutionId);
    const { data, error } = await query2.select().single();
    if (error) {
      const err: any = new Error(`Failed to update student: ${error.message}`);
      if (error.code === "23505") err.statusCode = 409;
      throw err;
    }
    return mapStudentFromDb(data);
  }

  static async archiveStudent(studentIdOrId: string, institutionId: string) {
    const supabase = getSupabaseClient();
    const rowUpdates = {
      status: "ARCHIVED",
      updated_at: new Date().toISOString(),
    };
    let query = supabase
      .from("students")
      .update(rowUpdates)
      .eq("institution_id", institutionId);

    const { data: byStuId } = await query
      .eq("student_id", studentIdOrId.toUpperCase().trim())
      .select()
      .maybeSingle();
    if (byStuId) return mapStudentFromDb(byStuId);

    const { data: byId, error } = await supabase
      .from("students")
      .update(rowUpdates)
      .eq("institution_id", institutionId)
      .eq("id", studentIdOrId)
      .select()
      .single();
    if (error) throw new Error(`Failed to archive student: ${error.message}`);
    return mapStudentFromDb(byId);
  }

  /**
   * Batch upsert students in 50-item chunks.
   * Deduplicates input by (institution_id, student_id) before execution to prevent
   * PostgreSQL 'ON CONFLICT DO UPDATE command cannot affect row a second time' errors.
   * Note: Multi-chunk batching is sequential across requests and not atomic across separate chunks.
   */
  static async batchUpsertStudents(students: any[], institutionId: string) {
    if (!students || students.length === 0) return [];
    const supabase = getSupabaseClient();

    // Deduplicate input array by student_id to prevent conflicting updates in the same statement
    const dedupedMap = new Map<string, any>();
    for (const s of students) {
      const key = String(s.studentId).toUpperCase().trim();
      dedupedMap.set(key, s);
    }

    const rows = Array.from(dedupedMap.values()).map((s) => ({
      institution_id: institutionId,
      student_id: String(s.studentId).toUpperCase().trim(),
      first_name: s.firstName,
      last_name: s.lastName,
      email: s.email ? String(s.email).toLowerCase().trim() : "",
      department: s.department,
      department_code: s.departmentCode || resolveCanonicalDepartmentCode(s.department) || "CS",
      cohort: s.cohort,
      semester: Number(s.semester || 1),
      study_year: s.studyYear !== undefined ? Number(s.studyYear) : Math.ceil(Number(s.semester || 1) / 2),
      section: s.section || (s.division === "2" || s.division === "B" ? "B" : "A"),
      status: s.status || "ENROLLED",
      current_sgpa: s.currentSgpa !== undefined ? s.currentSgpa : null,
      current_cgpa: s.currentCgpa !== undefined ? s.currentCgpa : null,
      current_gpa: s.currentGpa !== undefined ? s.currentGpa : null,
      legacy_gpa_4_scale: s.legacyGpa4Scale !== undefined ? s.legacyGpa4Scale : null,
      total_credits_earned: Number(s.totalCreditsEarned || 0),
      total_credits_registered: Number(s.totalCreditsRegistered || 0),
      academic_standing: s.academicStanding || "NOT_EVALUATED",
      active_backlogs_count: Number(s.activeBacklogsCount || 0),
      gpa_scale_version: s.gpaScaleVersion,
      attendance_rate: s.attendanceRate !== undefined ? s.attendanceRate : null,
      assignment_submission_rate: s.assignmentSubmissionRate !== undefined ? s.assignmentSubmissionRate : null,
      lms_activity_hours_per_week: s.lmsActivityHoursPerWeek !== undefined ? s.lmsActivityHoursPerWeek : null,
      current_risk_level: s.currentRiskLevel || "LOW",
      current_risk_score: Number(s.currentRiskScore || 0),
      is_insufficient_data: Boolean(s.isInsufficientData),
      assigned_mentor_name: s.assignedMentorName,
      assigned_mentor_email: s.assignedMentorEmail,
      academic_year: s.academicYear,
      division: s.division,
      class_id: s.classId,
      class_ref: s.classRef || null,
      specialization: s.specialization,
      program: s.program,
      source_system: s.sourceSystem || "MANUAL_SYSTEM",
      provenance_state: s.provenanceState || "LIVE_OPERATIONAL",
      external_source_id: s.externalSourceId,
      updated_at: new Date().toISOString(),
    }));

    const CHUNK_SIZE = 50;
    const results: any[] = [];
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const { data, error } = await supabase
        .from("students")
        .upsert(chunk, { onConflict: "institution_id,student_id" })
        .select();
      if (error) throw new Error(`Supabase batch upsert students failed: ${error.message}`);
      if (data) results.push(...data.map(mapStudentFromDb));
    }
    return results;
  }

  // --- ACADEMIC RECORDS ---
  static async listAcademicRecords(filter: any) {
    const supabase = getSupabaseClient();
    let query = supabase.from("academic_records").select("*");
    if (filter.institutionId) query = query.eq("institution_id", filter.institutionId);
    if (filter.studentId) query = query.eq("student_id", filter.studentId.toUpperCase().trim());
    if (filter.studentIds && Array.isArray(filter.studentIds)) {
      if (filter.studentIds.length === 0) {
        return [];
      }
      query = query.in("student_id", filter.studentIds.map((s: string) => s.toUpperCase().trim()));
    }
    if (filter.academicTerm) query = query.eq("academic_term", filter.academicTerm);
    if (filter.courseCode) query = query.eq("course_code", filter.courseCode);
    if (filter.semester !== undefined && filter.semester !== null) query = query.eq("semester", Number(filter.semester));
    if (filter.studyYear !== undefined && filter.studyYear !== null) query = query.eq("study_year", Number(filter.studyYear));
    if (filter.classId) {
      const variants = expandClassIdVariants(filter.classId);
      query = query.in("class_id", variants);
    }
    if (filter.classRef) query = query.eq("class_ref", filter.classRef);
    if (filter.provenanceState && filter.provenanceState !== "ALL") query = query.eq("provenance_state", filter.provenanceState);

    const { data, error } = await query.order("academic_term", { ascending: false });
    if (error) throw new Error(`Failed to list academic records: ${error.message}`);
    return (data || []).map(mapAcademicRecordFromDb);
  }

  static async findAcademicRecordById(id: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("academic_records").select("*").eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Failed to find academic record: ${error.message}`);
    return data ? mapAcademicRecordFromDb(data) : null;
  }

  static async updateAcademicRecord(id: string, updates: any, institutionId?: string) {
    const supabase = getSupabaseClient();
    const rowUpdates: any = { updated_at: new Date().toISOString() };
    if (updates.attendancePercentage !== undefined) rowUpdates.attendance_percentage = updates.attendancePercentage;
    if (updates.lecturesAttended !== undefined) rowUpdates.lectures_attended = updates.lecturesAttended;
    if (updates.lecturesConducted !== undefined) rowUpdates.lectures_conducted = updates.lecturesConducted;
    if (updates.midtermScore !== undefined) rowUpdates.midterm_score = updates.midtermScore;
    if (updates.endSemScore !== undefined) rowUpdates.end_sem_score = updates.endSemScore;
    if (updates.internalScore !== undefined) rowUpdates.internal_score = updates.internalScore;
    if (updates.practicalScore !== undefined) rowUpdates.practical_score = updates.practicalScore;
    if (updates.totalMarks !== undefined) rowUpdates.total_marks = updates.totalMarks;
    if (updates.letterGrade !== undefined) rowUpdates.letter_grade = updates.letterGrade;
    if (updates.gradePoint !== undefined) rowUpdates.grade_point = updates.gradePoint;
    if (updates.resultStatus !== undefined) rowUpdates.result_status = updates.resultStatus;
    if (updates.creditsEarned !== undefined) rowUpdates.credits_earned = updates.creditsEarned;
    if (updates.isBacklog !== undefined) rowUpdates.is_backlog = updates.isBacklog;
    if (updates.attemptNumber !== undefined) rowUpdates.attempt_number = updates.attemptNumber;
    if (updates.reExamStatus !== undefined) rowUpdates.re_exam_status = updates.reExamStatus;
    if (updates.assessmentType !== undefined) rowUpdates.assessment_type = updates.assessmentType;
    if (updates.assignmentSubmissionRate !== undefined) rowUpdates.assignment_submission_rate = updates.assignmentSubmissionRate;
    if (updates.assignmentsCompleted !== undefined) rowUpdates.assignments_completed = updates.assignmentsCompleted;
    if (updates.totalAssignments !== undefined) rowUpdates.total_assignments = updates.totalAssignments;
    if (updates.lmsActivityHoursPerWeek !== undefined) rowUpdates.lms_activity_hours_per_week = updates.lmsActivityHoursPerWeek;
    if (updates.estimatedGrade !== undefined) rowUpdates.estimated_grade = updates.estimatedGrade;
    if (updates.finalGrade !== undefined) rowUpdates.final_grade = updates.finalGrade;
    if (updates.isCurrentTerm !== undefined) rowUpdates.is_current_term = updates.isCurrentTerm;
    if (updates.resultPublishedAt !== undefined) rowUpdates.result_published_at = updates.resultPublishedAt?.toISOString?.() || updates.resultPublishedAt;
    if (updates.verificationStatus !== undefined) rowUpdates.verification_status = updates.verificationStatus;
    if (updates.verifiedAt !== undefined) rowUpdates.verified_at = updates.verifiedAt?.toISOString?.() || updates.verifiedAt;
    if (updates.verifiedBy !== undefined) rowUpdates.verified_by = updates.verifiedBy;

    let query = supabase.from("academic_records").update(rowUpdates).eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { data, error } = await query.select().single();
    if (error) throw new Error(`Failed to update academic record: ${error.message}`);
    return mapAcademicRecordFromDb(data);
  }

  static async createAcademicRecord(rec: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: rec.institutionId,
      student_id: rec.studentId.toUpperCase().trim(),
      student_ref: rec.studentRef || null,
      class_id: rec.classId || null,
      class_ref: rec.classRef || null,
      academic_term: rec.academicTerm,
      semester: rec.semester !== undefined && rec.semester !== null ? Number(rec.semester) : null,
      study_year: rec.studyYear !== undefined && rec.studyYear !== null ? Number(rec.studyYear) : null,
      academic_year: rec.academicYear,
      course_code: rec.courseCode,
      course_name: rec.courseName,
      credits: Number(rec.credits || 0),
      attendance_percentage: rec.attendancePercentage !== undefined ? rec.attendancePercentage : null,
      lectures_attended: rec.lecturesAttended !== undefined ? rec.lecturesAttended : null,
      lectures_conducted: rec.lecturesConducted !== undefined ? rec.lecturesConducted : null,
      midterm_score: rec.midtermScore !== undefined ? rec.midtermScore : null,
      end_sem_score: rec.endSemScore !== undefined ? rec.endSemScore : null,
      internal_score: rec.internalScore !== undefined ? rec.internalScore : null,
      practical_score: rec.practicalScore !== undefined ? rec.practicalScore : null,
      total_marks: rec.totalMarks !== undefined ? rec.totalMarks : null,
      letter_grade: rec.letterGrade,
      grade_point: rec.gradePoint !== undefined ? rec.gradePoint : null,
      result_status: rec.resultStatus || "IN_PROGRESS",
      credits_earned: Number(rec.creditsEarned || 0),
      is_backlog: Boolean(rec.isBacklog),
      attempt_number: Number(rec.attemptNumber || 1),
      re_exam_status: rec.reExamStatus || "NOT_APPLICABLE",
      assessment_type: rec.assessmentType || "CONTINUOUS_EVALUATION",
      provenance_state: rec.provenanceState || "LIVE_OPERATIONAL",
      assignment_submission_rate: Number(rec.assignmentSubmissionRate || 0),
      assignments_completed: Number(rec.assignmentsCompleted || 0),
      total_assignments: Number(rec.totalAssignments || 0),
      lms_activity_hours_per_week: Number(rec.lmsActivityHoursPerWeek || 0),
      is_current_term: rec.isCurrentTerm !== undefined ? Boolean(rec.isCurrentTerm) : true,
      source_system: rec.sourceSystem,
      result_published_at: rec.resultPublishedAt ? new Date(rec.resultPublishedAt).toISOString() : null,
      verification_status: rec.verificationStatus || "UNVERIFIED",
      verified_at: rec.verifiedAt ? new Date(rec.verifiedAt).toISOString() : null,
      verified_by: rec.verifiedBy || null,
    };
    const { data, error } = await supabase.from("academic_records").insert(row).select().single();
    if (error) throw new Error(`Failed to create academic record: ${error.message}`);
    return mapAcademicRecordFromDb(data);
  }

  static async deleteAcademicRecord(id: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("academic_records").delete().eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { error } = await query;
    if (error) throw new Error(`Failed to delete academic record: ${error.message}`);
    return true;
  }

  /**
   * Batch upsert academic records in 50-item chunks.
   * Deduplicates input by (institution_id, student_id, academic_term, course_code).
   * Enforces exact unique constraint target: uq_academic_records_inst_stu_term_course.
   */
  static async upsertAcademicRecordsBatch(records: any[], institutionId: string) {
    if (!records || records.length === 0) return [];
    const supabase = getSupabaseClient();

    // Deduplicate input array by (student_id, academic_term, course_code) to prevent batch conflicts
    const dedupedMap = new Map<string, any>();
    for (const rec of records) {
      const key = `${String(rec.studentId).toUpperCase().trim()}|${rec.academicTerm}|${rec.courseCode}`;
      dedupedMap.set(key, rec);
    }

    const rows = Array.from(dedupedMap.values()).map((rec) => ({
      institution_id: institutionId,
      student_id: String(rec.studentId).toUpperCase().trim(),
      student_ref: rec.studentRef || null,
      class_id: rec.classId || null,
      class_ref: rec.classRef || null,
      academic_term: rec.academicTerm,
      semester: rec.semester !== undefined && rec.semester !== null ? Number(rec.semester) : null,
      study_year: rec.studyYear !== undefined && rec.studyYear !== null ? Number(rec.studyYear) : null,
      academic_year: rec.academicYear,
      course_code: rec.courseCode,
      course_name: rec.courseName,
      credits: Number(rec.credits || 0),
      attendance_percentage: rec.attendancePercentage !== undefined ? rec.attendancePercentage : null,
      lectures_attended: rec.lecturesAttended !== undefined ? rec.lecturesAttended : null,
      lectures_conducted: rec.lecturesConducted !== undefined ? rec.lecturesConducted : null,
      midterm_score: rec.midtermScore !== undefined ? rec.midtermScore : null,
      end_sem_score: rec.endSemScore !== undefined ? rec.endSemScore : null,
      internal_score: rec.internalScore !== undefined ? rec.internalScore : null,
      practical_score: rec.practicalScore !== undefined ? rec.practicalScore : null,
      total_marks: rec.totalMarks !== undefined ? rec.totalMarks : null,
      letter_grade: rec.letterGrade,
      grade_point: rec.gradePoint !== undefined ? rec.gradePoint : null,
      result_status: rec.resultStatus || "IN_PROGRESS",
      credits_earned: Number(rec.creditsEarned || 0),
      is_backlog: Boolean(rec.isBacklog),
      attempt_number: Number(rec.attemptNumber || 1),
      re_exam_status: rec.reExamStatus || "NOT_APPLICABLE",
      assessment_type: rec.assessmentType || "CONTINUOUS_EVALUATION",
      provenance_state: rec.provenanceState || "LIVE_OPERATIONAL",
      assignment_submission_rate: Number(rec.assignmentSubmissionRate || 0),
      assignments_completed: Number(rec.assignmentsCompleted || 0),
      total_assignments: Number(rec.totalAssignments || 0),
      lms_activity_hours_per_week: Number(rec.lmsActivityHoursPerWeek || 0),
      is_current_term: rec.isCurrentTerm !== undefined ? Boolean(rec.isCurrentTerm) : true,
      source_system: rec.sourceSystem,
      result_published_at: rec.resultPublishedAt ? new Date(rec.resultPublishedAt).toISOString() : null,
      verification_status: rec.verificationStatus || "UNVERIFIED",
      verified_at: rec.verifiedAt ? new Date(rec.verifiedAt).toISOString() : null,
      verified_by: rec.verifiedBy || null,
      updated_at: new Date().toISOString(),
    }));

    const CHUNK_SIZE = 50;
    const results: any[] = [];
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const { data, error } = await supabase
        .from("academic_records")
        .upsert(chunk, { onConflict: "institution_id,student_id,academic_term,course_code" })
        .select();
      if (error) throw new Error(`Supabase batch upsert academic records failed: ${error.message}`);
      if (data) results.push(...data.map(mapAcademicRecordFromDb));
    }
    return results;
  }

  static async getStudentAcademicHistory(studentId: string, institutionId: string) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("academic_records")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("student_id", studentId.toUpperCase().trim())
      .order("semester", { ascending: true })
      .order("academic_term", { ascending: true });
    if (error) throw new Error(`Failed to get student academic history: ${error.message}`);
    return (data || []).map(mapAcademicRecordFromDb);
  }

  static async getSubjectClassRecords(classId: string, courseCode: string, academicTerm: string, institutionId: string) {
    const supabase = getSupabaseClient();
    const variants = expandClassIdVariants(classId);
    const { data, error } = await supabase
      .from("academic_records")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("course_code", courseCode)
      .eq("academic_term", academicTerm)
      .in("class_id", variants);
    if (error) throw new Error(`Failed to get subject class records: ${error.message}`);
    return (data || []).map(mapAcademicRecordFromDb);
  }

  // --- DETAILED ASSESSMENTS ---
  static async createAssessment(assessment: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: assessment.institutionId,
      class_id: assessment.classId || null,
      class_ref: assessment.classRef || null,
      department_code: assessment.departmentCode,
      academic_term: assessment.academicTerm,
      study_year: Number(assessment.studyYear),
      semester: Number(assessment.semester),
      course_code: assessment.courseCode,
      course_name: assessment.courseName,
      assessment_type: assessment.assessmentType,
      title: assessment.title,
      max_marks: Number(assessment.maxMarks),
      weightage_percentage: assessment.weightagePercentage !== undefined && assessment.weightagePercentage !== null ? Number(assessment.weightagePercentage) : null,
      assessment_date: assessment.assessmentDate instanceof Date ? assessment.assessmentDate.toISOString().slice(0, 10) : String(assessment.assessmentDate).slice(0, 10),
      result_publication_date: assessment.resultPublicationDate ? new Date(assessment.resultPublicationDate).toISOString() : null,
      provenance_state: assessment.provenanceState || "LIVE_OPERATIONAL",
      created_by: assessment.createdBy || null,
    };
    const { data, error } = await supabase.from("assessments").insert(row).select().single();
    if (error) throw new Error(`Failed to create assessment: ${error.message}`);
    return mapAssessmentFromDb(data);
  }

  static async updateAssessment(id: string, updates: any, institutionId: string) {
    const supabase = getSupabaseClient();
    const rowUpdates: any = { updated_at: new Date().toISOString() };
    if (updates.title !== undefined) rowUpdates.title = updates.title;
    if (updates.maxMarks !== undefined) rowUpdates.max_marks = Number(updates.maxMarks);
    if (updates.weightagePercentage !== undefined) rowUpdates.weightage_percentage = updates.weightagePercentage;
    if (updates.assessmentDate !== undefined) rowUpdates.assessment_date = updates.assessmentDate instanceof Date ? updates.assessmentDate.toISOString().slice(0, 10) : updates.assessmentDate;
    if (updates.resultPublicationDate !== undefined) rowUpdates.result_publication_date = updates.resultPublicationDate ? new Date(updates.resultPublicationDate).toISOString() : null;

    const { data, error } = await supabase
      .from("assessments")
      .update(rowUpdates)
      .eq("institution_id", institutionId)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(`Failed to update assessment: ${error.message}`);
    return mapAssessmentFromDb(data);
  }

  static async getAssessmentById(id: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("assessments").select("*").eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Failed to get assessment: ${error.message}`);
    return data ? mapAssessmentFromDb(data) : null;
  }

  static async listAssessmentsByClassCourse(
    institutionId: string,
    options: {
      classId?: string;
      courseCode?: string;
      academicTerm?: string;
      departmentCode?: string;
      semester?: number;
    } = {}
  ) {
    const supabase = getSupabaseClient();
    let query = supabase.from("assessments").select("*").eq("institution_id", institutionId);
    if (options.classId) {
      const variants = expandClassIdVariants(options.classId);
      query = query.in("class_id", variants);
    }
    if (options.courseCode) query = query.eq("course_code", options.courseCode);
    if (options.academicTerm) query = query.eq("academic_term", options.academicTerm);
    if (options.departmentCode) query = query.eq("department_code", options.departmentCode);
    if (options.semester !== undefined) query = query.eq("semester", Number(options.semester));

    const { data, error } = await query.order("assessment_date", { ascending: false });
    if (error) throw new Error(`Failed to list assessments: ${error.message}`);
    return (data || []).map(mapAssessmentFromDb);
  }

  static async recordStudentAssessmentScore(score: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: score.institutionId,
      assessment_id: score.assessmentId,
      student_id: String(score.studentId).toUpperCase().trim(),
      student_ref: score.studentRef || null,
      marks_obtained: score.marksObtained !== undefined && score.marksObtained !== null ? Number(score.marksObtained) : null,
      submission_status: score.submissionStatus || "SUBMITTED",
      remarks: score.remarks || null,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from("student_assessment_scores")
      .upsert(row, { onConflict: "institution_id,assessment_id,student_id" })
      .select()
      .single();
    if (error) throw new Error(`Failed to record student assessment score: ${error.message}`);
    return mapStudentAssessmentScoreFromDb(data);
  }

  /**
   * Batch upsert student assessment scores in 50-item chunks.
   * Deduplicates input by (institution_id, assessment_id, student_id).
   */
  static async batchUpsertAssessmentScores(scores: any[], institutionId: string) {
    if (!scores || scores.length === 0) return [];
    const supabase = getSupabaseClient();

    // Deduplicate input array by assessment_id and student_id
    const dedupedMap = new Map<string, any>();
    for (const s of scores) {
      const key = `${s.assessmentId}|${String(s.studentId).toUpperCase().trim()}`;
      dedupedMap.set(key, s);
    }

    const rows = Array.from(dedupedMap.values()).map((s) => ({
      institution_id: institutionId,
      assessment_id: s.assessmentId,
      student_id: String(s.studentId).toUpperCase().trim(),
      student_ref: s.studentRef || null,
      marks_obtained: s.marksObtained !== undefined && s.marksObtained !== null ? Number(s.marksObtained) : null,
      submission_status: s.submissionStatus || "SUBMITTED",
      remarks: s.remarks || null,
      updated_at: new Date().toISOString(),
    }));

    const CHUNK_SIZE = 50;
    const results: any[] = [];
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const { data, error } = await supabase
        .from("student_assessment_scores")
        .upsert(chunk, { onConflict: "institution_id,assessment_id,student_id" })
        .select();
      if (error) throw new Error(`Batch upsert assessment scores failed: ${error.message}`);
      if (data) results.push(...data.map(mapStudentAssessmentScoreFromDb));
    }
    return results;
  }

  static async getStudentAssessmentHistory(
    studentId: string,
    institutionId: string,
    options: { academicTerm?: string; semester?: number } = {}
  ) {
    const supabase = getSupabaseClient();
    let query = supabase
      .from("student_assessment_scores")
      .select("*, assessments:assessment_id (id, title, course_code, course_name, max_marks, assessment_type, assessment_date, academic_term, semester)")
      .eq("institution_id", institutionId)
      .eq("student_id", studentId.toUpperCase().trim());

    const { data, error } = await query.order("recorded_timestamp", { ascending: false });
    if (error) throw new Error(`Failed to get student assessment history: ${error.message}`);

    let mapped = (data || []).map(mapStudentAssessmentScoreFromDb);
    if (options.academicTerm) {
      mapped = mapped.filter((m: any) => m.academicTerm === options.academicTerm);
    }
    if (options.semester !== undefined) {
      mapped = mapped.filter((m: any) => m.semester === options.semester);
    }
    return mapped;
  }

  /**
   * Computes statistical assessment metrics for a class assessment.
   * Dynamically resolves passing threshold from options, institution policy, or documented standard.
   */
  static async getClassAssessmentSummary(
    assessmentId: string,
    institutionId: string,
    options: {
      passingPercentage?: number;
      passingMarks?: number;
    } = {}
  ): Promise<IAssessmentSummary> {
    const supabase = getSupabaseClient();
    const { data: assessment, error: aErr } = await supabase
      .from("assessments")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("id", assessmentId)
      .maybeSingle();
    if (aErr) throw new Error(`Failed to lookup assessment: ${aErr.message}`);
    if (!assessment) throw new Error(`Assessment ${assessmentId} not found in institution ${institutionId}.`);

    const { data: scores, error: sErr } = await supabase
      .from("student_assessment_scores")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("assessment_id", assessmentId);
    if (sErr) throw new Error(`Failed to query assessment scores: ${sErr.message}`);

    const maxMarks = Number(assessment.max_marks);
    const scoreRows = scores || [];

    // Dynamically resolve passing criteria
    let passThreshold: number;
    let passingPercentage: number;
    let passingCriteriaSource: "EXPLICIT_MARKS" | "EXPLICIT_PERCENTAGE" | "INSTITUTION_POLICY" | "DEFAULT_STANDARD_40";

    if (options.passingMarks !== undefined) {
      passThreshold = Math.min(maxMarks, Math.max(0, options.passingMarks));
      passingPercentage = Number(((passThreshold / maxMarks) * 100).toFixed(1));
      passingCriteriaSource = "EXPLICIT_MARKS";
    } else if (options.passingPercentage !== undefined) {
      passingPercentage = Math.min(100, Math.max(0, options.passingPercentage));
      passThreshold = Number((maxMarks * (passingPercentage / 100)).toFixed(2));
      passingCriteriaSource = "EXPLICIT_PERCENTAGE";
    } else {
      // Query institution policy for passing rule
      const instConfig = await this.getInstitutionConfig(institutionId).catch(() => null);
      const configuredPct = instConfig?.institutionPolicy?.assessmentPassingPercentage || instConfig?.institutionPolicy?.minimumPassingPercentage;
      if (configuredPct !== undefined && !isNaN(Number(configuredPct))) {
        passingPercentage = Number(configuredPct);
        passThreshold = Number((maxMarks * (passingPercentage / 100)).toFixed(2));
        passingCriteriaSource = "INSTITUTION_POLICY";
      } else {
        // Standard academic default of 40%
        passingPercentage = 40.0;
        passThreshold = Number((maxMarks * 0.4).toFixed(2));
        passingCriteriaSource = "DEFAULT_STANDARD_40";
      }
    }

    let gradedCount = 0;
    let absentCount = 0;
    let pendingCount = 0;
    let totalMarks = 0;
    let highest: number | null = null;
    let lowest: number | null = null;
    let passingCount = 0;

    for (const r of scoreRows) {
      if (r.submission_status === "ABSENT") {
        absentCount++;
      } else if (r.submission_status === "PENDING") {
        pendingCount++;
      } else if (r.marks_obtained !== null && r.marks_obtained !== undefined) {
        gradedCount++;
        const m = Number(r.marks_obtained);
        totalMarks += m;
        if (highest === null || m > highest) highest = m;
        if (lowest === null || m < lowest) lowest = m;
        if (m >= passThreshold) passingCount++;
      }
    }

    const passRate = gradedCount > 0 ? Number(((passingCount / gradedCount) * 100).toFixed(1)) : null;

    return {
      assessmentId,
      title: assessment.title,
      maxMarks,
      totalSubmissions: scoreRows.length,
      gradedCount,
      absentCount,
      pendingCount,
      averageMarks: gradedCount > 0 ? Number((totalMarks / gradedCount).toFixed(2)) : null,
      highestMarks: highest,
      lowestMarks: lowest,
      passingCount,
      passingThreshold: passThreshold,
      passingPercentage,
      passRatePercentage: passRate,
      passingCriteriaSource,
    };
  }

  // --- ACADEMIC PERFORMANCE SNAPSHOTS (FOR GEMMA 4) ---
  static async createPerformanceSnapshot(snapshot: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: snapshot.institutionId,
      student_id: String(snapshot.studentId).toUpperCase().trim(),
      student_ref: snapshot.studentRef || null,
      class_id: snapshot.classId || null,
      class_ref: snapshot.classRef || null,
      department_code: snapshot.departmentCode,
      academic_term: snapshot.academicTerm,
      study_year: Number(snapshot.studyYear),
      semester: Number(snapshot.semester),
      subject_code: snapshot.subjectCode || null,
      snapshot_timestamp: snapshot.snapshotTimestamp ? new Date(snapshot.snapshotTimestamp).toISOString() : new Date().toISOString(),
      snapshot_checkpoint: snapshot.snapshotCheckpoint || "PRE_MIDTERM",
      attendance_percentage: snapshot.attendancePercentage !== undefined ? snapshot.attendancePercentage : null,
      lectures_attended: snapshot.lecturesAttended !== undefined ? snapshot.lecturesAttended : null,
      lectures_conducted: snapshot.lecturesConducted !== undefined ? snapshot.lecturesConducted : null,
      internal_marks_available: snapshot.internalMarksAvailable !== undefined ? snapshot.internalMarksAvailable : null,
      max_internal_marks_available: snapshot.maxInternalMarksAvailable !== undefined ? snapshot.maxInternalMarksAvailable : null,
      assignment_submission_rate: snapshot.assignmentSubmissionRate !== undefined ? snapshot.assignmentSubmissionRate : null,
      assignments_completed: snapshot.assignmentsCompleted !== undefined ? snapshot.assignmentsCompleted : null,
      total_assignments: snapshot.totalAssignments !== undefined ? snapshot.totalAssignments : null,
      lms_activity_hours_per_week: snapshot.lmsActivityHoursPerWeek !== undefined ? snapshot.lmsActivityHoursPerWeek : null,
      previous_semester_sgpa: snapshot.previousSemesterSgpa !== undefined ? snapshot.previousSemesterSgpa : null,
      cumulative_cgpa: snapshot.cumulativeCgpa !== undefined ? snapshot.cumulativeCgpa : null,
      active_backlogs_count: snapshot.activeBacklogsCount !== undefined ? snapshot.activeBacklogsCount : null,
      data_completeness_score: Number(snapshot.dataCompletenessScore !== undefined ? snapshot.dataCompletenessScore : 1.0),
      feature_payload: snapshot.featurePayload || {},
      provenance_state: snapshot.provenanceState || "LIVE_OPERATIONAL",
      is_immutable: true,
      version: Number(snapshot.version || 1),
    };

    const { data, error } = await supabase
      .from("academic_performance_snapshots")
      .insert(row)
      .select()
      .single();
    if (error) throw new Error(`Failed to create academic performance snapshot: ${error.message}`);
    return mapPerformanceSnapshotFromDb(data);
  }

  static async getSnapshotById(id: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("academic_performance_snapshots").select("*").eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Failed to get snapshot: ${error.message}`);
    return data ? mapPerformanceSnapshotFromDb(data) : null;
  }

  static async getStudentSnapshotHistory(studentId: string, institutionId: string, checkpoint?: string) {
    const supabase = getSupabaseClient();
    let query = supabase
      .from("academic_performance_snapshots")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("student_id", studentId.toUpperCase().trim());
    if (checkpoint) query = query.eq("snapshot_checkpoint", checkpoint);
    const { data, error } = await query.order("snapshot_timestamp", { ascending: false });
    if (error) throw new Error(`Failed to get student snapshots: ${error.message}`);
    return (data || []).map(mapPerformanceSnapshotFromDb);
  }

  static async getSnapshotsByCheckpoint(
    institutionId: string,
    checkpoint: string,
    filter: { academicTerm?: string; semester?: number; departmentCode?: string } = {}
  ) {
    const supabase = getSupabaseClient();
    let query = supabase
      .from("academic_performance_snapshots")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("snapshot_checkpoint", checkpoint);
    if (filter.academicTerm) query = query.eq("academic_term", filter.academicTerm);
    if (filter.semester !== undefined) query = query.eq("semester", Number(filter.semester));
    if (filter.departmentCode) query = query.eq("department_code", filter.departmentCode);
    const { data, error } = await query.order("snapshot_timestamp", { ascending: false });
    if (error) throw new Error(`Failed to get snapshots by checkpoint: ${error.message}`);
    return (data || []).map(mapPerformanceSnapshotFromDb);
  }

  static async attachSnapshotOutcome(
    snapshotId: string,
    outcomeData: ISnapshotOutcomeAttachment,
    institutionId: string
  ) {
    const supabase = getSupabaseClient();
    const rowUpdates: any = {
      actual_outcome_status: outcomeData.actualOutcomeStatus,
      actual_outcome_published_at: outcomeData.actualOutcomePublishedAt instanceof Date
        ? outcomeData.actualOutcomePublishedAt.toISOString()
        : new Date(outcomeData.actualOutcomePublishedAt).toISOString(),
      outcome_recorded_at: new Date().toISOString(),
    };
    if (outcomeData.actualFinalGrade !== undefined) rowUpdates.actual_final_grade = outcomeData.actualFinalGrade;
    if (outcomeData.actualTotalMarks !== undefined) rowUpdates.actual_total_marks = outcomeData.actualTotalMarks;

    const { data, error } = await supabase
      .from("academic_performance_snapshots")
      .update(rowUpdates)
      .eq("institution_id", institutionId)
      .eq("id", snapshotId)
      .select()
      .single();

    if (error) throw new Error(`Failed to attach outcome to snapshot: ${error.message}`);
    return mapPerformanceSnapshotFromDb(data);
  }

  /**
   * Retrieves snapshots strictly eligible for Gemma AI risk training.
   * Enforces:
   * 1. Mandatory institution scoping.
   * 2. Strict provenance filter: Only VERIFIED_HISTORICAL and LIVE_OPERATIONAL.
   * 3. Completely excludes SYNTHETIC_DEMO and IMPORTED_UNVERIFIED to avoid data pollution.
   * 4. Actual outcome status must be populated and verified final (PASS, FAIL, DETAINED, WITHDRAWN - not PENDING).
   * 5. Outcome publication timestamp must exist and satisfy temporal integrity (published >= snapshot_timestamp).
   * Note: The existence of this retrieval method provides query capability and validation for training-eligible records,
   * but does NOT imply that the returned dataset has sufficient sample size or class balance for fine-tuning Gemma.
   */
  static async getTrainingEligibleSnapshots(
    institutionId: string,
    filter: { departmentCode?: string; checkpoint?: string; limit?: number } = {}
  ) {
    if (!institutionId || institutionId.trim() === "") {
      throw new Error("institutionId is mandatory for training eligible snapshot retrieval.");
    }
    const supabase = getSupabaseClient();

    let query = supabase
      .from("academic_performance_snapshots")
      .select("*")
      .eq("institution_id", institutionId)
      .in("provenance_state", ["VERIFIED_HISTORICAL", "LIVE_OPERATIONAL"])
      .in("actual_outcome_status", ["PASS", "FAIL", "DETAINED", "WITHDRAWN"])
      .not("actual_outcome_published_at", "is", null);

    if (filter.departmentCode) query = query.eq("department_code", filter.departmentCode);
    if (filter.checkpoint) query = query.eq("snapshot_checkpoint", filter.checkpoint);

    const limit = Math.min(2000, Math.max(1, filter.limit || 500));
    const { data, error } = await query.order("snapshot_timestamp", { ascending: false }).limit(limit);
    if (error) throw new Error(`Failed to get training eligible snapshots: ${error.message}`);

    // Verify temporal anti-leakage integrity and confirmed final outcome
    const validRows = (data || []).filter((r: any) => {
      if (!r.actual_outcome_status || r.actual_outcome_status === "PENDING") return false;
      if (!r.actual_outcome_published_at || !r.snapshot_timestamp) return false;
      const pubTime = new Date(r.actual_outcome_published_at).getTime();
      const snapTime = new Date(r.snapshot_timestamp).getTime();
      return pubTime >= snapTime;
    });

    return validRows.map(mapPerformanceSnapshotFromDb);
  }

  // --- RISK PREDICTIONS ---
  static async recordRiskPrediction(pred: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: pred.institutionId,
      student_id: String(pred.studentId).toUpperCase().trim(),
      student_ref: pred.studentRef || null,
      class_id: pred.classId || null,
      target_type: pred.targetType || "SEMESTER_FAILURE",
      target_subject_code: pred.targetSubjectCode || null,
      target_semester: pred.targetSemester !== undefined && pred.targetSemester !== null ? Number(pred.targetSemester) : null,
      predicted_risk_score: pred.predictedRiskScore !== undefined && pred.predictedRiskScore !== null
        ? Number(pred.predictedRiskScore)
        : (pred.riskScore !== undefined && pred.riskScore !== null ? Number(pred.riskScore) : null),
      predicted_failure_probability: pred.predictedFailureProbability !== undefined && pred.predictedFailureProbability !== null ? Number(pred.predictedFailureProbability) : null,
      risk_level: pred.riskLevel || "LOW",
      confidence_score: pred.confidenceScore !== undefined && pred.confidenceScore !== null ? Number(pred.confidenceScore) : null,
      model_provider: pred.modelProvider || "DETERMINISTIC_RULE_ENGINE",
      model_name: pred.modelName || "CanonicalRiskService",
      model_version: pred.modelVersion || "rule-v2.0",
      feature_snapshot_id: pred.featureSnapshotId || null,
      prediction_timestamp: pred.predictionTimestamp ? new Date(pred.predictionTimestamp).toISOString() : new Date().toISOString(),
      prediction_horizon: pred.predictionHorizon || "END_OF_TERM",
      data_quality_status: pred.dataQualityStatus || "SUFFICIENT",
      explanation: pred.explanation || null,
      contributing_factors: Array.isArray(pred.contributingFactors) ? pred.contributingFactors : [],
      recommended_interventions: Array.isArray(pred.recommendedInterventions)
        ? pred.recommendedInterventions
        : (Array.isArray(pred.recommendedActions) ? pred.recommendedActions : []),
      assessed_by_role: pred.assessedByRole || null,
      assessed_by_user_id: pred.assessedByUserId || null,
      calibration_version: pred.calibrationVersion || null,
    };

    const { data, error } = await supabase
      .from("risk_predictions")
      .insert(row)
      .select()
      .single();
    if (error) throw new Error(`Failed to record risk prediction: ${error.message}`);
    return mapRiskPredictionFromDb(data);
  }

  static async getRiskPredictionById(id: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("risk_predictions").select("*").eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Failed to get risk prediction: ${error.message}`);
    return data ? mapRiskPredictionFromDb(data) : null;
  }

  static async getLatestRiskPrediction(studentId: string, institutionId: string, targetType?: string) {
    const supabase = getSupabaseClient();
    let query = supabase
      .from("risk_predictions")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("student_id", studentId.toUpperCase().trim());

    if (targetType) query = query.eq("target_type", targetType);
    const { data, error } = await query
      .order("prediction_timestamp", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(`Failed to get latest risk prediction: ${error.message}`);
    return data ? mapRiskPredictionFromDb(data) : null;
  }

  static async getStudentRiskHistory(studentId: string, institutionId: string, limit = 20) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("risk_predictions")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("student_id", studentId.toUpperCase().trim())
      .order("prediction_timestamp", { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Failed to get student risk history: ${error.message}`);
    return (data || []).map(mapRiskPredictionFromDb);
  }

  static async listRiskPredictionsByStudent(studentId: string, institutionId: string, limit = 20) {
    return this.getStudentRiskHistory(studentId, institutionId, limit);
  }

  static async listRiskPredictions(filter: {
    institutionId: string;
    riskLevel?: string;
    targetType?: string;
    classId?: string;
    limit?: number;
  }) {
    const supabase = getSupabaseClient();
    let query = supabase
      .from("risk_predictions")
      .select("*")
      .eq("institution_id", filter.institutionId);

    if (filter.riskLevel && filter.riskLevel !== "ALL") query = query.eq("risk_level", filter.riskLevel);
    if (filter.targetType && filter.targetType !== "ALL") query = query.eq("target_type", filter.targetType);
    if (filter.classId) {
      const variants = expandClassIdVariants(filter.classId);
      query = query.in("class_id", variants);
    }

    const limit = Math.min(1000, Math.max(1, filter.limit || 100));
    const { data, error } = await query
      .order("prediction_timestamp", { ascending: false })
      .limit(limit);

    if (error) throw new Error(`Failed to list risk predictions: ${error.message}`);
    return (data || []).map(mapRiskPredictionFromDb);
  }

  static async getClassRiskSummary(classId: string, institutionId: string) {
    const supabase = getSupabaseClient();
    const variants = expandClassIdVariants(classId);

    const { data: students, error } = await supabase
      .from("students")
      .select("current_risk_level, status")
      .eq("institution_id", institutionId)
      .eq("status", "ENROLLED")
      .in("class_id", variants);

    if (error) throw new Error(`Failed to get class risk summary: ${error.message}`);

    let critical = 0;
    let moderate = 0;
    let low = 0;
    let unassessed = 0;

    for (const s of students || []) {
      const lvl = (s.current_risk_level || "").toUpperCase();
      if (lvl === "CRITICAL") critical++;
      else if (lvl === "MODERATE") moderate++;
      else if (lvl === "LOW") low++;
      else unassessed++;
    }

    const total = (students || []).length;
    return {
      classId,
      totalStudents: total,
      critical,
      moderate,
      low,
      unassessed,
      assessedCount: critical + moderate + low,
      criticalRatePct: total > 0 ? Number(((critical / total) * 100).toFixed(1)) : 0,
    };
  }

  static async getDepartmentRiskSummary(departmentCode: string, institutionId: string) {
    const supabase = getSupabaseClient();
    const aliases = getDatabaseDepartmentAliases(departmentCode);

    let query = supabase
      .from("students")
      .select("current_risk_level, status")
      .eq("institution_id", institutionId)
      .eq("status", "ENROLLED");

    if (aliases.length > 0) {
      query = query.in("department", aliases);
    } else {
      query = query.or(`department_code.eq.${departmentCode},department.ilike.%${departmentCode}%`);
    }

    const { data: students, error } = await query;
    if (error) throw new Error(`Failed to get department risk summary: ${error.message}`);

    let critical = 0;
    let moderate = 0;
    let low = 0;
    let unassessed = 0;

    for (const s of students || []) {
      const lvl = (s.current_risk_level || "").toUpperCase();
      if (lvl === "CRITICAL") critical++;
      else if (lvl === "MODERATE") moderate++;
      else if (lvl === "LOW") low++;
      else unassessed++;
    }

    const total = (students || []).length;
    return {
      departmentCode,
      totalStudents: total,
      critical,
      moderate,
      low,
      unassessed,
      assessedCount: critical + moderate + low,
      criticalRatePct: total > 0 ? Number(((critical / total) * 100).toFixed(1)) : 0,
    };
  }

  // --- INTERVENTIONS ---
  static async listInterventions(filter: any) {
    const supabase = getSupabaseClient();
    let query = supabase.from("interventions").select("*");
    if (filter.institutionId) query = query.eq("institution_id", filter.institutionId);
    if (filter.studentId) query = query.eq("student_id", filter.studentId.toUpperCase().trim());
    if (filter.status && filter.status !== "ALL") {
      const statuses = String(filter.status).split(",").map((s) => s.trim());
      if (statuses.length === 1) query = query.eq("status", statuses[0]);
      else query = query.in("status", statuses);
    }
    if (filter.priority && filter.priority !== "ALL") query = query.eq("priority", filter.priority);
    if (filter.type && filter.type !== "ALL") query = query.eq("intervention_type", filter.type);
    if (filter.assignedStaffEmail) query = query.eq("assigned_staff_email", filter.assignedStaffEmail.toLowerCase().trim());

    const { data, error } = await query.order("session_date", { ascending: false });
    if (error) throw new Error(`Failed to list interventions: ${error.message}`);

    const rawRows = data || [];
    const uniqueStudentIds = Array.from(
      new Set(rawRows.map((r: any) => String(r.student_id || "").toUpperCase().trim()).filter(Boolean))
    );

    const studentLookup = new Map<string, any>();
    if (uniqueStudentIds.length > 0) {
      let stuQuery = supabase.from("students").select("*").in("student_id", uniqueStudentIds);
      if (filter.institutionId) stuQuery = stuQuery.eq("institution_id", filter.institutionId);
      const { data: stuData } = await stuQuery;
      for (const s of stuData || []) {
        const mapped = mapStudentFromDb(s);
        if (mapped?.studentId) {
          studentLookup.set(String(mapped.studentId).toUpperCase().trim(), mapped);
        }
      }
    }

    let mappedItems = rawRows.map((row: any) => mapInterventionFromDb(row, studentLookup));

    if (filter.department && filter.department !== "ALL") {
      mappedItems = mappedItems.filter((item: any) =>
        isCanonicalDepartmentMatch(item.department, filter.department)
      );
    }

    if (filter.classId) {
      const expandedVariants = new Set(expandClassIdVariants(filter.classId).map((v) => v.toLowerCase()));
      mappedItems = mappedItems.filter((item: any) => {
        const stu = studentLookup.get(String(item.studentId || "").toUpperCase().trim());
        const stuClassId = String(stu?.classId || "").toLowerCase();
        return (
          expandedVariants.has(stuClassId) ||
          (filter.staffEmailFallback && String(item.assignedStaffEmail || "").toLowerCase() === String(filter.staffEmailFallback).toLowerCase())
        );
      });
    }

    if (filter.search && String(filter.search).trim()) {
      const qNorm = normalizeSearchText(filter.search);
      const qTokens = qNorm.split(" ").filter(Boolean);
      mappedItems = mappedItems.filter((item: any) => {
        const stu = studentLookup.get(String(item.studentId || "").toUpperCase().trim());
        if (stu && scoreStudentSearchMatch(stu, filter.search) > 0) return true;
        const composite = normalizeSearchText(
          `${item.studentName || ""} ${item.studentId || ""} ${item.title || ""} ${item.assignedStaffName || ""} ${item.assignedStaffEmail || ""} ${item.mentorName || ""} ${item.department || ""} ${item.notes || ""}`
        );
        return qTokens.every((tok: string) => composite.includes(tok));
      });
    }

    return mappedItems;
  }

  static async findInterventionById(id: string, institutionId?: string) {
    const supabase = getSupabaseClient();
    let query = supabase.from("interventions").select("*").eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Failed to find intervention: ${error.message}`);
    if (!data) return null;

    const studentLookup = new Map<string, any>();
    if (data.student_id) {
      let stuQuery = supabase.from("students").select("*").eq("student_id", String(data.student_id).toUpperCase().trim());
      if (institutionId) stuQuery = stuQuery.eq("institution_id", institutionId);
      const { data: stuRow } = await stuQuery.maybeSingle();
      if (stuRow) {
        const mappedStu = mapStudentFromDb(stuRow);
        studentLookup.set(String(mappedStu.studentId).toUpperCase().trim(), mappedStu);
      }
    }
    return mapInterventionFromDb(data, studentLookup);
  }

  static async createIntervention(inv: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: inv.institutionId,
      student_id: inv.studentId.toUpperCase().trim(),
      title: inv.title,
      department: inv.department,
      mentor_name: inv.mentorName,
      assigned_staff_id: inv.assignedStaffId,
      assigned_staff_name: inv.assignedStaffName,
      assigned_staff_email: inv.assignedStaffEmail?.toLowerCase().trim(),
      assigned_staff_role: inv.assignedStaffRole,
      intervention_type: inv.interventionType,
      priority: inv.priority,
      status: inv.status || "OPEN",
      session_date: (inv.sessionDate ? new Date(inv.sessionDate) : new Date()).toISOString(),
      due_date: inv.dueDate ? new Date(inv.dueDate).toISOString() : null,
      notes: inv.notes,
      action_items: inv.actionItems || [],
      linked_risk_score: inv.linkedRiskScore !== undefined && inv.linkedRiskScore !== null ? Number(inv.linkedRiskScore) : null,
      linked_risk_level: inv.linkedRiskLevel,
      trigger_reason: inv.triggerReason,
      follow_ups: inv.followUps || [],
      baseline_snapshot: inv.baselineSnapshot || null,
    };
    const { data, error } = await supabase.from("interventions").insert(row).select().single();
    if (error) throw new Error(`Failed to create intervention: ${error.message}`);
    return mapInterventionFromDb(data);
  }

  static async updateIntervention(id: string, updates: any, institutionId?: string) {
    const supabase = getSupabaseClient();
    const rowUpdates: any = { updated_at: new Date().toISOString() };
    if (updates.status !== undefined) rowUpdates.status = updates.status;
    if (updates.notes !== undefined) rowUpdates.notes = updates.notes;
    if (updates.outcomeSummary !== undefined) rowUpdates.outcome_summary = updates.outcomeSummary;
    if (updates.completedAt !== undefined) rowUpdates.completed_at = updates.completedAt?.toISOString();
    if (updates.completedBy !== undefined) rowUpdates.completed_by = updates.completedBy;
    if (updates.completionNotes !== undefined) rowUpdates.completion_notes = updates.completionNotes;
    if (updates.finalOutcome !== undefined) rowUpdates.final_outcome = updates.finalOutcome;
    if (updates.followUps !== undefined) rowUpdates.follow_ups = updates.followUps;

    let query = supabase.from("interventions").update(rowUpdates).eq("id", id);
    if (institutionId) query = query.eq("institution_id", institutionId);
    const { data, error } = await query.select().single();
    if (error) throw new Error(`Failed to update intervention: ${error.message}`);
    return mapInterventionFromDb(data);
  }

  /**
   * Atomically appends a follow-up entry to an intervention using PostgreSQL RPC function.
   * Completely eliminates read-modify-write race conditions under concurrent submissions.
   */
  static async addFollowUpEntry(
    interventionId: string,
    followUp: IFollowUpEntry,
    institutionId: string
  ) {
    const supabase = getSupabaseClient();
    const payload = {
      ...followUp,
      date: followUp.date instanceof Date ? followUp.date.toISOString() : followUp.date,
      createdAt: new Date().toISOString(),
      nextFollowUpDate: followUp.nextFollowUpDate instanceof Date ? followUp.nextFollowUpDate.toISOString() : followUp.nextFollowUpDate,
    };

    const { data, error } = await supabase.rpc("fn_append_intervention_follow_up", {
      p_institution_id: institutionId,
      p_intervention_id: interventionId,
      p_follow_up: payload,
    });

    if (error) {
      throw new Error(`Failed to add follow-up entry: ${error.message}`);
    }

    return mapInterventionFromDb(data);
  }

  static async updateInterventionOutcome(
    interventionId: string,
    outcomeData: {
      finalOutcome: string;
      outcomeSummary?: string;
      completedBy?: string;
      completionNotes?: string;
      postOutcomeSnapshot?: Record<string, any>;
    },
    institutionId: string
  ) {
    const supabase = getSupabaseClient();
    const rowUpdates: any = {
      status: "COMPLETED",
      final_outcome: outcomeData.finalOutcome,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (outcomeData.outcomeSummary !== undefined) rowUpdates.outcome_summary = outcomeData.outcomeSummary;
    if (outcomeData.completedBy !== undefined) rowUpdates.completed_by = outcomeData.completedBy;
    if (outcomeData.completionNotes !== undefined) rowUpdates.completion_notes = outcomeData.completionNotes;
    if (outcomeData.postOutcomeSnapshot !== undefined) rowUpdates.post_outcome_snapshot = outcomeData.postOutcomeSnapshot;

    const { data, error } = await supabase
      .from("interventions")
      .update(rowUpdates)
      .eq("institution_id", institutionId)
      .eq("id", interventionId)
      .select()
      .single();

    if (error) throw new Error(`Failed to update intervention outcome: ${error.message}`);
    return mapInterventionFromDb(data);
  }

  // --- AUDIT LOGS ---
  static async recordAuditLog(log: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: log.institutionId,
      actor_id: log.actorId,
      actor_email: log.actorEmail.toLowerCase().trim(),
      actor_role: log.actorRole,
      action: log.action,
      resource_type: log.resourceType,
      resource_id: log.resourceId,
      details: log.details || {},
      ip_address: log.ipAddress,
      user_agent: log.userAgent,
    };
    const { error } = await supabase.from("audit_logs").insert(row);
    if (error) console.error("[Supabase Audit Log Error]:", error.message);
  }

  static async writeAuditLog(log: any) {
    return this.recordAuditLog(log);
  }

  static async queryAuditLogs(filter: {
    institutionId: string;
    actorEmail?: string;
    resourceType?: string;
    resourceId?: string;
    limit?: number;
    page?: number;
  }) {
    const supabase = getSupabaseClient();
    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(500, Math.max(1, filter.limit || 50));
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from("audit_logs")
      .select("*", { count: "exact" })
      .eq("institution_id", filter.institutionId);

    if (filter.actorEmail) query = query.eq("actor_email", filter.actorEmail.toLowerCase().trim());
    if (filter.resourceType) query = query.eq("resource_type", filter.resourceType);
    if (filter.resourceId) query = query.eq("resource_id", filter.resourceId);

    query = query.order("created_at", { ascending: false }).range(from, to);

    const { data, count, error } = await query;
    if (error) throw new Error(`Failed to query audit logs: ${error.message}`);

    const total = count || 0;
    return {
      data: (data || []).map(mapAuditLogFromDb),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // --- INSTITUTION CONFIGS ---
  static async getInstitutionConfig(institutionId: string) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("institution_configs")
      .select("*")
      .eq("institution_id", institutionId)
      .maybeSingle();
    if (error) throw new Error(`Failed to get config: ${error.message}`);
    if (!data) return null;
    return {
      institutionId: data.institution_id,
      activeAcademicTerm: data.active_academic_term,
      riskThresholds: data.risk_thresholds,
      institutionPolicy: data.institution_policy,
      updatedBy: data.updated_by,
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at),
    };
  }

  static async upsertInstitutionConfig(config: any) {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: config.institutionId,
      active_academic_term: config.activeAcademicTerm,
      risk_thresholds: config.riskThresholds || {},
      institution_policy: config.institutionPolicy || {},
      updated_by: config.updatedBy,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from("institution_configs")
      .upsert(row, { onConflict: "institution_id" })
      .select()
      .single();
    if (error) throw new Error(`Failed to upsert config: ${error.message}`);
    return data;
  }

  // --- INSTITUTION ERP CONFIGS & SYNC LOGS (A4 TABLES 12 & 13) ---
  static async getInstitutionERPConfig(institutionId: string): Promise<IInstitutionERPConfig | null> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("institution_erp_configs")
      .select("*")
      .eq("institution_id", institutionId)
      .maybeSingle();

    if (error) throw new Error(`Failed to get institution ERP config: ${error.message}`);
    return data ? mapInstitutionERPConfigFromDb(data) : null;
  }

  static async upsertInstitutionERPConfig(config: any): Promise<IInstitutionERPConfig> {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: config.institutionId,
      provider: config.provider || config.providerType || "GENERIC_REST",
      api_endpoint: config.apiEndpoint || config.endpointUrl || null,
      api_key_encrypted: config.apiKeyEncrypted || config.encryptedCredentials || null,
      auth_type: config.authType || "API_KEY",
      sync_frequency: config.syncFrequency || "DAILY",
      last_sync_at: config.lastSyncAt ? new Date(config.lastSyncAt).toISOString() : null,
      sync_status: config.syncStatus || config.lastSyncStatus || "IDLE",
      field_mappings: config.fieldMappings || {},
      is_enabled: config.isEnabled !== undefined ? Boolean(config.isEnabled) : config.isActive !== undefined ? Boolean(config.isActive) : false,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("institution_erp_configs")
      .upsert(row, { onConflict: "institution_id" })
      .select()
      .single();

    if (error) throw new Error(`Failed to upsert institution ERP config: ${error.message}`);
    return mapInstitutionERPConfigFromDb(data);
  }

  static async recordERPSyncLog(log: any): Promise<IERPSyncLog> {
    const supabase = getSupabaseClient();
    const row = {
      institution_id: log.institutionId,
      trigger_type: log.triggerType || log.syncMode || "MANUAL",
      status: log.status || "SUCCESS",
      records_processed: log.recordsProcessed !== undefined ? Number(log.recordsProcessed) : Number(log.metrics?.discovered || 0),
      records_created: log.recordsCreated !== undefined ? Number(log.recordsCreated) : Number(log.metrics?.inserted || 0),
      records_updated: log.recordsUpdated !== undefined ? Number(log.recordsUpdated) : Number(log.metrics?.updated || 0),
      records_failed: log.recordsFailed !== undefined ? Number(log.recordsFailed) : Number(log.metrics?.failed || 0),
      error_details: log.errorDetails || (log.diagnostics ? { diagnostics: log.diagnostics } : {}),
      duration_ms: log.durationMs !== undefined ? Number(log.durationMs) : 0,
      created_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("erp_sync_logs")
      .insert(row)
      .select()
      .single();

    if (error) throw new Error(`Failed to record ERP sync log: ${error.message}`);
    return mapERPSyncLogFromDb(data);
  }

  static async listERPSyncLogs(institutionId: string, limit = 50): Promise<IERPSyncLog[]> {
    const supabase = getSupabaseClient();
    const safeLimit = Math.min(200, Math.max(1, limit));
    const { data, error } = await supabase
      .from("erp_sync_logs")
      .select("*")
      .eq("institution_id", institutionId)
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (error) throw new Error(`Failed to list ERP sync logs: ${error.message}`);
    return (data || []).map(mapERPSyncLogFromDb);
  }

  // --- DASHBOARD & ANALYTICS ---
  static async getDashboardStats(session: any) {
    const supabase = getSupabaseClient();

    const defaultStudentColumns = "id, student_id, first_name, last_name, email, department, status, current_risk_level, current_risk_score, current_cgpa, current_gpa, current_sgpa, attendance_rate, assignment_submission_rate, lms_activity_hours_per_week, class_id, division, academic_year, assigned_mentor_email, active_backlogs_count, provenance_state, is_insufficient_data";

    const buildScopedStudentQuery = (columns = defaultStudentColumns, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) => {
      let q = supabase
        .from("students")
        .select(columns, options)
        .eq("institution_id", session.institutionId)
        .eq("status", "ENROLLED");

      if (session.role === "FACULTY_MEMBER") {
        if (session.assignedClassId) {
          const variants = expandClassIdVariants(session.assignedClassId);
          q = q.in("class_id", variants);
        } else if (session.assignedDivision && session.assignedAcademicYear) {
          q = q.eq("division", session.assignedDivision).eq("academic_year", session.assignedAcademicYear);
          if (session.department) {
            const aliases = getDatabaseDepartmentAliases(session.department);
            if (aliases.length > 0) q = q.in("department", aliases);
          }
        } else if (session.department) {
          const aliases = getDatabaseDepartmentAliases(session.department);
          if (aliases.length > 0) q = q.in("department", aliases);
        }
      } else if (session.role === "DEPARTMENT_HEAD") {
        if (session.department) {
          const aliases = getDatabaseDepartmentAliases(session.department);
          if (aliases.length > 0) {
            q = q.in("department", aliases);
          } else {
            q = q.ilike("department", `%${session.department}%`);
          }
        }
      } else if (session.role === "MENTOR" || session.role === "FACULTY_MENTOR") {
        q = q.eq("assigned_mentor_email", session.email.toLowerCase().trim());
      }
      return q;
    };

    let invQuery = supabase
      .from("interventions")
      .select("id, status, due_date, department, assigned_staff_email")
      .eq("institution_id", session.institutionId);

    if (session.role === "FACULTY_MEMBER" || session.role === "DEPARTMENT_HEAD") {
      if (session.department) {
        const aliases = getDatabaseDepartmentAliases(session.department);
        if (aliases.length > 0) {
          invQuery = invQuery.in("department", aliases);
        }
      }
    } else if (session.role === "MENTOR" || session.role === "FACULTY_MENTOR") {
      invQuery = invQuery.eq("assigned_staff_email", session.email.toLowerCase().trim());
    }

    const classesQuery = supabase
      .from("classes")
      .select("*")
      .eq("institution_id", session.institutionId)
      .neq("status", "ARCHIVED");

    const countQuery = buildScopedStudentQuery("id", { count: "exact", head: true });
    const [countRes, invsRes, classesRes] = await Promise.all([countQuery, invQuery, classesQuery]);
    if (countRes.error) throw new Error(`Supabase student count failed: ${countRes.error.message}`);
    if (invsRes.error) throw new Error(`Supabase interventions stats failed: ${invsRes.error.message}`);

    const totalMonitoredStudents = countRes.count || 0;
    const CHUNK_SIZE = 1000;
    const numChunks = Math.max(1, Math.ceil(totalMonitoredStudents / CHUNK_SIZE));
    const chunkPromises = [];
    for (let c = 0; c < numChunks; c++) {
      const from = c * CHUNK_SIZE;
      const to = from + CHUNK_SIZE - 1;
      chunkPromises.push(buildScopedStudentQuery().range(from, to));
    }

    const chunkResults = await Promise.all(chunkPromises);
    const rawStudentRows: any[] = [];
    for (const cr of chunkResults) {
      if (cr.error) throw new Error(`Supabase students stats chunk failed: ${cr.error.message}`);
      if (cr.data) rawStudentRows.push(...cr.data);
    }

    const students = rawStudentRows.map((row: any) => ({
      ...row,
      department: row.department ? resolveCanonicalDepartmentName(row.department) : row.department,
    }));
    const interventions = invsRes.data || [];
    const dbClasses = (classesRes.data || []).map(mapClassFromDb);
    const now = new Date();

    let criticalCount = 0;
    let moderateCount = 0;
    let lowCount = 0;
    let unassessedCount = 0;
    let chronicAbsenteeismCount = 0;
    let totalActiveBacklogs = 0;
    let studentsWithBacklogsCount = 0;

    let totalGpa = 0;
    let countGpa = 0;
    let totalSgpa = 0;
    let countSgpa = 0;
    let totalAttendance = 0;
    let countAttendance = 0;
    let totalLmsHours = 0;
    let countLmsHours = 0;
    let totalAssignmentRate = 0;
    let countAssignmentRate = 0;

    let cgpaBelow5 = 0;
    let cgpa5to6 = 0;
    let cgpa6to7 = 0;
    let cgpa7to8 = 0;
    let cgpa8to9 = 0;
    let cgpa9to10 = 0;

    let backlogs0 = 0;
    let backlogs1 = 0;
    let backlogs2 = 0;
    let backlogs3Plus = 0;

    let countFY = 0;
    let countSY = 0;
    let countTY = 0;
    let countLY = 0;

    for (const s of students) {
      const canonicalRisk = CanonicalRiskService.resolveCanonicalRisk({
        studentId: s.student_id,
        currentRiskScore: s.current_risk_score,
        currentRiskLevel: s.current_risk_level,
        currentCgpa: s.current_cgpa,
        current_cgpa: s.current_cgpa,
        currentGpa: s.current_gpa,
        current_gpa: s.current_gpa,
        attendanceRate: s.attendance_rate,
        attendance_rate: s.attendance_rate,
        activeBacklogsCount: s.active_backlogs_count,
        active_backlogs_count: s.active_backlogs_count,
        semester: s.semester,
        lastAssessmentDate: s.last_assessment_date,
        isInsufficientData: s.is_insufficient_data,
      });

      if (canonicalRisk.riskClassification === "CRITICAL") criticalCount++;
      else if (canonicalRisk.riskClassification === "MODERATE") moderateCount++;
      else if (canonicalRisk.riskClassification === "LOW") lowCount++;
      else unassessedCount++;

      const backlogs = Number(s.active_backlogs_count || 0);
      totalActiveBacklogs += backlogs;
      if (backlogs > 0) {
        studentsWithBacklogsCount++;
      }

      if (backlogs === 0) backlogs0++;
      else if (backlogs === 1) backlogs1++;
      else if (backlogs === 2) backlogs2++;
      else backlogs3Plus++;

      const yr = (s.academic_year || s.academicYear || "").toUpperCase();
      if (yr === "FY" || yr === "FIRST YEAR" || yr === "1") countFY++;
      else if (yr === "SY" || yr === "SECOND YEAR" || yr === "2") countSY++;
      else if (yr === "TY" || yr === "THIRD YEAR" || yr === "3") countTY++;
      else if (yr === "LY" || yr === "FINAL YEAR" || yr === "FOURTH YEAR" || yr === "4") countLY++;
      else countFY++;

      const att = s.attendance_rate !== null && s.attendance_rate !== undefined && !isNaN(Number(s.attendance_rate))
        ? Number(s.attendance_rate)
        : null;
      if (att !== null && att >= 0) {
        if (att < 75) chronicAbsenteeismCount++;
        totalAttendance += att;
        countAttendance++;
      }

      const gpa = s.current_cgpa !== null && s.current_cgpa !== undefined && !isNaN(Number(s.current_cgpa))
        ? Number(s.current_cgpa)
        : s.current_gpa !== null && s.current_gpa !== undefined && !isNaN(Number(s.current_gpa))
        ? Number(s.current_gpa)
        : null;
      if (gpa !== null && gpa >= 0 && gpa <= 10) {
        totalGpa += gpa;
        countGpa++;

        if (gpa < 5.0) cgpaBelow5++;
        else if (gpa < 6.0) cgpa5to6++;
        else if (gpa < 7.0) cgpa6to7++;
        else if (gpa < 8.0) cgpa7to8++;
        else if (gpa < 9.0) cgpa8to9++;
        else cgpa9to10++;
      }

      const sgpa = s.current_sgpa !== null && s.current_sgpa !== undefined && !isNaN(Number(s.current_sgpa))
        ? Number(s.current_sgpa)
        : null;
      if (sgpa !== null && sgpa >= 0 && sgpa <= 10) {
        totalSgpa += sgpa;
        countSgpa++;
      }

      const lms = s.lms_activity_hours_per_week !== null && s.lms_activity_hours_per_week !== undefined && !isNaN(Number(s.lms_activity_hours_per_week))
        ? Number(s.lms_activity_hours_per_week)
        : null;
      if (lms !== null && lms >= 0) {
        totalLmsHours += lms;
        countLmsHours++;
      }

      const sub = s.assignment_submission_rate !== null && s.assignment_submission_rate !== undefined && !isNaN(Number(s.assignment_submission_rate))
        ? Number(s.assignment_submission_rate)
        : null;
      if (sub !== null && sub >= 0) {
        totalAssignmentRate += sub;
        countAssignmentRate++;
      }
    }

    const avgAttendance = countAttendance > 0 ? Number((totalAttendance / countAttendance).toFixed(1)) : null;
    const avgGpa = countGpa > 0 ? Number((totalGpa / countGpa).toFixed(2)) : 7.30;
    const avgSgpa = countSgpa > 0 ? Number((totalSgpa / countSgpa).toFixed(2)) : null;
    const avgLmsHours = countLmsHours > 0 ? Number((totalLmsHours / countLmsHours).toFixed(1)) : null;
    const avgAssignmentSubmissionRate = countAssignmentRate > 0 ? Number((totalAssignmentRate / countAssignmentRate).toFixed(1)) : null;

    let activeInterventionsCount = 0;
    let overdueInterventionsCount = 0;

    for (const inv of interventions) {
      if (["OPEN", "IN_PROGRESS", "FOLLOW_UP_REQUIRED"].includes(inv.status)) {
        activeInterventionsCount++;
      }
      if (inv.due_date && new Date(inv.due_date) < now && !["RESOLVED", "COMPLETED", "CANCELLED"].includes(inv.status)) {
        overdueInterventionsCount++;
      }
    }

    const totalAssessed = criticalCount + moderateCount + lowCount;
    const assessmentCoveragePct = students.length > 0 ? Number(((totalAssessed / students.length) * 100).toFixed(1)) : 0.0;

    const departmentBreakdown = computeDepartmentBreakdown(students);
    const classesBreakdown = computeClassesBreakdown(students, session.department, dbClasses);
    const { assignedClassInfo, classStudents } = computeFacultyViewData(students, session);
    const menteesList = computeMentorViewData(students);

    return {
      isDemoData: false,
      metrics: {
        totalStudents: typeof countRes.count === "number" ? countRes.count : students.length,
        criticalRiskCount: criticalCount,
        moderateRiskCount: moderateCount,
        lowRiskCount: lowCount,
        unassessedRiskCount: unassessedCount,
        totalAssessed,
        assessmentCoveragePct,
        assessmentCoverageText: `${totalAssessed} of ${students.length.toLocaleString()} assessed`,
        needingAttentionCount: criticalCount + moderateCount,
        chronicAbsenteeismCount,
        totalActiveBacklogs,
        studentsWithBacklogsCount,
        countAttendance,
        attendanceCoverageText: `${countAttendance} of ${students.length.toLocaleString()} recorded`,
        averageAttendanceRate: avgAttendance,
        averageAttendanceRateDisplay: avgAttendance !== null ? `${avgAttendance}%` : "Not recorded",
        averageCgpa: avgGpa,
        averageCgpaDisplay: avgGpa !== null ? `${avgGpa.toFixed(2)} / 10.0` : "N/A",
        cgpaCoverageText: `${countGpa} of ${students.length.toLocaleString()} evaluated`,
        averageSgpa: avgSgpa,
        gpaAverage: avgGpa,
        gpaAverageDisplay: avgGpa !== null ? `${avgGpa.toFixed(2)} / 10.0` : "N/A",
        avgLmsHours: avgLmsHours,
        avgLmsHoursDisplay: avgLmsHours !== null ? `${avgLmsHours} hrs` : "Not recorded",
        avgAssignmentSubmissionRate: avgAssignmentSubmissionRate,
        activeInterventionsCount,
        overdueInterventionsCount,
        institutionalAttendanceTarget: 75.0,
        cgpaDistribution: [
          { id: "<5.0", label: "<5.0 (Probation)", value: cgpaBelow5, percentage: students.length > 0 ? ((cgpaBelow5 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#B23A2A" },
          { id: "5.0-6.0", label: "5.0–6.0 (Pass)", value: cgpa5to6, percentage: students.length > 0 ? ((cgpa5to6 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#D39447" },
          { id: "6.0-7.0", label: "6.0–7.0 (Second Class)", value: cgpa6to7, percentage: students.length > 0 ? ((cgpa6to7 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#87948D" },
          { id: "7.0-8.0", label: "7.0–8.0 (First Class)", value: cgpa7to8, percentage: students.length > 0 ? ((cgpa7to8 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#528271" },
          { id: "8.0-9.0", label: "8.0–9.0 (Distinction)", value: cgpa8to9, percentage: students.length > 0 ? ((cgpa8to9 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#255446" },
          { id: "9.0-10.0", label: "9.0–10.0 (Exemplary)", value: cgpa9to10, percentage: students.length > 0 ? ((cgpa9to10 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#16A34A" },
        ],
        backlogDistribution: [
          { id: "0", label: "0 Backlogs (Regular)", value: backlogs0, percentage: students.length > 0 ? ((backlogs0 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#255446" },
          { id: "1", label: "1 Backlog", value: backlogs1, percentage: students.length > 0 ? ((backlogs1 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#87948D" },
          { id: "2", label: "2 Backlogs", value: backlogs2, percentage: students.length > 0 ? ((backlogs2 / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#D39447" },
          { id: "3+", label: "3+ Backlogs (Critical)", value: backlogs3Plus, percentage: students.length > 0 ? ((backlogs3Plus / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#B23A2A" },
        ],
        cohortBreakdown: [
          { id: "FY", label: "FY (Sem 1)", value: countFY, percentage: students.length > 0 ? ((countFY / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#255446" },
          { id: "SY", label: "SY (Sem 3)", value: countSY, percentage: students.length > 0 ? ((countSY / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#34735E" },
          { id: "TY", label: "TY (Sem 5)", value: countTY, percentage: students.length > 0 ? ((countTY / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#528271" },
          { id: "LY", label: "LY (Sem 7)", value: countLY, percentage: students.length > 0 ? ((countLY / students.length) * 100).toFixed(1) + "%" : "0.0%", color: "#87948D" },
        ],
      },
      departmentBreakdown,
      classesBreakdown,
      assignedClassInfo,
      classStudents,
      menteesList,
    };
  }

  // =========================================================================
  // A12.1 — FACULTY DIRECTORY & PROFILES
  // =========================================================================

  static async listFacultyProfiles(filters?: { departmentCode?: string; status?: string }): Promise<IFacultyProfile[]> {
    const supabase = getSupabaseClient();
    let query = supabase.from("faculty_profiles").select("*").order("experience_years", { ascending: false });
    if (filters?.departmentCode) {
      query = query.eq("department_code", filters.departmentCode);
    }
    if (filters?.status) {
      query = query.eq("status", filters.status);
    }
    const { data, error } = await query;
    if (error) {
      console.error("[SupabaseRepository.listFacultyProfiles] error:", error);
      throw new Error(`Failed to list faculty profiles: ${error.message}`);
    }

    // Query distinct course assignments from attendance_sessions
    const courseMap = new Map<string, string[]>();
    try {
      const { data: sessionRows } = await supabase
        .from("attendance_sessions")
        .select("conducted_by_email, course_code, course_name");
      if (sessionRows) {
        for (const s of sessionRows) {
          if (!s.conducted_by_email || !s.course_code) continue;
          const emailKey = s.conducted_by_email.toLowerCase();
          const courseLabel = `${s.course_code} — ${s.course_name}`;
          const current = courseMap.get(emailKey) || [];
          if (!current.includes(courseLabel)) {
            current.push(courseLabel);
            courseMap.set(emailKey, current);
          }
        }
      }
    } catch {
      // Non-fatal if attendance_sessions cannot be queried
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      institutionId: row.institution_id,
      staffId: row.staff_id,
      userId: row.user_id,
      title: row.title,
      fullName: row.full_name,
      department: row.department,
      departmentCode: row.department_code,
      qualification: row.qualification,
      specialization: row.specialization,
      experienceYears: row.experience_years,
      designation: row.designation,
      facultyType: row.faculty_type,
      email: row.email,
      phone: row.phone,
      assignedClassId: row.assigned_class_id,
      assignedClassRef: row.assigned_class_ref,
      assignedCourses: courseMap.get(row.email.toLowerCase()) || [],
      status: row.status,
      dataOrigin: row.data_origin,
      isGenerated: Boolean(row.is_generated),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  static async getFacultyProfileByEmailOrStaffId(identifier: string): Promise<IFacultyProfile | null> {
    const supabase = getSupabaseClient();
    const clean = identifier.trim().toLowerCase();
    const { data, error } = await supabase
      .from("faculty_profiles")
      .select("*")
      .or(`email.ilike.${clean},staff_id.ilike.${clean}`)
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;

    let assignedCourses: string[] = [];
    try {
      const { data: sessionRows } = await supabase
        .from("attendance_sessions")
        .select("course_code, course_name")
        .eq("conducted_by_email", data.email);
      if (sessionRows) {
        const uniqueCourses = new Set<string>();
        for (const s of sessionRows) {
          uniqueCourses.add(`${s.course_code} — ${s.course_name}`);
        }
        assignedCourses = Array.from(uniqueCourses);
      }
    } catch {
      // Non-fatal
    }

    return {
      id: data.id,
      institutionId: data.institution_id,
      staffId: data.staff_id,
      userId: data.user_id,
      title: data.title,
      fullName: data.full_name,
      department: data.department,
      departmentCode: data.department_code,
      qualification: data.qualification,
      specialization: data.specialization,
      experienceYears: data.experience_years,
      designation: data.designation,
      facultyType: data.faculty_type,
      email: data.email,
      phone: data.phone,
      assignedClassId: data.assigned_class_id,
      assignedClassRef: data.assigned_class_ref,
      assignedCourses,
      status: data.status,
      dataOrigin: data.data_origin,
      isGenerated: Boolean(data.is_generated),
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  // =========================================================================
  // A12.1 — ATTENDANCE MANAGEMENT SYSTEM
  // =========================================================================

  static async createAttendanceSession(
    data: {
      institutionId?: string;
      classId: string;
      courseCode: string;
      courseName: string;
      sessionDate: string;
      lectureNumber: number;
      topic?: string;
      conductedByEmail?: string;
      conductedByName?: string;
      records: Array<{
        studentId: string;
        studentRef?: string;
        status: AttendanceStatus;
        notes?: string;
      }>;
    },
    sessionUser: any
  ): Promise<{ session: IAttendanceSession; recordsCreated: number }> {
    const supabase = getSupabaseClient();
    const institutionId = data.institutionId || sessionUser.institutionId || "inst-mitadt-pune";

    // 1. Resolve Class
    const isClassUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.classId);
    let clsQuery = supabase.from("classes").select("id, class_code, department, department_code, status");
    if (isClassUuid) {
      clsQuery = clsQuery.or(`id.eq.${data.classId},class_code.eq.${data.classId}`);
    } else {
      clsQuery = clsQuery.eq("class_code", data.classId);
    }
    const { data: clsData } = await clsQuery.maybeSingle();

    if (!clsData) {
      throw new Error(`Class not found for ID/code: ${data.classId}`);
    }
    const classRow = clsData;

    // 2. RBAC Enforcement
    if (sessionUser.role === "FACULTY_MEMBER") {
      const allowed =
        sessionUser.assignedClassId === classRow.class_code || sessionUser.assignedClassId === classRow.id;
      if (!allowed) {
        throw new Error(
          `Forbidden: Faculty member is only authorized to mark attendance for their assigned class (${sessionUser.assignedClassId})`
        );
      }
    } else if (sessionUser.role === "DEPARTMENT_HEAD") {
      const deptMatch = isCanonicalDepartmentMatch(classRow.department_code, sessionUser.department);
      if (!deptMatch) {
        throw new Error(`Forbidden: Department head cannot record attendance outside their department`);
      }
    }

    // 3. Duplicate check for slot
    const { data: existingSlot } = await supabase
      .from("attendance_sessions")
      .select("id")
      .eq("class_id", classRow.id)
      .eq("course_code", data.courseCode.trim())
      .eq("session_date", data.sessionDate)
      .eq("lecture_number", data.lectureNumber)
      .maybeSingle();

    if (existingSlot) {
      throw new Error(
        `Duplicate session: Lecture ${data.lectureNumber} for course ${data.courseCode} on ${data.sessionDate} already exists for class ${classRow.class_code}.`
      );
    }

    // 4. Insert Session
    const conductedByEmail = data.conductedByEmail || sessionUser.email;
    const conductedByName = data.conductedByName || sessionUser.name;

    const { data: createdSession, error: sessionErr } = await supabase
      .from("attendance_sessions")
      .insert({
        institution_id: institutionId,
        class_id: classRow.id,
        class_code: classRow.class_code,
        course_code: data.courseCode.trim(),
        course_name: data.courseName.trim(),
        session_date: data.sessionDate,
        lecture_number: data.lectureNumber,
        topic: data.topic || `Lecture ${data.lectureNumber}: ${data.courseName}`,
        session_status: "FINALIZED",
        conducted_by_email: conductedByEmail,
        conducted_by_name: conductedByName,
        data_origin: "LIVE_FACULTY_WORKSPACE",
        is_generated: false,
      })
      .select()
      .single();

    if (sessionErr || !createdSession) {
      throw new Error(`Failed to create attendance session: ${sessionErr?.message || "Unknown error"}`);
    }

    // 5. Insert Attendance Records
    const recordRows = data.records.map((r) => ({
      institution_id: institutionId,
      session_id: createdSession.id,
      student_id: r.studentId,
      student_ref: r.studentRef || null,
      status: r.status,
      marked_by: conductedByEmail,
      notes: r.notes || null,
      data_origin: "LIVE_FACULTY_WORKSPACE",
      is_generated: false,
    }));

    if (recordRows.length > 0) {
      const { error: recErr } = await supabase.from("attendance_records").insert(recordRows);
      if (recErr) {
        await supabase.from("attendance_sessions").delete().eq("id", createdSession.id);
        throw new Error(`Failed to save attendance records: ${recErr.message}`);
      }
    }

    // 6. Record Audit Log
    await this.recordAuditLog({
      institutionId,
      actorId: sessionUser.userId || "unknown",
      actorEmail: sessionUser.email,
      actorRole: sessionUser.role,
      action: "ATTENDANCE_SESSION_CREATED",
      resourceType: "ATTENDANCE_SESSION",
      resourceId: createdSession.id,
      details: {
        classCode: classRow.class_code,
        courseCode: data.courseCode,
        sessionDate: data.sessionDate,
        lectureNumber: data.lectureNumber,
        recordsCount: recordRows.length,
      },
    });

    return {
      session: {
        id: createdSession.id,
        institutionId: createdSession.institution_id,
        classId: createdSession.class_id,
        classCode: createdSession.class_code,
        courseCode: createdSession.course_code,
        courseName: createdSession.course_name,
        sessionDate: createdSession.session_date,
        lectureNumber: createdSession.lecture_number,
        topic: createdSession.topic,
        sessionStatus: createdSession.session_status,
        conductedByEmail: createdSession.conducted_by_email,
        conductedByName: createdSession.conducted_by_name,
        dataOrigin: createdSession.data_origin,
        isGenerated: createdSession.is_generated,
        createdAt: createdSession.created_at,
        updatedAt: createdSession.updated_at,
      },
      recordsCreated: recordRows.length,
    };
  }

  static async listAttendanceSessions(
    filters: {
      classId?: string;
      courseCode?: string;
      startDate?: string;
      endDate?: string;
      status?: string;
    },
    sessionUser?: any
  ): Promise<IAttendanceSession[]> {
    const supabase = getSupabaseClient();
    let query = supabase
      .from("attendance_sessions")
      .select(`
        *,
        attendance_records (
          status
        )
      `)
      .order("session_date", { ascending: false })
      .order("lecture_number", { ascending: false });

    if (filters.classId) {
      const isClsUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(filters.classId);
      if (isClsUuid) {
        query = query.or(`class_id.eq.${filters.classId},class_code.eq.${filters.classId}`);
      } else {
        query = query.eq("class_code", filters.classId);
      }
    }
    if (filters.courseCode) {
      query = query.eq("course_code", filters.courseCode);
    }
    if (filters.startDate) {
      query = query.gte("session_date", filters.startDate);
    }
    if (filters.endDate) {
      query = query.lte("session_date", filters.endDate);
    }
    if (filters.status) {
      query = query.eq("session_status", filters.status);
    }

    const { data, error } = await query;
    if (error) {
      console.error("[SupabaseRepository.listAttendanceSessions] error:", error);
      throw new Error(`Failed to list attendance sessions: ${error.message}`);
    }

    let sessions = (data || []).map((row: any) => {
      const records = row.attendance_records || [];
      const isFinalized = row.session_status === "FINALIZED";
      const presentCount = isFinalized ? records.filter((r: any) => r.status === "PRESENT").length : 0;
      const absentCount = isFinalized ? records.filter((r: any) => r.status === "ABSENT").length : 0;
      const total = isFinalized ? records.length : 0;
      const pct = total > 0 ? Number(((presentCount / total) * 100).toFixed(1)) : 0;

      return {
        id: row.id,
        institutionId: row.institution_id,
        classId: row.class_id,
        classCode: row.class_code,
        courseCode: row.course_code,
        courseName: row.course_name,
        sessionDate: row.session_date,
        lectureNumber: row.lecture_number,
        topic: row.topic,
        sessionStatus: row.session_status,
        conductedByEmail: row.conducted_by_email,
        conductedByName: row.conducted_by_name,
        dataOrigin: row.data_origin,
        isGenerated: row.is_generated,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        recordsCount: total,
        presentCount,
        absentCount,
        attendancePercentage: pct,
      };
    });

    if (sessionUser) {
      if (sessionUser.role === "FACULTY_MEMBER" && sessionUser.assignedClassId) {
        sessions = sessions.filter(
          (s: any) => s.classCode === sessionUser.assignedClassId || s.classId === sessionUser.assignedClassId
        );
      }
    }

    return sessions;
  }

  static async getAttendanceSessionById(
    sessionId: string,
    sessionUser?: any
  ): Promise<{ session: IAttendanceSession; records: IAttendanceRecord[] } | null> {
    const supabase = getSupabaseClient();
    const { data: sessionData, error: sessErr } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessErr || !sessionData) return null;

    if (sessionUser?.role === "FACULTY_MEMBER" && sessionUser.assignedClassId) {
      const allowed =
        sessionUser.assignedClassId === sessionData.class_code || sessionUser.assignedClassId === sessionData.class_id;
      if (!allowed) {
        throw new Error("Forbidden: You cannot view attendance sessions outside your assigned class.");
      }
    }

    const { data: recordsData, error: recErr } = await supabase
      .from("attendance_records")
      .select(`
        *,
        students (
          first_name,
          last_name,
          email,
          class_id
        )
      `)
      .eq("session_id", sessionId)
      .order("student_id", { ascending: true });

    if (recErr) {
      throw new Error(`Failed to fetch records: ${recErr.message}`);
    }

    const mappedRecords: IAttendanceRecord[] = (recordsData || []).map((r: any) => {
      const stu = r.students;
      const studentName = stu ? `${stu.first_name || ""} ${stu.last_name || ""}`.trim() : undefined;
      return {
        id: r.id,
        institutionId: r.institution_id,
        sessionId: r.session_id,
        studentId: r.student_id,
        studentRef: r.student_ref,
        status: r.status,
        markedBy: r.marked_by,
        notes: r.notes,
        dataOrigin: r.data_origin,
        isGenerated: r.is_generated,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        studentName,
        email: stu?.email,
        classCode: stu?.class_id,
      };
    });

    const presentCount = mappedRecords.filter((r) => r.status === "PRESENT").length;
    const absentCount = mappedRecords.filter((r) => r.status === "ABSENT").length;
    const total = mappedRecords.length;
    const pct = total > 0 ? Number(((presentCount / total) * 100).toFixed(1)) : 0;

    return {
      session: {
        id: sessionData.id,
        institutionId: sessionData.institution_id,
        classId: sessionData.class_id,
        classCode: sessionData.class_code,
        courseCode: sessionData.course_code,
        courseName: sessionData.course_name,
        sessionDate: sessionData.session_date,
        lectureNumber: sessionData.lecture_number,
        topic: sessionData.topic,
        sessionStatus: sessionData.session_status,
        conductedByEmail: sessionData.conducted_by_email,
        conductedByName: sessionData.conducted_by_name,
        dataOrigin: sessionData.data_origin,
        isGenerated: sessionData.is_generated,
        createdAt: sessionData.created_at,
        updatedAt: sessionData.updated_at,
        recordsCount: total,
        presentCount,
        absentCount,
        attendancePercentage: pct,
      },
      records: mappedRecords,
    };
  }

  static async correctAttendanceRecord(
    recordId: string,
    updateData: {
      status: AttendanceStatus;
      notes?: string;
      reason: string;
    },
    sessionUser: any
  ): Promise<IAttendanceRecord> {
    const supabase = getSupabaseClient();
    if (!updateData.reason || updateData.reason.trim().length < 5) {
      throw new Error("A specific reason of at least 5 characters is mandatory for attendance corrections.");
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("attendance_records")
      .select("*, attendance_sessions ( class_code, class_id )")
      .eq("id", recordId)
      .maybeSingle();

    if (fetchErr || !existing) {
      throw new Error("Attendance record not found.");
    }

    if (sessionUser.role === "FACULTY_MEMBER") {
      const clsCode = existing.attendance_sessions?.class_code;
      const clsId = existing.attendance_sessions?.class_id;
      if (sessionUser.assignedClassId !== clsCode && sessionUser.assignedClassId !== clsId) {
        throw new Error("Forbidden: You can only correct attendance records for your assigned class.");
      }
    }

    const previousStatus = existing.status;
    const nowIso = new Date().toISOString();
    const updatedNotes = updateData.notes
      ? `${updateData.notes} (Corrected: ${updateData.reason})`
      : `Status changed from ${previousStatus} to ${updateData.status}: ${updateData.reason}`;

    const { data: updated, error: updErr } = await supabase
      .from("attendance_records")
      .update({
        status: updateData.status,
        notes: updatedNotes,
        marked_by: sessionUser.email,
        updated_at: nowIso,
      })
      .eq("id", recordId)
      .select()
      .single();

    if (updErr || !updated) {
      throw new Error(`Failed to update attendance record: ${updErr?.message}`);
    }

    await this.recordAuditLog({
      institutionId: existing.institution_id || sessionUser.institutionId || "inst-mitadt-pune",
      actorId: sessionUser.userId || "unknown",
      actorEmail: sessionUser.email,
      actorRole: sessionUser.role,
      action: "ATTENDANCE_RECORD_UPDATED",
      resourceType: "ATTENDANCE_RECORD",
      resourceId: recordId,
      details: {
        sessionId: existing.session_id,
        studentId: existing.student_id,
        previousStatus,
        newStatus: updateData.status,
        reason: updateData.reason,
      },
    });

    return {
      id: updated.id,
      institutionId: updated.institution_id,
      sessionId: updated.session_id,
      studentId: updated.student_id,
      studentRef: updated.student_ref,
      status: updated.status,
      markedBy: updated.marked_by,
      notes: updated.notes,
      dataOrigin: updated.data_origin,
      isGenerated: updated.is_generated,
      createdAt: updated.created_at,
      updatedAt: updated.updated_at,
    };
  }

  static async getStudentAttendanceSummary(
    studentIdOrRef: string,
    _sessionUser?: any
  ): Promise<IStudentAttendanceSummary | null> {
    const supabase = getSupabaseClient();
    const cleanId = studentIdOrRef.trim();

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanId);
    let stuQuery = supabase
      .from("students")
      .select("id, student_id, first_name, last_name, class_id, department_code, status");

    if (isUuid) {
      stuQuery = stuQuery.or(`id.eq.${cleanId},student_id.eq.${cleanId}`);
    } else {
      stuQuery = stuQuery.eq("student_id", cleanId);
    }
    const { data: student, error: stuErr } = await stuQuery.maybeSingle();

    if (stuErr || !student) return null;

    const studentFullName = `${student.first_name || ""} ${student.last_name || ""}`.trim();

    const { data: records, error: recErr } = await supabase
      .from("attendance_records")
      .select(`
        id,
        status,
        notes,
        created_at,
        attendance_sessions (
          id,
          session_date,
          lecture_number,
          course_code,
          course_name,
          session_status
        )
      `)
      .eq("student_id", student.student_id)
      .order("created_at", { ascending: false });

    if (recErr) {
      console.error("[getStudentAttendanceSummary] error:", recErr);
      throw new Error(`Failed to query student attendance: ${recErr.message}`);
    }

    if (!records || records.length === 0) {
      return {
        studentId: student.student_id,
        studentRef: student.id,
        studentName: studentFullName,
        classCode: student.class_id,
        departmentCode: student.department_code,
        hasRecordedAttendance: false,
        totalConducted: 0,
        totalAttended: 0,
        attendancePercentage: null,
        attendancePercentageDisplay: "Not recorded",
        status: "NOT_RECORDED",
        subjectBreakdown: [],
        recentRecords: [],
      };
    }

    let attended = 0;
    let conducted = 0;
    const courseMap = new Map<string, { code: string; name: string; conducted: number; attended: number }>();
    const recentRecords: any[] = [];

    for (const rec of records) {
      const sess: any = rec.attendance_sessions;
      // Exclude non-finalized sessions (SCHEDULED, IN_PROGRESS, CANCELLED)
      const isFinalized = sess?.session_status === "FINALIZED";
      if (!isFinalized) continue;

      conducted++;
      const isPresent = rec.status === "PRESENT";
      if (isPresent) attended++;

      if (sess) {
        const cCode = sess.course_code;
        if (!courseMap.has(cCode)) {
          courseMap.set(cCode, {
            code: cCode,
            name: sess.course_name,
            conducted: 0,
            attended: 0,
          });
        }
        const cStat = courseMap.get(cCode)!;
        cStat.conducted++;
        if (isPresent) cStat.attended++;

        if (recentRecords.length < 10) {
          recentRecords.push({
            sessionId: sess.id,
            sessionDate: sess.session_date,
            lectureNumber: sess.lecture_number,
            courseCode: sess.course_code,
            courseName: sess.course_name,
            status: rec.status,
            notes: rec.notes,
          });
        }
      }
    }

    if (conducted === 0) {
      return {
        studentId: student.student_id,
        studentRef: student.id,
        studentName: studentFullName,
        classCode: student.class_id,
        departmentCode: student.department_code,
        hasRecordedAttendance: false,
        totalConducted: 0,
        totalAttended: 0,
        attendancePercentage: null,
        attendancePercentageDisplay: "Not recorded",
        status: "NOT_RECORDED",
        subjectBreakdown: [],
        recentRecords: [],
      };
    }

    const pct = Number(((attended / conducted) * 100).toFixed(1));
    const status: "GOOD" | "CRITICAL_SHORTAGE" | "WARNING" =
      pct < 65 ? "CRITICAL_SHORTAGE" : pct < 75 ? "WARNING" : "GOOD";

    const subjectBreakdown = Array.from(courseMap.values()).map((c) => ({
      courseCode: c.code,
      courseName: c.name,
      conducted: c.conducted,
      attended: c.attended,
      percentage: c.conducted > 0 ? Number(((c.attended / c.conducted) * 100).toFixed(1)) : 0,
    }));

    return {
      studentId: student.student_id,
      studentRef: student.id,
      studentName: studentFullName,
      classCode: student.class_id,
      departmentCode: student.department_code,
      hasRecordedAttendance: true,
      totalConducted: conducted,
      totalAttended: attended,
      attendancePercentage: pct,
      attendancePercentageDisplay: `${pct}%`,
      status,
      subjectBreakdown,
      recentRecords,
    };
  }

  static async getClassAttendanceSummary(
    classIdOrCode: string,
    sessionUser?: any
  ): Promise<IClassAttendanceSummary | null> {
    const supabase = getSupabaseClient();
    const clean = classIdOrCode.trim();

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
    let clsQuery = supabase.from("classes").select("id, class_code, name, department_code");
    if (isUuid) {
      clsQuery = clsQuery.or(`id.eq.${clean},class_code.eq.${clean}`);
    } else {
      clsQuery = clsQuery.eq("class_code", clean);
    }
    const { data: cls, error: clsErr } = await clsQuery.maybeSingle();

    if (clsErr || !cls) return null;

    if (sessionUser?.role === "FACULTY_MEMBER") {
      if (sessionUser.assignedClassId !== cls.class_code && sessionUser.assignedClassId !== cls.id) {
        throw new Error("Forbidden: You cannot view attendance summary outside your assigned class.");
      }
    }

    const sessions = await this.listAttendanceSessions({ classId: cls.id }, sessionUser);

    const { count: studentCount } = await supabase
      .from("students")
      .select("id", { count: "exact", head: true })
      .eq("class_id", cls.class_code)
      .eq("status", "ENROLLED");

    const finalizedSessions = sessions.filter((s) => s.sessionStatus === "FINALIZED");
    const totalSessions = finalizedSessions.length;
    let avgPct: number | null = null;
    let avgPctDisplay = "Not recorded";

    if (totalSessions > 0) {
      const sumPct = finalizedSessions.reduce((acc, s) => acc + (s.attendancePercentage || 0), 0);
      avgPct = Number((sumPct / totalSessions).toFixed(1));
      avgPctDisplay = `${avgPct}%`;
    }

    return {
      classId: cls.id,
      classCode: cls.class_code,
      totalSessions,
      averageAttendancePercentage: avgPct,
      averageAttendancePercentageDisplay: avgPctDisplay,
      totalStudents: studentCount || 0,
      lowAttendanceStudentsCount: 0,
      sessions,
    };
  }

  // ==========================================
  // A12.2 ASSIGNMENT MANAGEMENT & SUBMISSIONS
  // ==========================================

  static async listAssignments(
    filters: {
      classId?: string;
      courseCode?: string;
      departmentCode?: string;
      status?: string;
      facultyEmail?: string;
    } = {},
    sessionUser?: any
  ): Promise<IAssignment[]> {
    const supabase = getSupabaseClient();
    let query = supabase
      .from("assignments")
      .select(`
        *,
        assignment_submissions (
          id,
          submission_status,
          is_late,
          student_id
        ),
        assignment_grades (
          id,
          marks_obtained,
          max_marks,
          is_published
        )
      `)
      .order("created_at", { ascending: false });

    if (filters.classId) {
      const isClsUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(filters.classId);
      if (isClsUuid) {
        query = query.or(`class_id.eq.${filters.classId},class_code.eq.${filters.classId}`);
      } else {
        query = query.eq("class_code", filters.classId);
      }
    }

    if (filters.courseCode) {
      query = query.eq("course_code", filters.courseCode);
    }

    if (filters.departmentCode) {
      query = query.eq("department_code", filters.departmentCode);
    }

    if (filters.status) {
      query = query.eq("status", filters.status);
    }

    if (filters.facultyEmail) {
      query = query.eq("assigned_faculty_email", filters.facultyEmail);
    }

    const { data, error } = await query;
    if (error) {
      console.error("[SupabaseRepository.listAssignments] error:", error);
      throw new Error(`Failed to list assignments: ${error.message}`);
    }

    let assignments: IAssignment[] = (data || []).map((row: any) => {
      const subs = row.assignment_submissions || [];
      const grades = (row.assignment_grades || []).filter((g: any) => g.is_published);

      const gradedSubs = subs.filter((s: any) => s.submission_status === "GRADED");
      const submittedSubs = subs.filter((s: any) => s.submission_status !== "NOT_SUBMITTED" && s.submission_status !== "DRAFT");

      let avgScore: number | undefined;
      if (grades.length > 0) {
        const totalMarks = grades.reduce((acc: number, g: any) => acc + (Number(g.marks_obtained) || 0), 0);
        const maxTotal = grades.reduce((acc: number, g: any) => acc + (Number(g.max_marks) || 1), 0);
        avgScore = maxTotal > 0 ? Number(((totalMarks / maxTotal) * 100).toFixed(1)) : 0;
      }

      return {
        id: row.id,
        institutionId: row.institution_id,
        title: row.title,
        description: row.description,
        instructions: row.instructions,
        department: row.department,
        departmentCode: row.department_code,
        classId: row.class_id,
        classCode: row.class_code,
        courseCode: row.course_code,
        courseName: row.course_name,
        createdByFacultyId: row.created_by_faculty_id,
        assignedFacultyId: row.assigned_faculty_id,
        assignedFacultyName: row.assigned_faculty_name,
        assignedFacultyEmail: row.assigned_faculty_email,
        maxMarks: Number(row.max_marks),
        assignmentType: row.assignment_type as AssignmentType,
        creationDate: row.creation_date,
        publicationDate: row.publication_date,
        dueDate: row.due_date,
        submissionDeadline: row.submission_deadline,
        allowLateSubmissions: !!row.allow_late_submissions,
        latePenaltyPercentage: Number(row.late_penalty_percentage || 0),
        status: row.status as AssignmentStatus,
        attachments: Array.isArray(row.attachments) ? row.attachments : [],
        dataOrigin: row.data_origin,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        submissionsCount: submittedSubs.length,
        gradedCount: gradedSubs.length,
        averageScore: avgScore,
      };
    });

    // Server-side RBAC scoping
    if (sessionUser) {
      if (sessionUser.role === "STUDENT") {
        // Students only see PUBLISHED or CLOSED assignments for their assigned class
        const studentClass = sessionUser.assignedClassId || sessionUser.classCode;
        assignments = assignments.filter((a) => {
          const matchClass = !studentClass || a.classCode === studentClass || a.classId === studentClass;
          const matchStatus = a.status === "PUBLISHED" || a.status === "CLOSED";
          return matchClass && matchStatus;
        });
      } else if (sessionUser.role === "FACULTY_MEMBER") {
        if (sessionUser.department && sessionUser.department !== "Administration") {
          const dept = sessionUser.department.toUpperCase();
          const deptCode = dept.includes("BUSINESS") || dept === "BBA" ? "BBA" : dept.includes("INFORMATION") || dept === "IT" ? "IT" : "CS";
          assignments = assignments.filter((a) => a.departmentCode === deptCode);
        }
      } else if (sessionUser.role === "DEPARTMENT_HEAD" || sessionUser.role === "HOD") {
        if (sessionUser.department) {
          const dept = sessionUser.department.toUpperCase();
          const deptCode = dept.includes("BUSINESS") || dept === "BBA" ? "BBA" : dept.includes("INFORMATION") || dept === "IT" ? "IT" : "CS";
          assignments = assignments.filter((a) => a.departmentCode === deptCode);
        }
      }
    }

    return assignments;
  }

  static async getAssignmentById(id: string, sessionUser?: any): Promise<IAssignment | null> {
    const supabase = getSupabaseClient();
    const { data: row, error } = await supabase
      .from("assignments")
      .select(`
        *,
        assignment_submissions (
          id,
          submission_status,
          is_late,
          student_id
        ),
        assignment_grades (
          id,
          marks_obtained,
          max_marks,
          is_published
        )
      `)
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("[SupabaseRepository.getAssignmentById] error:", error);
      throw new Error(`Failed to get assignment: ${error.message}`);
    }

    if (!row) return null;

    // RBAC Check for Student
    if (sessionUser?.role === "STUDENT") {
      const studentClass = sessionUser.assignedClassId || sessionUser.classCode;
      if (studentClass && row.class_code !== studentClass && row.class_id !== studentClass) {
        throw new Error("Forbidden: You cannot access assignments outside your enrolled class.");
      }
      if (row.status === "DRAFT") {
        throw new Error("Forbidden: This assignment is not yet published.");
      }
    }

    const subs = row.assignment_submissions || [];
    const grades = (row.assignment_grades || []).filter((g: any) => g.is_published);
    const gradedSubs = subs.filter((s: any) => s.submission_status === "GRADED");
    const submittedSubs = subs.filter((s: any) => s.submission_status !== "NOT_SUBMITTED" && s.submission_status !== "DRAFT");

    let avgScore: number | undefined;
    if (grades.length > 0) {
      const totalMarks = grades.reduce((acc: number, g: any) => acc + (Number(g.marks_obtained) || 0), 0);
      const maxTotal = grades.reduce((acc: number, g: any) => acc + (Number(g.max_marks) || 1), 0);
      avgScore = maxTotal > 0 ? Number(((totalMarks / maxTotal) * 100).toFixed(1)) : 0;
    }

    return {
      id: row.id,
      institutionId: row.institution_id,
      title: row.title,
      description: row.description,
      instructions: row.instructions,
      department: row.department,
      departmentCode: row.department_code,
      classId: row.class_id,
      classCode: row.class_code,
      courseCode: row.course_code,
      courseName: row.course_name,
      createdByFacultyId: row.created_by_faculty_id,
      assignedFacultyId: row.assigned_faculty_id,
      assignedFacultyName: row.assigned_faculty_name,
      assignedFacultyEmail: row.assigned_faculty_email,
      maxMarks: Number(row.max_marks),
      assignmentType: row.assignment_type as AssignmentType,
      creationDate: row.creation_date,
      publicationDate: row.publication_date,
      dueDate: row.due_date,
      submissionDeadline: row.submission_deadline,
      allowLateSubmissions: !!row.allow_late_submissions,
      latePenaltyPercentage: Number(row.late_penalty_percentage || 0),
      status: row.status as AssignmentStatus,
      attachments: Array.isArray(row.attachments) ? row.attachments : [],
      dataOrigin: row.data_origin,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      submissionsCount: submittedSubs.length,
      gradedCount: gradedSubs.length,
      averageScore: avgScore,
    };
  }

  static async createAssignment(
    assignment: Partial<IAssignment>,
    sessionUser?: any
  ): Promise<IAssignment> {
    const supabase = getSupabaseClient();

    if (sessionUser?.role === "STUDENT") {
      throw new Error("Forbidden: Students cannot create assignments.");
    }

    if (!assignment.title || !assignment.classCode || !assignment.courseCode || !assignment.dueDate) {
      throw new Error("Missing required assignment fields: title, classCode, courseCode, and dueDate are required.");
    }

    // Resolve class UUID if needed
    let classId = assignment.classId;
    if (!classId) {
      const { data: cls } = await supabase
        .from("classes")
        .select("id")
        .eq("class_code", assignment.classCode)
        .maybeSingle();
      if (cls) classId = cls.id;
    }

    const newId = assignment.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const status = assignment.status || "PUBLISHED";
    const pubDate = status === "PUBLISHED" ? (assignment.publicationDate || now) : null;

    const inferredDeptCode = assignment.departmentCode || (assignment.classCode?.startsWith("CS") ? "CS" : assignment.classCode?.startsWith("IT") ? "IT" : "BBA");
    const inferredDept = assignment.department || (inferredDeptCode === "CS" ? "Computer Science" : inferredDeptCode === "IT" ? "Information Technology" : "Business Administration");

    const row = {
      id: newId,
      institution_id: assignment.institutionId || "inst-mitadt-pune",
      title: assignment.title.trim(),
      description: (assignment.description || "").trim(),
      instructions: assignment.instructions || null,
      department: inferredDept,
      department_code: inferredDeptCode,
      class_id: classId,
      class_code: assignment.classCode,
      course_code: assignment.courseCode,
      course_name: assignment.courseName || assignment.courseCode,
      created_by_faculty_id: assignment.createdByFacultyId || sessionUser?.id || "MITADT-FAC-GEN",
      assigned_faculty_id: assignment.assignedFacultyId || sessionUser?.id || "MITADT-FAC-GEN",
      assigned_faculty_name: assignment.assignedFacultyName || sessionUser?.name || "Assigned Faculty",
      assigned_faculty_email: assignment.assignedFacultyEmail || sessionUser?.email || "faculty@mitadt.edu.in",
      max_marks: assignment.maxMarks || 25.0,
      assignment_type: assignment.assignmentType || "HOMEWORK",
      creation_date: assignment.creationDate || now,
      publication_date: pubDate,
      due_date: assignment.dueDate,
      submission_deadline: assignment.submissionDeadline || assignment.dueDate,
      allow_late_submissions: assignment.allowLateSubmissions !== false,
      late_penalty_percentage: assignment.latePenaltyPercentage || 10.0,
      status: status,
      attachments: JSON.stringify(assignment.attachments || []),
      data_origin: "APPLICATION_WORKFLOW",
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from("assignments")
      .insert(row)
      .select()
      .single();

    if (error) {
      console.error("[SupabaseRepository.createAssignment] error:", error);
      throw new Error(`Failed to create assignment: ${error.message}`);
    }

    // Append Audit Log
    if (sessionUser?.id) {
      await supabase.from("audit_logs").insert({
        id: crypto.randomUUID(),
        institution_id: row.institution_id,
        actor_id: sessionUser.id,
        actor_email: sessionUser.email,
        actor_role: sessionUser.role,
        action: "ASSIGNMENT_CREATED",
        resource_type: "ASSIGNMENT",
        resource_id: newId,
        details: { assignmentTitle: row.title, classCode: row.class_code, courseCode: row.course_code },
        timestamp: now,
      });
    }

    return this.getAssignmentById(newId) as Promise<IAssignment>;
  }

  static async updateAssignment(
    id: string,
    updates: Partial<IAssignment>,
    sessionUser?: any
  ): Promise<IAssignment> {
    const supabase = getSupabaseClient();

    if (sessionUser?.role === "STUDENT") {
      throw new Error("Forbidden: Students cannot modify assignments.");
    }

    const payload: any = { updated_at: new Date().toISOString() };
    if (updates.title !== undefined) payload.title = updates.title.trim();
    if (updates.description !== undefined) payload.description = updates.description.trim();
    if (updates.instructions !== undefined) payload.instructions = updates.instructions;
    if (updates.maxMarks !== undefined) payload.max_marks = updates.maxMarks;
    if (updates.dueDate !== undefined) payload.due_date = updates.dueDate;
    if (updates.submissionDeadline !== undefined) payload.submission_deadline = updates.submissionDeadline;
    if (updates.allowLateSubmissions !== undefined) payload.allow_late_submissions = updates.allowLateSubmissions;
    if (updates.latePenaltyPercentage !== undefined) payload.late_penalty_percentage = updates.latePenaltyPercentage;
    if (updates.status !== undefined) {
      payload.status = updates.status;
      if (updates.status === "PUBLISHED" && !updates.publicationDate) {
        payload.publication_date = new Date().toISOString();
      }
    }
    if (updates.attachments !== undefined) {
      payload.attachments = JSON.stringify(updates.attachments);
    }

    const { error } = await supabase
      .from("assignments")
      .update(payload)
      .eq("id", id);

    if (error) {
      console.error("[SupabaseRepository.updateAssignment] error:", error);
      throw new Error(`Failed to update assignment: ${error.message}`);
    }

    if (sessionUser?.id) {
      await supabase.from("audit_logs").insert({
        id: crypto.randomUUID(),
        institution_id: "inst-mitadt-pune",
        actor_id: sessionUser.id,
        actor_email: sessionUser.email,
        actor_role: sessionUser.role,
        action: "ASSIGNMENT_UPDATED",
        resource_type: "ASSIGNMENT",
        resource_id: id,
        details: { updatedFields: Object.keys(payload) },
        timestamp: new Date().toISOString(),
      });
    }

    return (await this.getAssignmentById(id))!;
  }

  static async listSubmissions(
    assignmentId: string,
    filters: { status?: string; studentId?: string } = {},
    sessionUser?: any
  ): Promise<IAssignmentSubmission[]> {
    const supabase = getSupabaseClient();

    let query = supabase
      .from("assignment_submissions")
      .select(`
        *,
        submission_versions (*),
        assignment_grades (*)
      `)
      .eq("assignment_id", assignmentId)
      .order("created_at", { ascending: false });

    // Enforce student scoping
    if (sessionUser?.role === "STUDENT") {
      const studentId = sessionUser.id;
      const studentPrn = sessionUser.studentId;
      query = query.or(`student_id.eq.${studentId},student_prn.eq.${studentPrn}`);
    } else if (filters.studentId) {
      query = query.eq("student_id", filters.studentId);
    }

    if (filters.status) {
      query = query.eq("submission_status", filters.status);
    }

    const { data, error } = await query;
    if (error) {
      console.error("[SupabaseRepository.listSubmissions] error:", error);
      throw new Error(`Failed to list submissions: ${error.message}`);
    }

    return (data || []).map((row: any) => {
      const rawGrade = Array.isArray(row.assignment_grades) ? row.assignment_grades[0] : row.assignment_grades;
      const isStudent = sessionUser?.role === "STUDENT";

      let grade: IAssignmentGrade | undefined = undefined;
      // Do not reveal unpublished marks to student, but reveal revision instructions if revision requested
      if (rawGrade) {
        if (!isStudent || rawGrade.is_published) {
          grade = {
            id: rawGrade.id,
            submissionId: rawGrade.submission_id,
            assignmentId: rawGrade.assignment_id,
            marksObtained: Number(rawGrade.marks_obtained),
            maxMarks: Number(rawGrade.max_marks),
            facultyEvaluatorId: rawGrade.faculty_evaluator_id,
            facultyEvaluatorName: rawGrade.faculty_evaluator_name,
            facultyEvaluatorEmail: rawGrade.faculty_evaluator_email,
            evaluatedAt: rawGrade.evaluated_at,
            feedback: rawGrade.feedback,
            rubricBreakdown: rawGrade.rubric_breakdown,
            revisionRequested: !!rawGrade.revision_requested,
            revisionInstructions: rawGrade.revision_instructions,
            isPublished: !!rawGrade.is_published,
            dataOrigin: rawGrade.data_origin,
            createdAt: rawGrade.created_at,
            updatedAt: rawGrade.updated_at,
          };
        } else if (rawGrade.revision_requested) {
          // Student sees revision instructions and qualitative feedback, but not unpublished marks
          grade = {
            id: rawGrade.id,
            submissionId: rawGrade.submission_id,
            assignmentId: rawGrade.assignment_id,
            marksObtained: 0,
            maxMarks: Number(rawGrade.max_marks),
            facultyEvaluatorId: rawGrade.faculty_evaluator_id,
            facultyEvaluatorName: rawGrade.faculty_evaluator_name,
            facultyEvaluatorEmail: rawGrade.faculty_evaluator_email,
            evaluatedAt: rawGrade.evaluated_at,
            feedback: rawGrade.feedback,
            rubricBreakdown: undefined,
            revisionRequested: true,
            revisionInstructions: rawGrade.revision_instructions,
            isPublished: false,
            dataOrigin: rawGrade.data_origin,
            createdAt: rawGrade.created_at,
            updatedAt: rawGrade.updated_at,
          };
        }
      }

      const versions: ISubmissionVersion[] = (row.submission_versions || [])
        .map((v: any) => ({
          id: v.id,
          submissionId: v.submission_id,
          versionNumber: v.version_number,
          submittedText: v.submitted_text,
          attachments: Array.isArray(v.attachments) ? v.attachments : [],
          submittedAt: v.submitted_at,
          submittedBy: v.submitted_by,
          resubmissionReason: v.resubmission_reason,
          createdAt: v.created_at,
        }))
        .sort((a: any, b: any) => a.versionNumber - b.versionNumber);

      return {
        id: row.id,
        institutionId: row.institution_id,
        assignmentId: row.assignment_id,
        studentId: row.student_id,
        studentPrn: row.student_prn,
        studentName: row.student_name,
        studentEmail: row.student_email,
        submissionStatus: row.submission_status as AssignmentSubmissionStatus,
        submittedAt: row.submitted_at,
        submittedText: row.submitted_text,
        attachments: Array.isArray(row.attachments) ? row.attachments : [],
        isLate: !!row.is_late,
        currentVersion: row.current_version,
        dataOrigin: row.data_origin,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        versions,
        grade,
      };
    });
  }

  static async getSubmissionById(
    submissionId: string,
    sessionUser?: any
  ): Promise<IAssignmentSubmission | null> {
    const supabase = getSupabaseClient();
    const { data: row, error } = await supabase
      .from("assignment_submissions")
      .select(`
        *,
        assignments (
          title,
          course_code,
          course_name,
          class_code,
          max_marks,
          due_date
        ),
        submission_versions (*),
        assignment_grades (*)
      `)
      .eq("id", submissionId)
      .maybeSingle();

    if (error) {
      console.error("[SupabaseRepository.getSubmissionById] error:", error);
      throw new Error(`Failed to get submission: ${error.message}`);
    }

    if (!row) return null;

    // RBAC student isolation
    if (sessionUser?.role === "STUDENT") {
      const matchId = sessionUser.id && row.student_id === sessionUser.id;
      const matchPrn = sessionUser.studentId && row.student_prn === sessionUser.studentId;
      if (!matchId && !matchPrn) {
        throw new Error("Forbidden: You cannot view submissions belonging to other students.");
      }
    }

    const rawGrade = Array.isArray(row.assignment_grades) ? row.assignment_grades[0] : row.assignment_grades;
    const isStudent = sessionUser?.role === "STUDENT";

    let grade: IAssignmentGrade | undefined = undefined;
    if (rawGrade) {
      if (!isStudent || rawGrade.is_published) {
        grade = {
          id: rawGrade.id,
          submissionId: rawGrade.submission_id,
          assignmentId: rawGrade.assignment_id,
          marksObtained: Number(rawGrade.marks_obtained),
          maxMarks: Number(rawGrade.max_marks),
          facultyEvaluatorId: rawGrade.faculty_evaluator_id,
          facultyEvaluatorName: rawGrade.faculty_evaluator_name,
          facultyEvaluatorEmail: rawGrade.faculty_evaluator_email,
          evaluatedAt: rawGrade.evaluated_at,
          feedback: rawGrade.feedback,
          rubricBreakdown: rawGrade.rubric_breakdown,
          revisionRequested: !!rawGrade.revision_requested,
          revisionInstructions: rawGrade.revision_instructions,
          isPublished: !!rawGrade.is_published,
          dataOrigin: rawGrade.data_origin,
          createdAt: rawGrade.created_at,
          updatedAt: rawGrade.updated_at,
        };
      } else if (rawGrade.revision_requested) {
        // Student sees revision instructions and qualitative feedback, but not unpublished marks
        grade = {
          id: rawGrade.id,
          submissionId: rawGrade.submission_id,
          assignmentId: rawGrade.assignment_id,
          marksObtained: 0,
          maxMarks: Number(rawGrade.max_marks),
          facultyEvaluatorId: rawGrade.faculty_evaluator_id,
          facultyEvaluatorName: rawGrade.faculty_evaluator_name,
          facultyEvaluatorEmail: rawGrade.faculty_evaluator_email,
          evaluatedAt: rawGrade.evaluated_at,
          feedback: rawGrade.feedback,
          rubricBreakdown: undefined,
          revisionRequested: true,
          revisionInstructions: rawGrade.revision_instructions,
          isPublished: false,
          dataOrigin: rawGrade.data_origin,
          createdAt: rawGrade.created_at,
          updatedAt: rawGrade.updated_at,
        };
      }
    }

    const versions: ISubmissionVersion[] = (row.submission_versions || [])
      .map((v: any) => ({
        id: v.id,
        submissionId: v.submission_id,
        versionNumber: v.version_number,
        submittedText: v.submitted_text,
        attachments: Array.isArray(v.attachments) ? v.attachments : [],
        submittedAt: v.submitted_at,
        submittedBy: v.submitted_by,
        resubmissionReason: v.resubmission_reason,
        createdAt: v.created_at,
      }))
      .sort((a: any, b: any) => a.versionNumber - b.versionNumber);

    const assignmentInfo = row.assignments || {};

    return {
      id: row.id,
      institutionId: row.institution_id,
      assignmentId: row.assignment_id,
      studentId: row.student_id,
      studentPrn: row.student_prn,
      studentName: row.student_name,
      studentEmail: row.student_email,
      submissionStatus: row.submission_status as AssignmentSubmissionStatus,
      submittedAt: row.submitted_at,
      submittedText: row.submitted_text,
      attachments: Array.isArray(row.attachments) ? row.attachments : [],
      isLate: !!row.is_late,
      currentVersion: row.current_version,
      dataOrigin: row.data_origin,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      versions,
      grade,
      assignmentTitle: assignmentInfo.title,
      courseCode: assignmentInfo.course_code,
      courseName: assignmentInfo.course_name,
      classCode: assignmentInfo.class_code,
      maxMarks: Number(assignmentInfo.max_marks),
      dueDate: assignmentInfo.due_date,
    };
  }

  static async submitAssignment(
    payload: {
      assignmentId: string;
      studentId: string;
      studentPrn: string;
      studentName: string;
      studentEmail: string;
      submittedText?: string;
      attachments?: any[];
      resubmissionReason?: string;
      isDraft?: boolean;
    },
    sessionUser?: any
  ): Promise<IAssignmentSubmission> {
    const supabase = getSupabaseClient();

    // Verify assignment exists and is active
    const { data: assignment, error: assignErr } = await supabase
      .from("assignments")
      .select("*")
      .eq("id", payload.assignmentId)
      .maybeSingle();

    if (assignErr || !assignment) {
      throw new Error("Assignment not found.");
    }

    if (assignment.status !== "PUBLISHED") {
      throw new Error(`Assignment is in '${assignment.status}' state and cannot accept submissions until published.`);
    }

    const now = new Date();
    const dueDate = new Date(assignment.due_date);
    const deadline = new Date(assignment.submission_deadline);

    if (now > deadline && !assignment.allow_late_submissions) {
      throw new Error("Submission deadline has elapsed and late submissions are not permitted.");
    }

    const isLate = now > dueDate;
    const isDraft = !!payload.isDraft;
    const status: AssignmentSubmissionStatus = isDraft
      ? "DRAFT"
      : isLate
      ? "LATE"
      : "SUBMITTED";

    // Check if existing submission exists
    const { data: existing } = await supabase
      .from("assignment_submissions")
      .select("*")
      .eq("assignment_id", payload.assignmentId)
      .eq("student_id", payload.studentId)
      .maybeSingle();

    let submissionId = existing?.id || crypto.randomUUID();
    const isInitialSubmission =
      !existing ||
      existing.submission_status === "NOT_SUBMITTED" ||
      existing.submission_status === "DRAFT";
    const nextVersion = isInitialSubmission
      ? 1
      : (existing.current_version + (isDraft ? 0 : 1));

    const subRow = {
      id: submissionId,
      institution_id: assignment.institution_id || "inst-mitadt-pune",
      assignment_id: payload.assignmentId,
      student_id: payload.studentId,
      student_prn: payload.studentPrn,
      student_name: payload.studentName,
      student_email: payload.studentEmail,
      submission_status: status,
      submitted_at: isDraft ? null : now.toISOString(),
      submitted_text: payload.submittedText || null,
      attachments: JSON.stringify(payload.attachments || []),
      is_late: isLate,
      current_version: nextVersion,
      data_origin: "APPLICATION_WORKFLOW",
      updated_at: now.toISOString(),
    };

    if (existing) {
      const { error: upErr } = await supabase
        .from("assignment_submissions")
        .update(subRow)
        .eq("id", submissionId);
      if (upErr) throw new Error(`Failed to update submission: ${upErr.message}`);
    } else {
      const { error: inErr } = await supabase
        .from("assignment_submissions")
        .insert({ ...subRow, created_at: now.toISOString() });
      if (inErr) throw new Error(`Failed to create submission: ${inErr.message}`);
    }

    // Insert version record if not just saving a draft
    if (!isDraft) {
      const versionRow = {
        id: crypto.randomUUID(),
        submission_id: submissionId,
        version_number: nextVersion,
        submitted_text: payload.submittedText || null,
        attachments: JSON.stringify(payload.attachments || []),
        submitted_at: now.toISOString(),
        submitted_by: payload.studentEmail,
        resubmission_reason: payload.resubmissionReason || null,
        created_at: now.toISOString(),
      };

      await supabase.from("submission_versions").insert(versionRow);
    }

    // Append Audit Log
    await supabase.from("audit_logs").insert({
      id: crypto.randomUUID(),
      institution_id: assignment.institution_id,
      actor_id: sessionUser?.id || payload.studentId,
      actor_email: sessionUser?.email || payload.studentEmail,
      actor_role: sessionUser?.role || "STUDENT",
      action: isDraft ? "ASSIGNMENT_DRAFT_SAVED" : "ASSIGNMENT_SUBMITTED",
      resource_type: "ASSIGNMENT_SUBMISSION",
      resource_id: submissionId,
      details: {
        assignmentId: payload.assignmentId,
        studentPrn: payload.studentPrn,
        version: nextVersion,
        isLate,
        isDraft,
      },
      timestamp: now.toISOString(),
    });

    return (await this.getSubmissionById(submissionId, sessionUser))!;
  }

  static async gradeSubmission(
    payload: {
      submissionId: string;
      marksObtained: number;
      facultyEvaluatorId: string;
      facultyEvaluatorName: string;
      facultyEvaluatorEmail: string;
      feedback?: string;
      rubricBreakdown?: IRubricCriterion[];
      revisionRequested?: boolean;
      revisionInstructions?: string;
      isPublished?: boolean;
    },
    sessionUser?: any
  ): Promise<IAssignmentGrade> {
    const supabase = getSupabaseClient();

    if (sessionUser?.role === "STUDENT") {
      throw new Error("Forbidden: Students cannot grade submissions.");
    }

    // Fetch submission with assignment
    const { data: submission, error: subErr } = await supabase
      .from("assignment_submissions")
      .select("*, assignments(id, max_marks, late_penalty_percentage, allow_late_submissions, class_id, department_code, assigned_faculty_id)")
      .eq("id", payload.submissionId)
      .maybeSingle();

    if (subErr || !submission) {
      throw new Error("Submission not found.");
    }

    const assignment = submission.assignments;

    // Cross-department RBAC: Faculty and HODs cannot grade assignments from another department
    if (sessionUser?.role === "FACULTY_MEMBER") {
      if (
        sessionUser.department &&
        assignment?.department_code &&
        sessionUser.department !== assignment.department_code &&
        sessionUser.userId !== assignment.assigned_faculty_id
      ) {
        throw new Error("Forbidden: Faculty cannot grade assignments from another department.");
      }
    } else if (sessionUser?.role === "DEPARTMENT_HEAD") {
      if (
        sessionUser.department &&
        assignment?.department_code &&
        sessionUser.department !== assignment.department_code
      ) {
        throw new Error("Forbidden: Department heads cannot grade assignments from another department.");
      }
    }

    const maxMarks = Number(assignment?.max_marks || 25);

    if (payload.marksObtained < 0 || payload.marksObtained > maxMarks) {
      throw new Error(`Marks obtained (${payload.marksObtained}) must be between 0 and maximum marks (${maxMarks}).`);
    }

    const now = new Date().toISOString();
    const isRevision = !!payload.revisionRequested;
    const isPublished = isRevision ? false : (payload.isPublished !== false);

    // Upsert Grade
    const gradeRow = {
      submission_id: payload.submissionId,
      assignment_id: submission.assignment_id,
      marks_obtained: payload.marksObtained,
      max_marks: maxMarks,
      faculty_evaluator_id: payload.facultyEvaluatorId || sessionUser?.id || "FAC-EVAL",
      faculty_evaluator_name: payload.facultyEvaluatorName || sessionUser?.name || "Evaluator",
      faculty_evaluator_email: payload.facultyEvaluatorEmail || sessionUser?.email || "evaluator@mitadt.edu.in",
      evaluated_at: now,
      feedback: payload.feedback || null,
      rubric_breakdown: JSON.stringify(payload.rubricBreakdown || []),
      revision_requested: isRevision,
      revision_instructions: isRevision ? (payload.revisionInstructions || payload.feedback) : null,
      is_published: isPublished,
      data_origin: "APPLICATION_WORKFLOW",
      updated_at: now,
    };

    const { data: existingGrade } = await supabase
      .from("assignment_grades")
      .select("id")
      .eq("submission_id", payload.submissionId)
      .maybeSingle();

    let gradeId = existingGrade?.id;
    if (existingGrade) {
      await supabase.from("assignment_grades").update(gradeRow).eq("id", existingGrade.id);
    } else {
      gradeId = crypto.randomUUID();
      await supabase.from("assignment_grades").insert({ ...gradeRow, id: gradeId, created_at: now });
    }

    // Update submission status
    const newStatus: AssignmentSubmissionStatus = isRevision ? "REVISION_REQUESTED" : "GRADED";
    await supabase
      .from("assignment_submissions")
      .update({ submission_status: newStatus, updated_at: now })
      .eq("id", payload.submissionId);

    // Append Audit Log
    await supabase.from("audit_logs").insert({
      id: crypto.randomUUID(),
      institution_id: submission.institution_id || "inst-mitadt-pune",
      actor_id: sessionUser?.id || payload.facultyEvaluatorId,
      actor_email: sessionUser?.email || payload.facultyEvaluatorEmail,
      actor_role: sessionUser?.role || "FACULTY_MEMBER",
      action: isRevision ? "ASSIGNMENT_REVISION_REQUESTED" : "ASSIGNMENT_GRADED",
      resource_type: "ASSIGNMENT_GRADE",
      resource_id: gradeId,
      details: {
        submissionId: payload.submissionId,
        marksObtained: payload.marksObtained,
        maxMarks,
        isRevision,
        isPublished,
      },
      timestamp: now,
    });

    return {
      id: gradeId,
      submissionId: payload.submissionId,
      assignmentId: submission.assignment_id,
      marksObtained: payload.marksObtained,
      maxMarks,
      facultyEvaluatorId: gradeRow.faculty_evaluator_id,
      facultyEvaluatorName: gradeRow.faculty_evaluator_name,
      facultyEvaluatorEmail: gradeRow.faculty_evaluator_email,
      evaluatedAt: now,
      feedback: payload.feedback,
      rubricBreakdown: payload.rubricBreakdown,
      revisionRequested: isRevision,
      revisionInstructions: gradeRow.revision_instructions || undefined,
      isPublished: isPublished,
      dataOrigin: "APPLICATION_WORKFLOW",
      createdAt: now,
      updatedAt: now,
    };
  }

  static async getAssignmentAnalytics(
    filters: { classId?: string; departmentCode?: string } = {},
    sessionUser?: any
  ): Promise<IAssignmentAnalyticsSummary> {
    const assignments = await this.listAssignments(filters, sessionUser);
    const supabase = getSupabaseClient();

    let subQuery = supabase
      .from("assignment_submissions")
      .select("id, submission_status, is_late, assignment_id, student_id, student_prn");

    const { data: subsData } = await subQuery;
    const validAssignmentIds = new Set(assignments.map((a) => a.id));
    const subs = (subsData || []).filter((s: any) => validAssignmentIds.has(s.assignment_id));

    const totalAssignments = assignments.length;
    const publishedAssignments = assignments.filter((a) => a.status === "PUBLISHED").length;
    const closedAssignments = assignments.filter((a) => a.status === "CLOSED").length;

    // Slot-level tracking metrics
    const totalSlots = subs.length;
    const submittedSlots = subs.filter((s) => s.submission_status !== "NOT_SUBMITTED" && s.submission_status !== "DRAFT").length;
    const notSubmittedSlots = subs.filter((s) => s.submission_status === "NOT_SUBMITTED").length;
    const draftSlots = subs.filter((s) => s.submission_status === "DRAFT").length;
    const gradedSubmissions = subs.filter((s) => s.submission_status === "GRADED").length;
    const pendingGrading = subs.filter((s) => s.submission_status === "SUBMITTED" || s.submission_status === "UNDER_REVIEW" || s.submission_status === "LATE").length;
    const lateSubmissions = subs.filter((s) => s.is_late).length;
    const revisionRequestedCount = subs.filter((s) => s.submission_status === "REVISION_REQUESTED").length;
    const slotCompletionRatePercentage = totalSlots > 0
      ? Number(((submittedSlots / totalSlots) * 100).toFixed(1))
      : 0;

    // Unique student participation metrics
    const studentSubMap = new Map<string, { assigned: number; submitted: number }>();
    for (const s of subs) {
      const sKey = s.student_id || s.student_prn || s.id;
      if (!studentSubMap.has(sKey)) {
        studentSubMap.set(sKey, { assigned: 0, submitted: 0 });
      }
      const entry = studentSubMap.get(sKey)!;
      entry.assigned++;
      if (s.submission_status !== "NOT_SUBMITTED" && s.submission_status !== "DRAFT") {
        entry.submitted++;
      }
    }

    const totalStudents = studentSubMap.size;
    let participatingStudents = 0;
    let fullCompletionStudents = 0;
    let zeroSubmissionStudents = 0;

    for (const entry of Array.from(studentSubMap.values())) {
      if (entry.submitted > 0) participatingStudents++;
      if (entry.submitted === entry.assigned && entry.assigned > 0) fullCompletionStudents++;
      if (entry.submitted === 0) zeroSubmissionStudents++;
    }

    const studentParticipationRatePercentage = totalStudents > 0
      ? Number(((participatingStudents / totalStudents) * 100).toFixed(1))
      : 0;
    const allAssignmentsCompletedRatePercentage = totalStudents > 0
      ? Number(((fullCompletionStudents / totalStudents) * 100).toFixed(1))
      : 0;

    // Evaluation & grade metrics: fetch grades for valid assignment IDs
    const { data: gradesData } = await supabase
      .from("assignment_grades")
      .select("id, assignment_id, marks_obtained, max_marks, is_published, revision_requested");

    const grades = (gradesData || []).filter((g: any) => validAssignmentIds.has(g.assignment_id));
    const publishedGrades = grades.filter((g: any) => g.is_published === true);
    const unpublishedGrades = grades.filter((g: any) => g.is_published === false);

    const averagePublishedScorePercentage = publishedGrades.length > 0
      ? Number(
          (
            publishedGrades.reduce((sum: number, g: any) => {
              const max = Number(g.max_marks) || 1;
              const marks = Number(g.marks_obtained) || 0;
              return sum + (marks / max) * 100;
            }, 0) / publishedGrades.length
          ).toFixed(1)
        )
      : 0;

    return {
      totalAssignments,
      publishedAssignments,
      closedAssignments,
      totalSlots,
      submittedSlots,
      notSubmittedSlots,
      draftSlots,
      gradedSubmissions,
      pendingGrading,
      lateSubmissions,
      revisionRequestedCount,
      slotCompletionRatePercentage,
      totalStudents,
      participatingStudents,
      fullCompletionStudents,
      zeroSubmissionStudents,
      studentParticipationRatePercentage,
      allAssignmentsCompletedRatePercentage,
      publishedEvaluationsCount: publishedGrades.length,
      unpublishedEvaluationsCount: unpublishedGrades.length,
      totalEvaluationsCount: grades.length,
      averagePublishedScorePercentage,
      // Backward compatibility fields
      totalSubmissions: submittedSlots,
      completionRatePercentage: slotCompletionRatePercentage,
      averageScorePercentage: averagePublishedScorePercentage,
    };
  }
}
