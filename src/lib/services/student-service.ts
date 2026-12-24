/**
 * EDU-INSIGHT — Unified Student Domain Service (Supabase-Only)
 *
 * Authoritative service boundary for all student retrieval and mutation operations.
 * Operates exclusively against Supabase PostgreSQL via SupabaseRepository.
 * Enforces institution isolation, role-based access control (RBAC), and strict data integrity.
 */

import type { IStudent } from "@/types/domain";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import {
  canAccessStudent,
  buildStudentQueryScope,
  hasPermission,
  isDepartmentMatch,
} from "@/lib/auth/rbac";
import type { SessionUserPayload } from "@/lib/auth/jwt";

export interface StudentQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  department?: string;
  departmentCode?: string;
  academicYear?: string;
  division?: string;
  classId?: string;
  classRef?: string;
  academicTerm?: string;
  cohort?: string;
  studyYear?: number;
  section?: string;
  semester?: number;
  status?: string;
  riskLevel?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface StudentListResult {
  isDemoData: boolean;
  data: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class StudentService {
  /**
   * Retrieves a paginated, scoped list of students.
   * Scopes queries strictly to institution and caller's RBAC boundaries.
   */
  static async listStudents(
    params: StudentQueryParams,
    session: SessionUserPayload
  ): Promise<StudentListResult> {
    if (!session || !session.institutionId) {
      throw new Error("Authentication and institution scope required to list students.");
    }

    const scope = buildStudentQueryScope(session);

    // Verify department authorization for Department Heads and Faculty
    if (params.department && params.department !== "ALL" && params.department !== "All Departments") {
      if (session.role === "DEPARTMENT_HEAD" || session.role === "FACULTY_MEMBER") {
        if (!isDepartmentMatch(params.department, session.department)) {
          // Caller attempted to access another department; fail closed
          return {
            isDemoData: false,
            data: [],
            pagination: { page: params.page || 1, limit: params.limit || 10, total: 0, totalPages: 0 },
          };
        }
      }
    }

    return SupabaseRepository.listStudents(params, scope);
  }

  /**
   * Resolves a student strictly scoped by institutionId, without caller-level RBAC filtering.
   * Useful for internal services needing to distinguish 404 (not in institution) from 403 (unauthorized caller).
   */
  static async getStudentInInstitution(
    id: string,
    institutionId: string
  ): Promise<IStudent | null> {
    if (!id || !institutionId) return null;
    return SupabaseRepository.findStudentById(id, institutionId);
  }

  /**
   * Resolves a single student by identifier (studentId or UUID) with strict RBAC enforcement.
   * Returns null if student does not exist or caller is unauthorized.
   */
  static async getStudentById(
    id: string,
    session: SessionUserPayload
  ): Promise<IStudent | null> {
    if (!session || !session.institutionId) return null;
    const student = await this.getStudentInInstitution(id, session.institutionId);
    if (!student) return null;
    if (!canAccessStudent(session, student)) return null;
    return student;
  }

  /**
   * Resolves a single student by academic registration ID (e.g. 'CS2026001') with RBAC enforcement.
   */
  static async getStudentByRegistrationId(
    registrationId: string,
    session: SessionUserPayload
  ): Promise<IStudent | null> {
    if (!session || !session.institutionId) return null;
    const student = await SupabaseRepository.getStudentByRegistrationId(registrationId, session.institutionId);
    if (!student) return null;
    if (!canAccessStudent(session, student)) return null;
    return student;
  }

  /**
   * Creates a new student record within the caller's institution.
   */
  static async createStudent(
    data: any,
    session: SessionUserPayload
  ): Promise<IStudent> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to create a student.");
      err.statusCode = 401;
      throw err;
    }

    if (!hasPermission(session.role, "students:create")) {
      const err: any = new Error("You do not have permission to create student records.");
      err.statusCode = 403;
      throw err;
    }

    // Enforce Department Head scope: cannot create students outside own department
    if (session.role === "DEPARTMENT_HEAD" && session.department) {
      if (data.department && !isDepartmentMatch(data.department, session.department)) {
        const err: any = new Error(`Department heads can only create students in their own department (${session.department}).`);
        err.statusCode = 403;
        throw err;
      }
    }

    return SupabaseRepository.createStudent({
      ...data,
      institutionId: session.institutionId,
    });
  }

  /**
   * Updates an existing student record with RBAC validation.
   */
  static async updateStudent(
    id: string,
    data: any,
    session: SessionUserPayload
  ): Promise<IStudent> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to update student.");
      err.statusCode = 401;
      throw err;
    }

    const student = await this.getStudentById(id, session);
    if (!student) {
      const err: any = new Error("Student record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    if (!hasPermission(session.role, "students:edit")) {
      const err: any = new Error("You do not have permission to edit student records.");
      err.statusCode = 403;
      throw err;
    }

    const studentIdentifier = student.studentId || student.id;
    if (!studentIdentifier) {
      const err: any = new Error("Invalid student record missing canonical identifier.");
      err.statusCode = 500;
      throw err;
    }

    return SupabaseRepository.updateStudent(
      studentIdentifier,
      data,
      session.institutionId
    );
  }

  /**
   * Reassigns a student to a different class with capacity and department checks.
   */
  static async reassignClass(
    studentIdentifier: string,
    classCode: string,
    session: SessionUserPayload
  ): Promise<IStudent> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to reassign class.");
      err.statusCode = 401;
      throw err;
    }

    const student = await this.getStudentById(studentIdentifier, session);
    if (!student) {
      const err: any = new Error("Student record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    // Verify target class exists in the same institution
    const targetClass = await SupabaseRepository.findClassById(classCode, session.institutionId);
    if (!targetClass) {
      const err: any = new Error(`Target class '${classCode}' not found in this institution.`);
      err.statusCode = 404;
      throw err;
    }

    // Check capacity before attempting assignment
    const capacityInfo = await SupabaseRepository.getClassCapacitySummary(classCode, session.institutionId);
    if (capacityInfo && capacityInfo.remainingSeats <= 0 && capacityInfo.classCode !== student.classId) {
      const err: any = new Error(`Class '${classCode}' has reached its maximum capacity of ${capacityInfo.capacity} students.`);
      err.statusCode = 409;
      throw err;
    }

    const stuId = student.studentId || student.id;
    if (!stuId) {
      const err: any = new Error("Invalid student record missing canonical identifier.");
      err.statusCode = 500;
      throw err;
    }

    return SupabaseRepository.updateStudent(
      stuId,
      {
        classRef: targetClass.id,
        classId: targetClass.classCode,
        section: targetClass.section,
        studyYear: targetClass.studyYear,
        departmentCode: targetClass.departmentCode,
      },
      session.institutionId
    );
  }

  /**
   * Soft-deletes a student record via archival.
   */
  static async archiveStudent(
    id: string,
    session: SessionUserPayload
  ): Promise<IStudent> {
    if (!session || !session.institutionId) {
      const err: any = new Error("Authentication required to archive student.");
      err.statusCode = 401;
      throw err;
    }

    if (session.role !== "INSTITUTION_ADMIN") {
      const err: any = new Error("Only institution administrators can archive student records.");
      err.statusCode = 403;
      throw err;
    }

    const student = await this.getStudentById(id, session);
    if (!student) {
      const err: any = new Error("Student record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    const stuId = student.studentId || student.id;
    if (!stuId) {
      const err: any = new Error("Invalid student record missing canonical identifier.");
      err.statusCode = 500;
      throw err;
    }

    return SupabaseRepository.archiveStudent(
      stuId,
      session.institutionId
    );
  }
}
