/**
 * Pure TypeScript domain definitions for Class entities.
 * Decoupled from Mongoose / MongoDB dependencies.
 */

export interface IClass {
  id?: string;
  _id?: string;
  institutionId: string;
  classCode: string;
  name: string;
  department: string;
  programCode: string;
  programName: string;
  academicYear: "FY" | "SY" | "TY" | "LY" | "Final Year" | string;
  division: "1" | "2" | "A" | "B" | "C" | "D" | "E" | string;
  departmentCode?: "CS" | "BBA" | "IT" | string;
  studyYear?: number;
  section?: "A" | "B" | string;
  capacity?: number;
  primaryTeacherId?: string;
  primaryTeacherName?: string;
  primaryTeacherEmail?: string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

