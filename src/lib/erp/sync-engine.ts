import { SupabaseRepository } from "../db/supabase-repository.ts";
import { getERPConnectorForInstitution } from "./connectors/factory.ts";
import { mapRawERPStudentToCanonical } from "./mapper.ts";
import { validateCanonicalStudent, validateRawERPRawBounds } from "./validator.ts";
import { calculateStudentRisk, DEFAULT_RISK_CONFIG_V2 } from "../risk-engine/engine.ts";
import { recordAuditLog } from "../auth/audit.ts";
import { invalidateTenantCache } from "../cache/tenant-cache.ts";
import type { SessionUserPayload } from "../auth/jwt.ts";
import type {
  IERPConnector,
  ERPPreviewResult,
  ERPMappedStudentPreview,
  ERPSyncResult,
  ERPSyncOptions,
} from "./types.ts";

/**
 * Executes a dry-run synchronization preview.
 * Discovers incoming ERP records, validates them, and detects duplicates against Supabase PostgreSQL.
 * Guarantees zero database modifications.
 */
export async function previewERPSync(
  session: SessionUserPayload,
  connector?: IERPConnector
): Promise<ERPPreviewResult> {
  const activeConnector = connector || (await getERPConnectorForInstitution(session.institutionId));
  const rawResult = await activeConnector.fetchRawStudents();
  const rawRecords = Array.isArray(rawResult) ? rawResult : rawResult.students || [];
  const previews: ERPMappedStudentPreview[] = [];

  let insertableCount = 0;
  let skippedCount = 0;
  let rejectedCount = 0;

  // Pre-validate and map all records
  const validatedRecords: Array<{
    raw: any;
    mapped: any;
    validationErrors: string[];
  }> = [];

  const candidateStudentIds: string[] = [];
  const candidateEmails: string[] = [];
  const candidateExternalIds: string[] = [];

  for (const raw of rawRecords) {
    const rawBoundsIssues = validateRawERPRawBounds(raw);
    const mapped = mapRawERPStudentToCanonical(raw);
    const validation = validateCanonicalStudent(mapped);
    const allErrors = [...rawBoundsIssues, ...validation.errors];

    if (!validation.isValid || rawBoundsIssues.length > 0) {
      previews.push({
        raw,
        mapped,
        status: "VALIDATION_ERROR",
        reasons: allErrors,
      });
      rejectedCount++;
    } else {
      validatedRecords.push({ raw, mapped, validationErrors: [] });
      if (mapped.studentId) candidateStudentIds.push(mapped.studentId.toUpperCase());
      if (mapped.email) candidateEmails.push(mapped.email.toLowerCase());
      if (mapped.externalSourceId) candidateExternalIds.push(mapped.externalSourceId);
    }
  }

  // Batch query collision detection against genuine Supabase records for this institution
  let existingStudents: any[] = [];

  if (validatedRecords.length > 0) {
    const res = await SupabaseRepository.listStudents(
      { limit: 2000 },
      { institutionId: session.institutionId }
    );
    existingStudents = (res.data || []).filter(
      (s: any) =>
        candidateStudentIds.includes(s.studentId?.toUpperCase() || "") ||
        candidateEmails.includes(s.email?.toLowerCase() || "")
    );
  }

  const studentIdSet = new Map<string, any>();
  const emailSet = new Map<string, any>();
  const externalIdSet = new Map<string, any>();

  for (const s of existingStudents) {
    if (s.studentId) studentIdSet.set(s.studentId.toUpperCase(), s);
    if (s.email) emailSet.set(s.email.toLowerCase(), s);
    if (s.externalSourceId) externalIdSet.set(`${s.sourceSystem || ""}:${s.externalSourceId}`, s);
  }

  // Evaluate collisions in-memory in O(1)
  for (const item of validatedRecords) {
    const { raw, mapped } = item;
    const existing =
      studentIdSet.get(mapped.studentId.toUpperCase()) ||
      emailSet.get(mapped.email.toLowerCase()) ||
      (mapped.externalSourceId
        ? externalIdSet.get(`${mapped.sourceSystem || ""}:${mapped.externalSourceId}`)
        : undefined);

    if (existing) {
      previews.push({
        raw,
        mapped,
        status: "DUPLICATE_SKIPPED",
        reasons: [
          `Existing record found in database (${existing.studentId} - ${existing.email}). Preserved without overwrite.`,
        ],
        existingStudentId: existing.studentId,
      });
      skippedCount++;
    } else {
      previews.push({
        raw,
        mapped,
        status: "READY_TO_INSERT",
        reasons: ["Validated: Ready for insertion into student directory."],
      });
      insertableCount++;
    }
  }

  // Audit dry-run preview (non-blocking)
  await recordAuditLog({
    institutionId: session.institutionId,
    actorId: session.userId,
    actorEmail: session.email,
    actorRole: session.role,
    action: "ERP_SYNC_PREVIEWED",
    resourceType: "SYSTEM_CONFIG",
    details: {
      providerId: activeConnector.providerId,
      discoveredCount: rawRecords.length,
      insertableCount,
      skippedCount,
      rejectedCount,
    },
  });

  return {
    providerId: activeConnector.providerId,
    providerName: activeConnector.providerName,
    isSimulated: activeConnector.isSimulated,
    discoveredCount: rawRecords.length,
    insertableCount,
    skippedCount,
    rejectedCount,
    previews,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Executes authorized synchronization into Supabase PostgreSQL.
 * Applies explicit conflict resolution (Insert New / Skip Collisions),
 * recalculates deterministic rule-v2.0 risk on accepted records,
 * and records comprehensive audit and job logs.
 */
export async function executeERPSync(
  session: SessionUserPayload,
  options: ERPSyncOptions = {},
  connector?: IERPConnector
): Promise<ERPSyncResult> {
  const activeConnector = connector || (await getERPConnectorForInstitution(session.institutionId));
  const startTime = Date.now();
  const jobId = `sync-${activeConnector.providerId}-${Date.now()}`;
  const syncMode = options.syncMode || "INSERT_ONLY";

  // Step 1: Run dry-run validation preview
  const preview = await previewERPSync(session, activeConnector);

  const insertablePreviews = preview.previews.filter((p) => {
    if (p.status !== "READY_TO_INSERT") return false;
    if (
      options.selectedExternalIds &&
      options.selectedExternalIds.length > 0 &&
      !options.selectedExternalIds.includes(p.raw.external_student_id)
    ) {
      return false;
    }
    return true;
  });

  const insertedStudentIds: string[] = [];
  const diagnostics: Array<{
    studentId?: string;
    externalId?: string;
    reason: string;
    severity: "ERROR" | "WARNING" | "INFO";
  }> = [];

  // Log skipped and rejected items
  preview.previews.forEach((p) => {
    if (p.status === "DUPLICATE_SKIPPED") {
      diagnostics.push({
        studentId: p.mapped.studentId,
        externalId: p.raw.external_student_id,
        reason: p.reasons.join("; "),
        severity: "INFO",
      });
    } else if (p.status === "VALIDATION_ERROR") {
      diagnostics.push({
        studentId: p.mapped.studentId,
        externalId: p.raw.external_student_id,
        reason: p.reasons.join("; "),
        severity: "WARNING",
      });
    }
  });

  let failedCount = 0;

  if (insertablePreviews.length > 0) {
    const studentDocsToInsert = insertablePreviews.map((p) => {
      // Calculate deterministic rule-v2.0 risk score
      const riskCalc = calculateStudentRisk({
        studentId: p.mapped.studentId,
        currentGpa: p.mapped.currentGpa,
        attendanceRate: p.mapped.attendanceRate,
        assignmentSubmissionRate: p.mapped.assignmentSubmissionRate,
        lmsActivityHoursPerWeek: p.mapped.lmsActivityHoursPerWeek,
      }, DEFAULT_RISK_CONFIG_V2);

      return {
        institutionId: session.institutionId,
        studentId: p.mapped.studentId,
        firstName: p.mapped.firstName,
        lastName: p.mapped.lastName,
        email: p.mapped.email,
        department: p.mapped.department,
        academicYear: p.mapped.academicYear,
        cohort: p.mapped.cohort,
        semester: p.mapped.semester,
        status: p.mapped.status,
        program: p.mapped.program,
        specialization: p.mapped.specialization,
        currentGpa: p.mapped.currentGpa,
        attendanceRate: p.mapped.attendanceRate,
        assignmentSubmissionRate: p.mapped.assignmentSubmissionRate,
        lmsActivityHoursPerWeek: p.mapped.lmsActivityHoursPerWeek,
        currentRiskLevel: riskCalc.riskLevel,
        currentRiskScore: riskCalc.riskScore,
        lastAssessmentDate: new Date(),
        assignedMentorName: p.mapped.assignedMentorName,
        assignedMentorEmail: p.mapped.assignedMentorEmail,
        sourceSystem: p.mapped.sourceSystem,
        externalSourceId: p.mapped.externalSourceId,
      };
    });

    try {
      // Safe batch upsert into Supabase PostgreSQL
      const insertedRows = await SupabaseRepository.batchUpsertStudents(
        studentDocsToInsert as any,
        session.institutionId
      );
      const insertedCount = insertedRows.length;

      studentDocsToInsert.forEach((doc) => {
        insertedStudentIds.push(doc.studentId);
      });

      if (insertedCount > 0) {
        // Invalidate cached stats and analytics for this institution
        invalidateTenantCache(session.institutionId);
      }

      diagnostics.push({
        reason: `Successfully persisted ${insertedCount} student records into Supabase PostgreSQL.`,
        severity: "INFO",
      });
    } catch (err: any) {
      failedCount = insertablePreviews.length;
      diagnostics.push({
        reason: `Database persistence error: ${err.message}`,
        severity: "ERROR",
      });
    }
  }

  const durationMs = Date.now() - startTime;
  const finalStatus =
    failedCount > 0 && insertedStudentIds.length > 0
      ? "PARTIAL_SUCCESS"
      : failedCount > 0
      ? "FAILED"
      : "SUCCESS";

  const result: ERPSyncResult = {
    jobId,
    success: finalStatus !== "FAILED",
    providerId: activeConnector.providerId,
    providerName: activeConnector.providerName,
    isSimulated: activeConnector.isSimulated,
    syncMode,
    counts: {
      discovered: preview.discoveredCount,
      inserted: insertedStudentIds.length,
      updated: 0,
      skipped: preview.skippedCount,
      rejected: preview.rejectedCount,
      failed: failedCount,
    },
    insertedStudentIds,
    durationMs,
    diagnostics,
  };

  // Persist ERPSyncLog record in Supabase
  try {
    await SupabaseRepository.recordERPSyncLog({
      institutionId: session.institutionId,
      triggerType: "MANUAL",
      status: finalStatus,
      recordsProcessed: preview.discoveredCount,
      recordsCreated: insertedStudentIds.length,
      recordsUpdated: 0,
      recordsFailed: failedCount,
      durationMs,
      errorDetails: { diagnostics: result.diagnostics },
    });

    // Update InstitutionERPConfig with checkpoint and status in Supabase
    await SupabaseRepository.upsertInstitutionERPConfig({
      institutionId: session.institutionId,
      provider: activeConnector.providerId,
      syncStatus: finalStatus,
      lastSyncAt: new Date(),
    });
  } catch (logErr) {
    console.error("[ERPSyncLog Error]: Failed to persist sync job history to Supabase.", logErr);
  }

  // Record AuditLog entry
  await recordAuditLog({
    institutionId: session.institutionId,
    actorId: session.userId,
    actorEmail: session.email,
    actorRole: session.role,
    action: "ERP_SYNC_COMMITTED",
    resourceType: "SYSTEM_CONFIG",
    resourceId: jobId,
    details: {
      jobId,
      providerId: activeConnector.providerId,
      counts: result.counts,
      durationMs,
      status: finalStatus,
    },
  });

  return result;
}
