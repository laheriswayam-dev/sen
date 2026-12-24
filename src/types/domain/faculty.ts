// src/types/domain/faculty.ts

export type FacultyStatus = 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';

export interface IFacultyProfile {
  id: string;
  institutionId: string;
  staffId: string;
  userId?: string | null;
  title: string;
  fullName: string;
  department: string;
  departmentCode: string;
  qualification: string;
  specialization: string;
  experienceYears: number;
  designation: string;
  facultyType: string;
  email: string;
  phone?: string;
  assignedClassId?: string | null;
  assignedClassRef?: string | null;
  assignedCourses?: string[];
  status: FacultyStatus;
  dataOrigin: string;
  isGenerated: boolean;
  createdAt?: string;
  updatedAt?: string;
}

