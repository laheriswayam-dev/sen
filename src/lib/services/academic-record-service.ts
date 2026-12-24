/**
 * EDU-INSIGHT — Unified Academic Record Domain Service (Supabase-Only)
 *
 * Centralized domain service for academic records, SGPA/CGPA evaluation,
 * and provenance enrichment with dynamic institutional policy injection.
 * Operates exclusively on Supabase PostgreSQL via SupabaseRepository.
 */

import type { IAcademicRecord } from "@/types/domain";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import { calculateCumulativeCgpa, type SemesterRecordInput } from "@/lib/academic/sgpa-cgpa";
import { resolveRecordProvenance, getProvenanceMetadata } from "@/lib/academic/provenance";
import {
  validateCourseRecordInput,
  DEFAULT_INSTITUTION_POLICY,
  type IInstitutionPolicy,
} from "@/lib/academic/institution-policy";
import { StudentService } from "./student-service";
import type { SessionUserPayload } from "@/lib/auth/jwt";

export class AcademicRecordService {
  /**
   * Retrieves coursework history and calculated SGPA/CGPA for an authorized student.
   * Enforces student-level faculty and institutional RBAC restrictions.
   */
  static async listRecordsByStudent(
    studentIdentifier: string,
    session: SessionUserPayload
  ): Promise<{
    isDemoData: boolean;
    studentId: string;
    academicStanding?: string;
    records: any[];
    calculatedAcademicSummary: any;
  }> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to list academic records.");
      err.statusCode = 401;
      throw err;
    }

    const student = await StudentService.getStudentById(studentIdentifier, session);
    if (!student) {
      const err: any = new Error("Student record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    const rawRecords = await SupabaseRepository.listAcademicRecords({
      studentId: student.studentId,
      institutionId: session.institutionId,
    });

    // Group records by academic term / semester for calculations
    const semestersMap = new Map<string, SemesterRecordInput>();

    for (const rec of rawRecords) {
      const termKey = rec.academicTerm || `Semester ${rec.semester || student.semester || 1}`;
      if (!semestersMap.has(termKey)) {
        semestersMap.set(termKey, {
          academicTerm: termKey,
          semester: rec.semester || student.semester || 1,
          courses: [],
          isCompleted: rec.resultStatus !== "IN_PROGRESS" && rec.resultStatus !== "INCOMPLETE",
        });
      }
      semestersMap.get(termKey)!.courses.push({
        courseCode: rec.courseCode,
        courseName: rec.courseName,
        credits: rec.credits,
        letterGrade: rec.letterGrade || rec.finalGrade || null,
        gradePoint: rec.gradePoint !== undefined && rec.gradePoint !== null ? rec.gradePoint : null,
        marksObtained: rec.totalMarks !== undefined && rec.totalMarks !== null ? rec.totalMarks : null,
        midtermScore: rec.midtermScore !== undefined && rec.midtermScore !== null ? rec.midtermScore : null,
        attemptNumber: rec.attemptNumber || 1,
        isBacklog: Boolean(rec.isBacklog),
        reExamStatus: rec.reExamStatus,
        resultStatus: rec.resultStatus as any,
      });
    }

    // Resolve institutional policy if configured
    const instConfig = await SupabaseRepository.getInstitutionConfig(session.institutionId).catch(() => null);
    const policy: IInstitutionPolicy = (instConfig?.institutionPolicy as IInstitutionPolicy) || DEFAULT_INSTITUTION_POLICY;

    const calculationResult = calculateCumulativeCgpa(
      Array.from(semestersMap.values()),
      undefined,
      policy
    );

    const enrichedRecords = rawRecords.map((rec) => {
      const resolvedProvenance = resolveRecordProvenance(rec);
      const state = rec.provenanceState || resolvedProvenance;
      return {
        ...rec,
        provenanceState: state,
        provenanceMetadata: getProvenanceMetadata(state),
      };
    });

    return {
      isDemoData: false,
      studentId: student.studentId,
      academicStanding: calculationResult.academicStanding,
      records: enrichedRecords,
      calculatedAcademicSummary: calculationResult,
    };
  }

  /**
   * Recalculates and persists a student's SGPA, CGPA, credits, active backlogs,
   * and academic standing based on their complete coursework and re-examination history.
   * Uses SupabaseRepository exclusively. Never leaves student standing silently stale.
   */
  static async recalculateStudentAcademicStanding(
    studentId: string,
    institutionId: string
  ): Promise<any> {
    if (!studentId || !institutionId) {
      throw new Error("studentId and institutionId are mandatory for standing recalculation.");
    }

    const student = await SupabaseRepository.findStudentById(studentId, institutionId);
    if (!student) {
      throw new Error(`Cannot recalculate standing: Student '${studentId}' not found in institution '${institutionId}'.`);
    }

    // Retrieve full chronological coursework history from Supabase
    const rawRecords = await SupabaseRepository.getStudentAcademicHistory(
      student.studentId,
      institutionId
    );

    const semestersMap = new Map<string, SemesterRecordInput>();
    for (const rec of rawRecords) {
      const termKey = rec.academicTerm || `Semester ${rec.semester || 1}`;
      if (!semestersMap.has(termKey)) {
        semestersMap.set(termKey, {
          academicTerm: termKey,
          semester: rec.semester || 1,
          courses: [],
          isCompleted: rec.resultStatus !== "IN_PROGRESS" && rec.resultStatus !== "INCOMPLETE",
        });
      }
      semestersMap.get(termKey)!.courses.push({
        courseCode: rec.courseCode,
        courseName: rec.courseName,
        credits: rec.credits,
        letterGrade: rec.letterGrade || rec.finalGrade || null,
        gradePoint: rec.gradePoint !== undefined && rec.gradePoint !== null ? rec.gradePoint : null,
        marksObtained: rec.totalMarks !== undefined && rec.totalMarks !== null ? rec.totalMarks : null,
        midtermScore: rec.midtermScore !== undefined && rec.midtermScore !== null ? rec.midtermScore : null,
        attemptNumber: rec.attemptNumber || 1,
        isBacklog: Boolean(rec.isBacklog),
        reExamStatus: rec.reExamStatus,
        resultStatus: rec.resultStatus as any,
      });
    }

    const instConfig = await SupabaseRepository.getInstitutionConfig(institutionId).catch(() => null);
    const policy: IInstitutionPolicy = (instConfig?.institutionPolicy as IInstitutionPolicy) || DEFAULT_INSTITUTION_POLICY;

    const calcResult = calculateCumulativeCgpa(
      Array.from(semestersMap.values()),
      undefined,
      policy
    );

    const updateFields: Record<string, any> = {
      academicStanding: calcResult.academicStanding,
      totalCreditsEarned: calcResult.cumulativeCreditsEarned,
      totalCreditsRegistered: calcResult.cumulativeCreditsRegistered,
      activeBacklogsCount: calcResult.activeBacklogsCount !== undefined ? calcResult.activeBacklogsCount : 0,
    };

    if (calcResult.cgpa !== null && calcResult.cgpa !== undefined) {
      updateFields.currentCgpa = calcResult.cgpa;
      updateFields.currentGpa = calcResult.cgpa;
    }
    if (calcResult.currentSgpa !== null && calcResult.currentSgpa !== undefined) {
      updateFields.currentSgpa = calcResult.currentSgpa;
    }

    // Persist updated aggregates back to Supabase
    const updated = await SupabaseRepository.updateStudent(
      student.studentId || student.id,
      updateFields,
      institutionId
    );

    if (!updated) {
      throw new Error(`Failed to persist recalculated academic standing for student '${student.studentId}'.`);
    }

    return {
      ...calcResult,
      currentCgpa: calcResult.cgpa,
      totalCreditsEarned: calcResult.cumulativeCreditsEarned,
      totalCreditsRegistered: calcResult.cumulativeCreditsRegistered,
      student: updated,
    };
  }

  /**
   * Appends a new academic record with Indian higher-ed grading validation.
   * Automatically recalculates and persists the student's standing in Supabase.
   */
  static async createRecord(
    data: any,
    session: SessionUserPayload
  ): Promise<IAcademicRecord> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to create academic record.");
      err.statusCode = 401;
      throw err;
    }

    const instConfig = await SupabaseRepository.getInstitutionConfig(session.institutionId).catch(() => null);
    const policy: IInstitutionPolicy = (instConfig?.institutionPolicy as IInstitutionPolicy) || DEFAULT_INSTITUTION_POLICY;

    const validation = validateCourseRecordInput(data, policy);
    if (!validation.isValid) {
      const err: any = new Error(validation.errors.join("; "));
      err.statusCode = 400;
      throw err;
    }

    const student = await StudentService.getStudentById(data.studentId, session);
    if (!student) {
      const err: any = new Error("Target student not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    const created = await SupabaseRepository.createAcademicRecord({
      ...data,
      institutionId: session.institutionId,
      studentId: student.studentId,
      attendancePercentage:
        validation.derivedAttendancePercentage !== null
          ? validation.derivedAttendancePercentage
          : (typeof data.attendancePercentage === "number" ? data.attendancePercentage : undefined),
      totalMarks:
        validation.derivedTotalMarks !== null
          ? validation.derivedTotalMarks
          : (typeof data.totalMarks === "number" ? data.totalMarks : undefined),
    });

    // Recalculate student aggregates upon coursework creation
    try {
      await this.recalculateStudentAcademicStanding(student.studentId, session.institutionId);
    } catch (recalcErr: any) {
      throw new Error(`Academic record created, but standing recalculation failed: ${recalcErr.message}`);
    }

    return created;
  }

  /**
   * Updates an existing academic record and triggers recalculation of student standing in Supabase.
   */
  static async updateRecord(
    recordId: string,
    data: any,
    session: SessionUserPayload
  ): Promise<IAcademicRecord> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to update academic record.");
      err.statusCode = 401;
      throw err;
    }

    const existingRecord = await SupabaseRepository.findAcademicRecordById(recordId, session.institutionId);
    if (!existingRecord) {
      const err: any = new Error("Academic record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    // Verify caller has access to the target student
    const student = await StudentService.getStudentById(existingRecord.studentId, session);
    if (!student) {
      const err: any = new Error("Academic record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    const updated = await SupabaseRepository.updateAcademicRecord(recordId, data, session.institutionId);

    // Recalculate student aggregates
    try {
      await this.recalculateStudentAcademicStanding(existingRecord.studentId, session.institutionId);
    } catch (recalcErr: any) {
      throw new Error(`Academic record updated, but standing recalculation failed: ${recalcErr.message}`);
    }

    return updated;
  }
}
