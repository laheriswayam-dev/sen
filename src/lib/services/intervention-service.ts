/**
 * EDU-INSIGHT — Unified Intervention Domain Service (Supabase-Only)
 *
 * Authoritative service boundary for all intervention operations.
 * Operates exclusively on Supabase PostgreSQL via SupabaseRepository.
 * Strictly enforces institution scoping, mentor-to-student authorization,
 * human-in-the-loop validation, and atomic follow-up append routines.
 */

import type { IIntervention, IFollowUpEntry } from "@/types/domain";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { canAccessStudent } from "@/lib/auth/rbac";
import { StudentService } from "./student-service";
import type { SessionUserPayload } from "@/lib/auth/jwt";

export interface InterventionQueryParams {
  page?: number;
  limit?: number;
  status?: string;
  priority?: string;
  type?: string;
  studentId?: string;
  search?: string;
}

export class InterventionService {
  /**
   * Retrieves interventions scoped to the caller's institution and role.
   */
  static async listInterventions(
    params: InterventionQueryParams,
    session: SessionUserPayload
  ): Promise<any> {
    if (!session || !session.institutionId) {
      throw new Error("Authentication required to list interventions.");
    }

    let departmentScope: string | undefined = undefined;
    let assignedStaffEmailScope: string | undefined = undefined;

    if (session.role === "DEPARTMENT_HEAD" || session.role === "FACULTY_MEMBER") {
      departmentScope = session.department;
    } else if (session.role === "MENTOR" || session.role === "FACULTY_MENTOR") {
      assignedStaffEmailScope = session.email.toLowerCase();
    }

    const interventions = await SupabaseRepository.listInterventions({
      institutionId: session.institutionId,
      studentId: params.studentId,
      status: params.status && params.status !== "ALL" ? params.status : undefined,
      department: departmentScope,
      assignedStaffEmail: assignedStaffEmailScope,
    });

    let filtered = interventions;

    if (params.priority && params.priority !== "ALL") {
      filtered = filtered.filter((i) => i.priority === params.priority);
    }
    if (params.type && params.type !== "ALL") {
      filtered = filtered.filter((i) => i.interventionType === params.type);
    }
    if (params.search) {
      const q = params.search.toLowerCase().trim();
      filtered = filtered.filter(
        (i) =>
          (i.title && i.title.toLowerCase().includes(q)) ||
          (i.studentName && i.studentName.toLowerCase().includes(q)) ||
          (i.studentId && i.studentId.toLowerCase().includes(q)) ||
          (i.notes && i.notes.toLowerCase().includes(q)) ||
          (i.assignedStaffName && i.assignedStaffName.toLowerCase().includes(q))
      );
    }

    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 10));
    const total = filtered.length;
    const paginated = filtered.slice((page - 1) * limit, page * limit);

    return {
      isDemoData: false,
      interventions: paginated,
      data: paginated,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Resolves an intervention by ID with student authorization checks.
   */
  static async getInterventionById(
    id: string,
    session: SessionUserPayload
  ): Promise<IIntervention | null> {
    if (!session || !session.institutionId) return null;

    const item = await SupabaseRepository.findInterventionById(id, session.institutionId);
    if (!item) return null;

    const student = await StudentService.getStudentById(item.studentId, session);
    if (!student || !canAccessStudent(session, student)) {
      const err: any = new Error("Forbidden: You do not have permission to access this intervention.");
      err.statusCode = 403;
      throw err;
    }

    return item;
  }

  /**
   * Creates a new intervention. Strictly requires human-in-the-loop authorized session.
   * AI agents cannot automatically create interventions without human confirmation.
   */
  static async createIntervention(
    data: any,
    session: SessionUserPayload
  ): Promise<IIntervention> {
    if (!session || !session.userId || !session.institutionId) {
      const err: any = new Error("Authentication required to create an intervention.");
      err.statusCode = 401;
      throw err;
    }

    // Verify human session: cannot be triggered by unauthenticated/automated background worker
    if (
      session.userId === "SYSTEM" ||
      session.userId.toLowerCase().includes("bot") ||
      session.userId.toLowerCase().startsWith("ai-") ||
      (session as any).role === "AI_AGENT" ||
      (session as any).role === "AI_ADVISOR" ||
      String((session as any).role || "").toUpperCase().includes("AI")
    ) {
      const err: any = new Error("Human faculty or mentor session required. Automated AI agents cannot autonomously create interventions.");
      err.statusCode = 403;
      throw err;
    }

    const student = await StudentService.getStudentById(data.studentId, session);
    if (!student) {
      const err: any = new Error(`Student '${data.studentId}' not found in your institution or inaccessible.`);
      err.statusCode = 404;
      throw err;
    }

    if (!canAccessStudent(session, student)) {
      const err: any = new Error("You are not authorized to create interventions for this student.");
      err.statusCode = 403;
      throw err;
    }

    return SupabaseRepository.createIntervention({
      institutionId: session.institutionId,
      studentId: student.studentId,
      studentRef: student.id,
      department: student.department,
      mentorName: session.name,
      assignedStaffId: session.userId,
      assignedStaffEmail: (data.assignedStaffEmail || session.email).toLowerCase(),
      assignedStaffName: data.assignedStaffName || session.name,
      assignedStaffRole: session.role,
      createdByUserId: session.userId,
      createdByRole: session.role,
      createdByName: session.name,
      title: data.title,
      interventionType: data.interventionType,
      priority: data.priority || "MEDIUM",
      status: "OPEN",
      sessionDate: data.sessionDate || new Date(),
      dueDate: data.dueDate,
      notes: data.notes,
      actionItems: data.actionItems || [],
      nextFollowUpDate: data.nextFollowUpDate,
      linkedRiskScore: data.linkedRiskScore,
      linkedRiskLevel: data.linkedRiskLevel,
      triggerReason: data.triggerReason,
      baselineSnapshot: data.baselineSnapshot,
      followUps: [],
    });
  }

  /**
   * Updates an intervention record with RBAC verification.
   */
  static async updateIntervention(
    id: string,
    data: any,
    session: SessionUserPayload
  ): Promise<IIntervention> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required.");
      err.statusCode = 401;
      throw err;
    }

    const item = await this.getInterventionById(id, session);
    if (!item) {
      const err: any = new Error("Intervention record not found.");
      err.statusCode = 404;
      throw err;
    }

    return SupabaseRepository.updateIntervention(item.id || id, data, session.institutionId);
  }

  /**
   * Appends a follow-up action to an intervention atomically via PostgreSQL RPC.
   * Actor identity is strictly derived from the authenticated session.
   * Client-supplied actorId/actorName/actorRole in the request body is NEVER trusted.
   */
  static async addFollowUp(
    id: string,
    data: any,
    session: SessionUserPayload
  ): Promise<IFollowUpEntry> {
    if (!session || !session.userId || !session.institutionId) {
      const err: any = new Error("Authentication required to add a follow-up entry.");
      err.statusCode = 401;
      throw err;
    }

    const item = await this.getInterventionById(id, session);
    if (!item) {
      const err: any = new Error("Intervention record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    // Securely construct follow-up entry with trusted server-side session identity
    const followUp: IFollowUpEntry = {
      id: `fu-${Date.now()}`,
      date: new Date(),
      actorId: session.userId,
      actorName: session.name,
      actorRole: session.role,
      actionTaken: data.actionTaken || "Checkpoint conducted",
      observations: data.observations || data.notes || "Follow-up notes recorded",
      outcome: data.outcome,
      nextSteps: data.nextSteps,
      nextFollowUpDate: data.nextFollowUpDate ? new Date(data.nextFollowUpDate) : undefined,
    };

    // Invoke atomic PostgreSQL stored procedure via SupabaseRepository
    await SupabaseRepository.addFollowUpEntry(
      item.id || id,
      followUp,
      session.institutionId
    );

    return followUp;
  }

  /**
   * Updates the final outcome of an intervention and marks it COMPLETED.
   */
  static async updateInterventionOutcome(
    id: string,
    outcomeData: {
      finalOutcome: string;
      outcomeSummary?: string;
      completionNotes?: string;
      postOutcomeSnapshot?: Record<string, any>;
    },
    session: SessionUserPayload
  ): Promise<IIntervention> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to update outcome.");
      err.statusCode = 401;
      throw err;
    }

    const item = await this.getInterventionById(id, session);
    if (!item) {
      const err: any = new Error("Intervention record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    return SupabaseRepository.updateInterventionOutcome(
      item.id || id,
      {
        ...outcomeData,
        completedBy: session.name,
      },
      session.institutionId
    );
  }
}
