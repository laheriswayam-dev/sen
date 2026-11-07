import type { SessionUserPayload, UserRole } from "./jwt.ts";
import {
  getDatabaseDepartmentAliases,
  isCanonicalDepartmentMatch,
  resolveCanonicalDepartmentName,
} from "../search/search-normalizer.ts";

export function normalizeClassIdForComparison(classId?: string | null): string {
  if (!classId) return "";
  return classId
    .toLowerCase()
    .trim()
    .replace(/-btech-/g, "-")
    .replace(/-ece-/g, "-entc-");
}

export type Permission =
  | "users:manage"
  | "institution:configure"
  | "audit:view"
  | "students:view_all"
  | "students:view_department"
  | "students:view_assigned"
  | "students:export_reports"
  | "students:create"
  | "students:edit"
  | "students:archive"
  | "students:import_csv"
  | "academic_records:create"
  | "academic_records:view"
  | "interventions:manage_all"
  | "interventions:manage_department"
  | "interventions:manage_assigned"
  | "risk:view_all"
  | "risk:view_department"
  | "risk:view_assigned";

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: [
    "users:manage",
    "institution:configure",
    "audit:view",
    "students:view_all",
    "students:view_department",
    "students:view_assigned",
    "students:export_reports",
    "students:create",
    "students:edit",
    "students:archive",
    "students:import_csv",
    "academic_records:create",
    "academic_records:view",
    "interventions:manage_all",
    "interventions:manage_department",
    "interventions:manage_assigned",
    "risk:view_all",
    "risk:view_department",
    "risk:view_assigned",
  ],
  INSTITUTION_ADMIN: [
    "users:manage",
    "institution:configure",
    "audit:view",
    "students:view_all",
    "students:view_department",
    "students:view_assigned",
    "students:export_reports",
    "students:create",
    "students:edit",
    "students:archive",
    "students:import_csv",
    "academic_records:create",
    "academic_records:view",
    "interventions:manage_all",
    "interventions:manage_department",
    "interventions:manage_assigned",
    "risk:view_all",
    "risk:view_department",
    "risk:view_assigned",
  ],
  DEPARTMENT_HEAD: [
    "students:view_department",
    "students:view_assigned",
    "students:export_reports",
    "students:create",
    "students:edit",
    "students:archive",
    "students:import_csv",
    "academic_records:create",
    "academic_records:view",
    "interventions:manage_department",
    "interventions:manage_assigned",
    "risk:view_department",
    "risk:view_assigned",
  ],
  FACULTY_MEMBER: [
    "students:view_department",
    "students:view_assigned",
    "students:export_reports",
    "students:edit",
    "academic_records:create",
    "academic_records:view",
    "interventions:manage_department",
    "interventions:manage_assigned",
    "risk:view_department",
    "risk:view_assigned",
  ],
  FACULTY_MENTOR: [
    "students:view_department",
    "students:view_assigned",
    "students:export_reports",
    "students:edit",
    "academic_records:create",
    "academic_records:view",
    "interventions:manage_department",
    "interventions:manage_assigned",
    "risk:view_department",
    "risk:view_assigned",
  ],
  MENTOR: [
    "students:view_assigned",
    "students:export_reports",
    "academic_records:view",
    "interventions:manage_assigned",
    "risk:view_assigned",
  ],
  STUDENT: [],
};

/**
 * Checks if a user or role has a specific permission.
 */
export function hasPermission(
  userOrRole: SessionUserPayload | UserRole | string | null,
  permission: Permission
): boolean {
  if (!userOrRole) return false;
  const role = typeof userOrRole === "string" ? (userOrRole as UserRole) : userOrRole.role;
  if (!role) return false;
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes(permission);
}

export interface StudentQueryScope {
  institutionId: string;
  department?: string;
  academicYear?: string;
  division?: string;
  classId?: string;
  assignedMentorEmail?: string;
  assignedMentorId?: string;
}

/**
 * Constructs an immutable server-side filter query based on user's authorized role and institution.
 * Never allows client parameters to expand the authorized scope.
 * Class teachers see only their assigned class/division. HODs see all students within their authorized department.
 * Mentors see only assigned students within their authorized department.
 */
export function buildStudentQueryScope(
  user: SessionUserPayload,
  requestedDepartment?: string
): StudentQueryScope {
  // Base scope: Must always strictly match user's institution
  const scope: StudentQueryScope = {
    institutionId: user.institutionId,
  };

  switch (user.role) {
    case "SUPER_ADMIN":
    case "INSTITUTION_ADMIN":
      // Admin can filter by any department within their institution
      if (
        requestedDepartment &&
        requestedDepartment !== "ALL" &&
        requestedDepartment !== "All Departments" &&
        requestedDepartment.toLowerCase() !== "all"
      ) {
        scope.department = requestedDepartment;
      }
      break;

    case "DEPARTMENT_HEAD":
      // Scoped strictly to the user's authorized department
      if (!user.department) {
        scope.institutionId = "__DENY_ACCESS__";
        break;
      }
      scope.department = user.department;
      break;

    case "FACULTY_MEMBER":
      // Dedicated class teacher: strictly scoped to assigned class / division
      if (user.assignedClassId) {
        scope.classId = user.assignedClassId;
      } else if (user.assignedDivision && user.assignedAcademicYear) {
        if (user.department) scope.department = user.department;
        scope.academicYear = user.assignedAcademicYear;
        scope.division = user.assignedDivision;
      } else {
        scope.institutionId = "__DENY_ACCESS__";
      }
      break;

    case "FACULTY_MENTOR":
    case "MENTOR":
      // Scoped strictly to students assigned to this mentor within their department
      if (user.department) {
        scope.department = user.department;
      }
      scope.assignedMentorEmail = user.email.toLowerCase();
      if (user.userId) {
        scope.assignedMentorId = user.userId;
      }
      break;

    default:
      // Deny by default with impossible condition
      scope.institutionId = "__DENY_ACCESS__";
      break;
  }

  return scope;
}

/**
 * Helper to match department names including canonical aliases across departments.
 */
export function isDepartmentMatch(deptA?: string | null, deptB?: string | null): boolean {
  if (!deptA || !deptB) return false;
  return isCanonicalDepartmentMatch(deptA, deptB);
}

/**
 * Verifies if a user has access to an individual student record.
 * Faculty see only their assigned class/division; HODs see authorized department students;
 * Mentors see only assigned students within their department.
 */
export function canAccessStudent(
  user: SessionUserPayload,
  student: {
    id?: string;
    studentId?: string;
    student_id?: string;
    email?: string;
    institutionId: string;
    department: string;
    academicYear?: string;
    division?: string;
    classId?: string;
    assignedMentorEmail?: string;
    assignedMentorId?: any;
  }
): boolean {
  if (!user || !student) return false;

  // Global platform administrators have cross-institution oversight
  if (user.role === "SUPER_ADMIN") {
    return true;
  }

  // Strict institution boundary for all other roles
  if (student.institutionId !== user.institutionId) {
    return false;
  }

  if (user.role === "INSTITUTION_ADMIN") {
    return true;
  }

  if (user.role === "DEPARTMENT_HEAD") {
    return isDepartmentMatch(student.department, user.department);
  }

  if (user.role === "FACULTY_MEMBER") {
    // If faculty is assigned as a class teacher with specific classId or division/year
    if (
      user.assignedClassId &&
      student.classId &&
      normalizeClassIdForComparison(user.assignedClassId) ===
        normalizeClassIdForComparison(student.classId)
    ) {
      return true;
    }
    if (user.assignedDivision && user.assignedAcademicYear) {
      const matchDept = !user.department || isDepartmentMatch(student.department, user.department);
      return (
        matchDept &&
        student.academicYear === user.assignedAcademicYear &&
        student.division === user.assignedDivision
      );
    }
    // If faculty has department scope without specific class assignment
    if (!user.assignedClassId && !user.assignedDivision && user.department) {
      return isDepartmentMatch(student.department, user.department);
    }
    return false;
  }

  if (user.role === "FACULTY_MENTOR" || user.role === "MENTOR") {
    const matchDept = !user.department || isDepartmentMatch(student.department, user.department);
    const matchMentor =
      Boolean(student.assignedMentorEmail && student.assignedMentorEmail.toLowerCase() === user.email.toLowerCase()) ||
      Boolean(student.assignedMentorId && student.assignedMentorId.toString() === user.userId);
    if (matchMentor) return true;
    if (!student.assignedMentorEmail && !student.assignedMentorId && matchDept) {
      return true;
    }
    return matchDept && matchMentor;
  }

  if (user.role === "STUDENT") {
    const targetId = student.id;
    const targetPrn = student.studentId || student.student_id;
    const targetEmail = student.email ? student.email.toLowerCase().trim() : undefined;

    const userIdVal = (user.userId || "").trim();
    const userObjIdVal = (user.id || "").trim();

    // If both userId and id are present in the session object, they must not conflict
    if (userIdVal && userObjIdVal && userIdVal !== userObjIdVal) {
      return false; // Conflicting internal session UUID claims
    }

    const sessionUserId = userIdVal || userObjIdVal;
    const sessionPrn = (user.studentId || "").trim();
    const sessionEmail = (user.email || "").toLowerCase().trim();

    // Fail closed: must have at least one canonical identifier present in the session
    if (!sessionUserId && !sessionPrn) {
      return false;
    }

    // Strict non-contradiction against target record:
    if (userIdVal && targetId && userIdVal !== targetId) {
      return false; // Conflicting session userId
    }

    if (userObjIdVal && targetId && userObjIdVal !== targetId) {
      return false; // Conflicting session id
    }

    if (sessionPrn && targetPrn && sessionPrn !== targetPrn) {
      return false; // Conflicting student PRN
    }

    if (sessionEmail && targetEmail && sessionEmail !== targetEmail) {
      return false; // Conflicting student email
    }

    // At least one canonical identifier must positively match
    const idMatches = Boolean(sessionUserId && targetId && sessionUserId === targetId);
    const prnMatches = Boolean(sessionPrn && targetPrn && sessionPrn === targetPrn);

    return idMatches || prnMatches;
  }

  return false;
}

/**
 * Returns the intended default landing page route for each role when direct navigation occurs.
 */
export function getRoleDefaultLandingPage(role?: string | null): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "/admin";
    case "INSTITUTION_ADMIN":
      return "/";
    case "DEPARTMENT_HEAD":
      return "/";
    case "FACULTY_MENTOR":
    case "MENTOR":
    case "FACULTY_MEMBER":
      return "/";
    default:
      return "/";
  }
}

