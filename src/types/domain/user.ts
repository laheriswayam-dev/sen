/**
 * Pure TypeScript domain definitions for User entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

export type UserRole =
  | "SUPER_ADMIN"
  | "INSTITUTION_ADMIN"
  | "DEPARTMENT_HEAD"
  | "FACULTY_MEMBER"
  | "FACULTY_MENTOR"
  | "MENTOR"
  | "STUDENT";

export type UserStatus = "ACTIVE" | "INVITED" | "SUSPENDED" | "INACTIVE";

export interface IUser {
  id?: string;
  _id?: string;
  institutionId: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  assignedClassId?: string;
  assignedDivision?: "1" | "2" | "A" | "B" | "C" | "D" | "E" | string;
  assignedAcademicYear?: "FY" | "SY" | "TY" | "LY" | "Final Year" | string;
  assignedProgram?: string;
  passwordHash: string;
  status: UserStatus;
  lastLoginAt?: Date | string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}
