// src/types/domain/attendance.ts

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE';
export type AttendanceSessionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'FINALIZED' | 'CANCELLED';

export interface IAttendanceSession {
  id: string;
  institutionId: string;
  classId: string;
  classCode: string;
  courseCode: string;
  courseName: string;
  sessionDate: string;
  lectureNumber: number;
  topic?: string;
  sessionStatus: AttendanceSessionStatus;
  conductedByEmail?: string;
  conductedByName?: string;
  dataOrigin?: string;
  isGenerated?: boolean;
  createdAt?: string;
  updatedAt?: string;
  recordsCount?: number;
  presentCount?: number;
  absentCount?: number;
  attendancePercentage?: number;
}

export interface IAttendanceRecord {
  id: string;
  institutionId: string;
  sessionId: string;
  studentId: string;
  studentRef?: string;
  status: AttendanceStatus;
  markedBy?: string;
  notes?: string;
  dataOrigin?: string;
  isGenerated?: boolean;
  createdAt?: string;
  updatedAt?: string;
  studentName?: string;
  email?: string;
  classCode?: string;
}

export interface ISubjectAttendance {
  courseCode: string;
  courseName: string;
  conducted: number;
  attended: number;
  percentage: number;
}

export interface IStudentAttendanceSummary {
  studentId: string;
  studentRef?: string;
  studentName?: string;
  classCode?: string;
  departmentCode?: string;
  hasRecordedAttendance: boolean;
  totalConducted: number;
  totalAttended: number;
  attendancePercentage: number | null;
  attendancePercentageDisplay: string;
  status: 'GOOD' | 'CRITICAL_SHORTAGE' | 'WARNING' | 'NOT_RECORDED';
  subjectBreakdown: ISubjectAttendance[];
  recentRecords?: Array<{
    sessionId: string;
    sessionDate: string;
    lectureNumber: number;
    courseCode: string;
    courseName: string;
    status: AttendanceStatus;
    notes?: string;
  }>;
}

export interface IClassAttendanceSummary {
  classId: string;
  classCode: string;
  totalSessions: number;
  averageAttendancePercentage: number | null;
  averageAttendancePercentageDisplay: string;
  totalStudents: number;
  lowAttendanceStudentsCount: number;
  sessions: IAttendanceSession[];
}

