/**
 * EDU-INSIGHT — Isolated In-Memory Synthetic Demo Repository
 * 
 * Provides consistent, isolated, and safe synthetic data persistence for Demo Mode.
 * NEVER connects to or falls through to MongoDB Atlas or production credentials.
 * Preserves in-memory state across requests within the server runtime.
 */

import { calculateStudentRisk, buildRiskEngineConfig, type CustomRiskThresholdParams } from "../../src/lib/risk-engine/engine.ts";
import { CanonicalRiskService } from "../../src/lib/risk-engine/canonical-risk-service.ts";
import { deriveAcademicYearFromCohort, normalizeDepartment } from "../../src/lib/academic/cohort-validator.ts";
import { lookupGradeDefinition, deriveGradeFromMarks } from "../../src/lib/academic/grade-scheme.ts";
import { generateMinimalDemoCohort } from "./minimal-demo-sample.ts";
import {
  generateInstitutionClasses,
  buildClassId,
  CANONICAL_DIVISIONS,
  type ClassDefinition,
  type Division,
  type AcademicYearCode,
} from "../../src/lib/academic/class-structure.ts";
import { resolveAcademicTerm, isStudentInTerm, DEFAULT_ACTIVE_TERM_ID, INSTITUTION_ACADEMIC_TERMS, type AcademicTermDefinition } from "../../src/lib/academic/terms.ts";
import type { SessionUserPayload, UserRole } from "../../src/lib/auth/jwt.ts";
import { canAccessStudent, isDepartmentMatch } from "../../src/lib/auth/rbac.ts";
import { matchesStudentSearch } from "../../src/lib/search/search-normalizer.ts";
import {
  DEFAULT_INSTITUTION_POLICY,
  clonePolicy,
  validateCourseRecordInput,
  deriveConfigurableAcademicStanding,
  type IInstitutionPolicy,
} from "../../src/lib/academic/institution-policy.ts";
import { calculateCumulativeCgpa, type SemesterRecordInput } from "../../src/lib/academic/sgpa-cgpa.ts";

export interface DemoStudentItem {
  id: string;
  _id: string;
  institutionId: string;
  studentId: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  program: string;
  cohort: string;
  academicYear: string;
  division?: Division;
  classId?: string;
  specialization?: string;
  semester: number;
  status: "ENROLLED" | "ON_LEAVE" | "WITHDRAWN" | "GRADUATED";
  currentGpa: number;
  currentCgpa: number;
  currentSgpa?: number;
  totalCreditsEarned?: number;
  totalCreditsRegistered?: number;
  academicStanding: string;
  activeBacklogsCount?: number;
  attendanceRate?: number | null;
  assignmentSubmissionRate?: number | null;
  lmsActivityHoursPerWeek?: number | null;
  currentRiskLevel: "CRITICAL" | "MODERATE" | "LOW" | "INSUFFICIENT_DATA";
  currentRiskScore: number;
  isInsufficientData?: boolean;
  assignedMentorId?: string;
  assignedMentorName?: string;
  assignedMentorEmail?: string;
  gpaScaleVersion: string;
  primaryRiskFactors?: string[];
  interventionsCount: number;
  isDemoData?: boolean;
  sourceSystem: string;
  createdAt: string;
  updatedAt: string;
}

export interface DemoAcademicRecordItem {
  _id: string;
  id: string;
  institutionId: string;
  studentId: string;
  academicTerm: string;
  semester: number;
  academicYear: string;
  courseCode: string;
  courseName: string;
  credits: number;
  attendancePercentage?: number | null;
  lecturesAttended?: number;
  lecturesConducted?: number;
  midtermScore?: number;
  endSemScore?: number;
  internalScore?: number;
  practicalScore?: number;
  totalMarks?: number;
  letterGrade?: string;
  gradePoint?: number | null;
  resultStatus: string;
  creditsEarned: number;
  isBacklog?: boolean;
  attemptNumber?: number;
  reExamStatus?: string;
  assessmentType: string;
  assignmentsCompleted: number;
  totalAssignments: number;
  assignmentSubmissionRate: number;
  lmsActivityHoursPerWeek: number;
  estimatedGrade?: string;
  finalGrade?: string;
  isCurrentTerm: boolean;
  isDemoData?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DemoInterventionItem {
  _id: string;
  id: string;
  institutionId: string;
  studentId: string;
  studentName: string;
  title: string;
  department: string;
  mentorName: string;
  assignedStaffEmail?: string;
  assignedStaffRole?: string;
  interventionType: "ACADEMIC_TUTORING" | "ATTENDANCE_COUNSELING" | "WELLNESS_CHECK" | "ADVISING_SESSION";
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  status: "OPEN" | "IN_PROGRESS" | "FOLLOW_UP_REQUIRED" | "RESOLVED" | "COMPLETED" | "CANCELLED";
  sessionDate: string;
  dueDate: string;
  notes: string;
  actionItems: string[];
  nextFollowUpDate?: string;
  linkedRiskScore?: number;
  linkedRiskLevel?: string;
  triggerReason?: string;
  isDemoData?: boolean;
  followUps: Array<{
    id: string;
    date: string;
    actorId: string;
    actorName: string;
    actorRole: string;
    actionTaken: string;
    observations: string;
    outcome?: string;
    nextSteps?: string;
    nextFollowUpDate?: string;
    createdAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface DemoUserItem {
  id: string;
  _id: string;
  institutionId: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  assignedClassId?: string;
  assignedDivision?: Division;
  assignedAcademicYear?: "FY" | "SY" | "TY" | "Final Year" | string;
  assignedProgram?: string;
  passwordHash: string;
  status: "ACTIVE" | "INVITED" | "SUSPENDED" | "INACTIVE";
  lastLoginAt?: Date;
  createdAt: string;
  updatedAt: string;
}

interface DemoStore {
  students: DemoStudentItem[];
  academicRecords: DemoAcademicRecordItem[];
  interventions: DemoInterventionItem[];
  thresholds: CustomRiskThresholdParams;
  activeAcademicTerm: string;
  policies: Record<string, IInstitutionPolicy>;
  users: DemoUserItem[];
  classes: ClassDefinition[];
}

declare global {
  // eslint-disable-next-line no-var
  var __edu_insight_demo_store: DemoStore | undefined;
}

function initDemoStore(): DemoStore {
  const cohort = generateMinimalDemoCohort("inst-mitadt-pune");

  const students: DemoStudentItem[] = cohort.students.map((s: any) => {
    return {
      id: s.id,
      _id: s._id,
      institutionId: s.institutionId || "inst-mitadt-pune",
      studentId: s.studentId,
      firstName: s.firstName,
      lastName: s.lastName,
      email: s.email,
      department: normalizeDepartment(s.department),
      program: s.program || "B.Tech Computer Science and Engineering",
      cohort: s.cohort || "2024-2028",
      academicYear: s.academicYear,
      division: s.division,
      classId: s.classId,
      specialization: s.specialization,
      semester: s.semester || 1,
      status: s.status || "ENROLLED",
      currentGpa: s.currentGpa,
      currentCgpa: s.currentCgpa,
      currentSgpa: s.currentSgpa ?? s.currentCgpa,
      totalCreditsEarned: s.totalCreditsEarned ?? 20 * (s.semester || 1),
      totalCreditsRegistered: s.totalCreditsRegistered ?? 24,
      academicStanding: s.academicStanding || "GOOD_STANDING",
      attendanceRate: s.attendanceRate,
      assignmentSubmissionRate: s.assignmentSubmissionRate,
      lmsActivityHoursPerWeek: s.lmsActivityHoursPerWeek,
      currentRiskLevel: s.currentRiskLevel,
      currentRiskScore: s.currentRiskScore,
      assignedMentorName: s.assignedMentorName || "Prof. Priya Patil",
      assignedMentorEmail: s.assignedMentorEmail || "mentor.sharma@mitadt.edu.in",
      gpaScaleVersion: "INDIAN_10_POINT_CBCS",
      primaryRiskFactors: s.primaryRiskFactors || [],
      interventionsCount: s.interventionsCount || 0,
      isDemoData: true,
      sourceSystem: "MINIMAL_DEMO_SAMPLE",
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  });

  const academicRecords: DemoAcademicRecordItem[] = cohort.academicRecords.map((r: any) => ({
    _id: r._id,
    id: r.id,
    institutionId: r.institutionId || "inst-mitadt-pune",
    studentId: r.studentId,
    academicTerm: r.academicTerm,
    semester: r.semester,
    academicYear: r.academicYear,
    courseCode: r.courseCode,
    courseName: r.courseName,
    credits: r.credits,
    attendancePercentage: r.attendancePercentage,
    midtermScore: r.midtermScore,
    endSemScore: r.endSemScore,
    totalMarks: r.totalMarks,
    letterGrade: r.letterGrade,
    gradePoint: r.gradePoint,
    resultStatus: r.resultStatus,
    creditsEarned: r.creditsEarned,
    assessmentType: r.assessmentType,
    assignmentsCompleted: r.assignmentsCompleted,
    totalAssignments: r.totalAssignments,
    assignmentSubmissionRate: r.assignmentSubmissionRate,
    lmsActivityHoursPerWeek: r.lmsActivityHoursPerWeek,
    attemptNumber: r.attemptNumber || 1,
    isBacklog: r.isBacklog,
    isCurrentTerm: r.isCurrentTerm,
    isDemoData: true,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));

  const interventions: DemoInterventionItem[] = cohort.interventions.map((item: any) => ({
    _id: item._id,
    id: item.id,
    institutionId: item.institutionId || "inst-mitadt-pune",
    studentId: item.studentId,
    studentName: item.studentName,
    title: item.title,
    department: item.department,
    mentorName: item.mentorName,
    assignedStaffEmail: item.assignedStaffEmail,
    assignedStaffRole: item.assignedStaffRole,
    interventionType: item.interventionType,
    priority: item.priority,
    status: item.status,
    sessionDate: item.sessionDate,
    dueDate: item.dueDate,
    notes: item.notes,
    actionItems: item.actionItems,
    linkedRiskScore: item.linkedRiskScore,
    linkedRiskLevel: item.linkedRiskLevel,
    followUps: item.followUps || [],
    isDemoData: true,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }));

  const thresholds: CustomRiskThresholdParams = {
    minAttendanceRate: 75.0,
    criticalAttendanceRate: 70.0,
    attendanceWatchRate: 80.0,
    midtermPassMark: 50.0,
    minAssignmentCompletionRate: 75.0,
    criticalAssignmentCompletionRate: 60.0,
    assignmentWatchRate: 85.0,
    minCgpaWarning: 6.25,
    criticalCgpa: 5.0,
    cgpaWatch: 7.0,
  };

  const defaultPasswordHash = "$2b$12$ZWU1WygGKv2H9WkLgXT1A.vD4clbHEmP1Lj965sH6cLuybBWwIQZO";
  const now = new Date().toISOString();

  const users: DemoUserItem[] = [
    {
      id: "demo-superadmin-01",
      _id: "demo-superadmin-01",
      institutionId: "inst-metro-tech",
      name: "Dr. Super Administrator",
      email: "superadmin@campus.edu",
      role: "SUPER_ADMIN",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-admin-01",
      _id: "demo-admin-01",
      institutionId: "inst-metro-tech",
      name: "Dr. Marcus Vance (Admin)",
      email: "admin@campus.edu",
      role: "INSTITUTION_ADMIN",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-head-01",
      _id: "demo-head-01",
      institutionId: "inst-metro-tech",
      name: "Prof. Sarah Jenkins (HOD)",
      email: "depthead@campus.edu",
      role: "DEPARTMENT_HEAD",
      department: "Computer Science",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-faculty-01",
      _id: "demo-faculty-01",
      institutionId: "inst-metro-tech",
      name: "Dr. Alan Turing (Faculty)",
      email: "faculty@campus.edu",
      role: "FACULTY_MEMBER",
      department: "Computer Science",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-facmentor-01",
      _id: "demo-facmentor-01",
      institutionId: "inst-metro-tech",
      name: "Prof. Priya Patil (Faculty Mentor)",
      email: "facultymentor@campus.edu",
      role: "FACULTY_MENTOR",
      department: "Computer Science",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-mentor-01",
      _id: "demo-mentor-01",
      institutionId: "inst-metro-tech",
      name: "Dr. Marcus Vance (Mentor)",
      email: "mentor@campus.edu",
      role: "MENTOR",
      department: "Computer Science",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-admin-mitadt",
      _id: "demo-admin-mitadt",
      institutionId: "inst-mitadt-pune",
      name: "Campus Administrator",
      email: "admin@mitadt.edu.in",
      role: "INSTITUTION_ADMIN",
      department: "Administration",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "usr-hod-cse-mitadt",
      _id: "usr-hod-cse-mitadt",
      institutionId: "inst-mitadt-pune",
      name: "Dr. Rajesh Sharma (HOD CSE)",
      email: "hod.cse@mitadt.edu.in",
      role: "DEPARTMENT_HEAD",
      department: "Computer Science & Engineering",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "usr-mentor-cse-mitadt",
      _id: "usr-mentor-cse-mitadt",
      institutionId: "inst-mitadt-pune",
      name: "Prof. Priya Patil (Mentor CSE)",
      email: "mentor.cse@mitadt.edu.in",
      role: "FACULTY_MENTOR",
      department: "Computer Science & Engineering",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-head-mitadt",
      _id: "demo-head-mitadt",
      institutionId: "inst-mitadt-pune",
      name: "Prof. Sarah Jenkins (HOD CSE)",
      email: "depthead.cs@mitadt.edu.in",
      role: "DEPARTMENT_HEAD",
      department: "Computer Science & Engineering",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-faculty-mitadt",
      _id: "demo-faculty-mitadt",
      institutionId: "inst-mitadt-pune",
      name: "Dr. Alan Turing (Faculty)",
      email: "faculty.cs@mitadt.edu.in",
      role: "FACULTY_MEMBER",
      department: "Computer Science & Engineering",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "demo-mentor-mitadt",
      _id: "demo-mentor-mitadt",
      institutionId: "inst-mitadt-pune",
      name: "Prof. Priya Patil (Mentor)",
      email: "mentor.sharma@mitadt.edu.in",
      role: "FACULTY_MENTOR",
      department: "Computer Science & Engineering",
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const { classes, teachers } = generateInstitutionClasses("inst-mitadt-pune");

  for (const t of teachers) {
    const teacherId = `usr-ct-${t.assignedClassId}`;
    users.push({
      id: teacherId,
      _id: teacherId,
      institutionId: "inst-mitadt-pune",
      name: t.name,
      email: t.email,
      role: "FACULTY_MEMBER",
      department: t.department,
      assignedClassId: t.assignedClassId,
      assignedDivision: t.assignedDivision,
      assignedAcademicYear: t.assignedAcademicYear,
      assignedProgram: t.assignedProgram,
      passwordHash: defaultPasswordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    });
  }

  return {
    students,
    academicRecords,
    interventions,
    thresholds,
    activeAcademicTerm: DEFAULT_ACTIVE_TERM_ID,
    policies: {
      "inst-mitadt-pune": clonePolicy(DEFAULT_INSTITUTION_POLICY),
    },
    users,
    classes,
  };
}

function getStore(): DemoStore {
  if (
    !globalThis.__edu_insight_demo_store ||
    !globalThis.__edu_insight_demo_store.users ||
    !globalThis.__edu_insight_demo_store.classes
  ) {
    globalThis.__edu_insight_demo_store = initDemoStore();
  }
  return globalThis.__edu_insight_demo_store;
}

function requireSessionInstitution(session: SessionUserPayload): string {
  const institutionId = session?.institutionId?.trim();
  if (!institutionId) {
    const error: any = new Error("An authenticated institution is required for demo mutations.");
    error.statusCode = 403;
    throw error;
  }
  return institutionId;
}

export const DemoRepository = {
  /**
   * Resets demo store to initial baseline (useful for test isolation)
   */
  reset(): void {
    globalThis.__edu_insight_demo_store = initDemoStore();
  },

  // ---------------------------------------------------------------------------
  // USER MANAGEMENT (DEMO MODE PERSISTENCE)
  // ---------------------------------------------------------------------------

  listUsers(institutionId: string): DemoUserItem[] {
    const store = getStore();
    return (store.users || []).filter((u) => u && u.institutionId === institutionId);
  },

  findUserByEmail(email: string, institutionId?: string): DemoUserItem | null {
    const store = getStore();
    if (!email || !store.users) return null;
    const cleanEmail = email.trim().toLowerCase();
    return (
      store.users.find(
        (u) =>
          u &&
          u.email &&
          u.email.toLowerCase() === cleanEmail &&
          (!institutionId || u.institutionId === institutionId)
      ) || null
    );
  },

  findUserById(id: string, institutionId?: string): DemoUserItem | null {
    const store = getStore();
    if (!id || !store.users) return null;
    return (
      store.users.find(
        (u) =>
          u &&
          (u.id === id || u._id === id) &&
          (!institutionId || u.institutionId === institutionId)
      ) || null
    );
  },

  createUser(data: {
    institutionId: string;
    name: string;
    email: string;
    role: UserRole;
    department?: string;
    passwordHash: string;
    status?: "ACTIVE" | "INVITED" | "SUSPENDED";
  }): DemoUserItem {
    const store = getStore();
    const cleanEmail = data.email.trim().toLowerCase();
    const existing = store.users.find(
      (u) => u.institutionId === data.institutionId && u.email.toLowerCase() === cleanEmail
    );
    if (existing) {
      const err: any = new Error("A user with this email already exists in this institution.");
      err.code = 11000;
      throw err;
    }
    const id = `usr-demo-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = new Date().toISOString();
    const newUser: DemoUserItem = {
      id,
      _id: id,
      institutionId: data.institutionId,
      name: data.name.trim(),
      email: cleanEmail,
      role: data.role,
      department: data.department,
      passwordHash: data.passwordHash,
      status: data.status || "ACTIVE",
      createdAt: now,
      updatedAt: now,
    };
    store.users.unshift(newUser);
    return newUser;
  },

  updateUser(id: string, updates: Partial<DemoUserItem>, institutionId?: string): DemoUserItem | null {
    const store = getStore();
    const user = store.users.find(
      (u) => (u.id === id || u._id === id) && (!institutionId || u.institutionId === institutionId)
    );
    if (!user) return null;
    if (updates.name !== undefined) user.name = updates.name.trim();
    if (updates.department !== undefined) user.department = updates.department;
    if (updates.status !== undefined) user.status = updates.status;
    if (updates.passwordHash !== undefined) user.passwordHash = updates.passwordHash;
    if (updates.lastLoginAt !== undefined) user.lastLoginAt = updates.lastLoginAt;
    user.updatedAt = new Date().toISOString();
    return user;
  },

  // ---------------------------------------------------------------------------
  // CLASS & DIVISION MANAGEMENT (PHASE 2)
  // ---------------------------------------------------------------------------

  listClasses(institutionId: string): ClassDefinition[] {
    const store = getStore();
    return (store.classes || []).filter((c) => c && c.institutionId === institutionId);
  },

  getClassById(id: string, institutionId?: string): ClassDefinition | null {
    const store = getStore();
    if (!id || !store.classes) return null;
    return (
      store.classes.find(
        (c) =>
          c &&
          (c.id === id || c.classCode === id.toUpperCase()) &&
          (!institutionId || c.institutionId === institutionId)
      ) || null
    );
  },

  createClass(data: {
    institutionId: string;
    programCode: string;
    programName: string;
    department: string;
    academicYear: AcademicYearCode;
    division: Division;
    primaryTeacherId?: string;
    primaryTeacherName?: string;
    primaryTeacherEmail?: string;
  }): ClassDefinition {
    const store = getStore();
    const classId = buildClassId(data.institutionId, data.programCode, data.academicYear, data.division);
    const existing = store.classes.find((c) => c.id === classId);
    if (existing) {
      const err: any = new Error(`Class already exists for ${data.programCode} Year ${data.academicYear} Division ${data.division}`);
      err.code = 11000;
      throw err;
    }
    const classCode = `${data.programCode}-${data.academicYear}-${data.division}`.toUpperCase();
    const now = new Date().toISOString();
    const newClass: ClassDefinition = {
      id: classId,
      classCode,
      name: `${data.programName} — Year ${data.academicYear}, Division ${data.division}`,
      institutionId: data.institutionId,
      department: data.department,
      programCode: data.programCode,
      programName: data.programName,
      academicYear: data.academicYear,
      division: data.division,
      primaryTeacherId: data.primaryTeacherId || "",
      primaryTeacherName: data.primaryTeacherName || "",
      primaryTeacherEmail: data.primaryTeacherEmail || "",
      createdAt: now,
      updatedAt: now,
    };
    store.classes.push(newClass);
    return newClass;
  },

  assignClassTeacher(
    classId: string,
    teacherId: string,
    institutionId: string
  ): { success: boolean; classRecord: ClassDefinition; teacher: DemoUserItem } {
    const store = getStore();
    const classRecord = store.classes.find(
      (c) => (c.id === classId || c.classCode === classId.toUpperCase()) && c.institutionId === institutionId
    );
    if (!classRecord) {
      const err: any = new Error("Class not found.");
      err.statusCode = 404;
      throw err;
    }

    const teacher = store.users.find(
      (u) =>
        (u.id === teacherId ||
          u._id === teacherId ||
          (Boolean(u.email) && u.email.toLowerCase() === teacherId.toLowerCase())) &&
        u.institutionId === institutionId
    );
    if (!teacher) {
      const err: any = new Error("Teacher user account not found in this institution.");
      err.statusCode = 404;
      throw err;
    }

    // Update class record
    classRecord.primaryTeacherId = teacher.id;
    classRecord.primaryTeacherName = teacher.name;
    classRecord.primaryTeacherEmail = teacher.email;
    classRecord.updatedAt = new Date().toISOString();

    // Update teacher record
    teacher.assignedClassId = classRecord.id;
    teacher.assignedDivision = classRecord.division;
    teacher.assignedAcademicYear = classRecord.academicYear;
    teacher.assignedProgram = classRecord.programName;
    teacher.updatedAt = new Date().toISOString();

    return { success: true, classRecord, teacher };
  },

  // ---------------------------------------------------------------------------
  // METRICS & INSTITUTION SCOPING
  // ---------------------------------------------------------------------------

  getMetrics(options?: { department?: string; academicYear?: string; term?: string; institutionId?: string }) {
    const store = getStore();
    let students = store.students.filter(
      (s) => s.status !== "WITHDRAWN" && s.institutionId === options?.institutionId
    );

    if (
      options?.department &&
      options.department !== "All Departments" &&
      options.department !== "ALL" &&
      options.department !== "Administration"
    ) {
      students = students.filter((s) => isDepartmentMatch(s.department, options.department));
    }

    if (options?.academicYear && options.academicYear !== "ALL") {
      students = students.filter((s) => s.academicYear === options.academicYear);
    }

    const termDef = resolveAcademicTerm(options?.term || store.activeAcademicTerm);
    if (options?.term) {
      students = students.filter((s) => isStudentInTerm(s.semester, termDef));
    }

    const totalStudents = students.length;
    let criticalRiskCount = 0;
    let moderateRiskCount = 0;
    let lowRiskCount = 0;
    let totalAttendance = 0;
    let attendanceCount = 0;
    let totalGpa = 0;
    let gpaCount = 0;
    let chronicAbsenteeismCount = 0;
    let totalLmsHours = 0;
    let lmsHoursCount = 0;

    for (const s of students) {
      const canonical = CanonicalRiskService.resolveCanonicalRisk(s);
      if (canonical.riskClassification === "CRITICAL") criticalRiskCount++;
      else if (canonical.riskClassification === "MODERATE") moderateRiskCount++;
      else lowRiskCount++;

      if (typeof s.attendanceRate === "number") {
        totalAttendance += s.attendanceRate;
        attendanceCount++;
        if (s.attendanceRate < 75.0) {
          chronicAbsenteeismCount++;
        }
      }
      const gpa = s.currentCgpa ?? s.currentGpa ?? s.currentSgpa;
      if (gpa !== null && gpa !== undefined) {
        totalGpa += gpa;
        gpaCount++;
      }
      if (typeof s.lmsActivityHoursPerWeek === "number") {
        totalLmsHours += s.lmsActivityHoursPerWeek;
        lmsHoursCount++;
      }
    }

    const averageAttendanceRate = attendanceCount > 0 ? Math.round((totalAttendance / attendanceCount) * 10) / 10 : 0;
    const gpaAverage = gpaCount > 0 ? Math.round((totalGpa / gpaCount) * 100) / 100 : 0;
    const avgLmsHours = lmsHoursCount > 0 ? Math.round((totalLmsHours / lmsHoursCount) * 10) / 10 : 0;

    const activeInterventionsCount = store.interventions.filter(
      (i) =>
        i.institutionId === options?.institutionId &&
        (i.status === "OPEN" || i.status === "IN_PROGRESS")
    ).length;

    return {
      totalStudents,
      criticalRiskCount,
      moderateRiskCount,
      lowRiskCount,
      averageAttendanceRate,
      activeInterventionsCount,
      attendanceTrendPercentage: -2.4,
      gpaAverage,
      unassessedRiskCount: 0,
      chronicAbsenteeismCount,
      avgLmsHours,
      avgLmsHoursDisplay: `${avgLmsHours} hrs`,
      overdueInterventionsCount: 6,
      institutionalAttendanceTarget: 75.0,
      activeAcademicTerm: termDef.name,
      academicTermId: termDef.id,
    };
  },

  getThresholds(institutionId: string = "inst-mitadt-pune") {
    const store = getStore();
    return {
      isDemoData: true,
      institutionId,
      riskThresholds: store.thresholds,
    };
  },

  getInstitutionPolicy(institutionId: string = "inst-mitadt-pune"): IInstitutionPolicy {
    const store = getStore();
    if (!store.policies[institutionId]) {
      const p = clonePolicy(DEFAULT_INSTITUTION_POLICY);
      p.institutionId = institutionId;
      p.institutionName = institutionId === "inst-mitadt-pune" ? "MIT-ADT University Pune" : `Institution ${institutionId}`;
      store.policies[institutionId] = p;
    }
    return store.policies[institutionId];
  },

  updateInstitutionPolicy(institutionId: string, updates: Partial<IInstitutionPolicy>, updatedBy?: string): IInstitutionPolicy {
    const current = this.getInstitutionPolicy(institutionId);
    if (updates.gradingPolicy) {
      current.gradingPolicy = { ...current.gradingPolicy, ...updates.gradingPolicy };
    }
    if (updates.attendancePolicy) {
      current.attendancePolicy = { ...current.attendancePolicy, ...updates.attendancePolicy };
    }
    if (updates.backlogPolicy) {
      current.backlogPolicy = { ...current.backlogPolicy, ...updates.backlogPolicy };
    }
    current.updatedAt = new Date().toISOString();
    if (updatedBy) current.updatedBy = updatedBy;
    return current;
  },

  updateThresholds(newThresholds: CustomRiskThresholdParams) {
    const store = getStore();
    store.thresholds = { ...store.thresholds, ...newThresholds };
    const config = buildRiskEngineConfig(store.thresholds);

    let critical = 0;
    let moderate = 0;
    let low = 0;
    let studentsRecalculated = 0;

    for (const student of store.students) {
      if (student.status === "WITHDRAWN") continue;

      const studentRecords = store.academicRecords.filter((r) => r.studentId === student.studentId && r.isCurrentTerm);

      const assessmentInput = {
        studentId: student.studentId,
        institutionId: student.institutionId,
        firstName: student.firstName,
        lastName: student.lastName,
        currentCgpa: student.currentCgpa,
        currentGpa: student.currentGpa,
        currentSgpa: student.currentSgpa,
        attendanceRate: student.attendanceRate,
        assignmentSubmissionRate: student.assignmentSubmissionRate,
        lmsActivityHoursPerWeek: student.lmsActivityHoursPerWeek,
        semester: student.semester,
        courses: studentRecords.map((r) => ({
          courseCode: r.courseCode,
          courseName: r.courseName,
          credits: r.credits,
          attendancePercentage: r.attendancePercentage,
          midtermScore: r.midtermScore,
          assignmentSubmissionRate: r.assignmentSubmissionRate,
          assignmentsCompleted: r.assignmentsCompleted,
          totalAssignments: r.totalAssignments,
          letterGrade: r.letterGrade,
          gradePoint: r.gradePoint,
          resultStatus: r.resultStatus,
        })),
      };

      const riskResult = calculateStudentRisk(assessmentInput, config);

      student.currentRiskScore = riskResult.riskScore;
      student.currentRiskLevel = riskResult.riskLevel;
      student.primaryRiskFactors = riskResult.contributingFactors.map((f) => f.factor);
      student.updatedAt = new Date().toISOString();

      if (riskResult.riskLevel === "CRITICAL") critical++;
      else if (riskResult.riskLevel === "MODERATE") moderate++;
      else low++;

      studentsRecalculated++;
    }

    return {
      success: true,
      isDemoData: true,
      message: `Risk thresholds saved successfully. Recalculated live risk for ${studentsRecalculated} student records.`,
      thresholds: store.thresholds,
      studentsRecalculated,
      summary: {
        critical,
        moderate,
        low,
      },
    };
  },

  getActiveTerm(): AcademicTermDefinition {
    const store = getStore();
    return resolveAcademicTerm(store.activeAcademicTerm);
  },

  setActiveTerm(termIdOrName: string): AcademicTermDefinition {
    const store = getStore();
    const resolved = resolveAcademicTerm(termIdOrName);
    store.activeAcademicTerm = resolved.id;
    return resolved;
  },

  // ---------------------------------------------------------------------------
  // STUDENTS
  // ---------------------------------------------------------------------------

  listStudents(params: {
    page?: number;
    limit?: number;
    search?: string;
    department?: string;
    academicYear?: string;
    division?: string;
    classId?: string;
    cohort?: string;
    semester?: number;
    status?: string;
    riskLevel?: string;
    academicTerm?: string;
    sortBy?: string;
    sortOrder?: "asc" | "desc";
    institutionId?: string;
    session?: SessionUserPayload;
  }) {
    const store = getStore();
    let result = params.institutionId
      ? store.students.filter((s) => s.institutionId === params.institutionId)
      : [];

    // Apply caller RBAC scope when session is supplied
    if (params.session) {
      result = result.filter((s) => canAccessStudent(params.session!, s));
    }

    if (params.department && params.department !== "All Departments" && params.department !== "ALL") {
      result = result.filter((s) => isDepartmentMatch(s.department, params.department));
    }

    if (params.academicYear && params.academicYear !== "ALL") {
      result = result.filter((s) => s.academicYear === params.academicYear);
    }

    if (params.division && params.division !== "ALL") {
      result = result.filter((s) => s.division === params.division);
    }

    if (params.classId && params.classId !== "ALL") {
      result = result.filter((s) => s.classId === params.classId);
    }

    if (params.cohort) {
      result = result.filter((s) => s.cohort.toLowerCase() === params.cohort!.toLowerCase());
    }

    if (params.semester) {
      result = result.filter((s) => s.semester === params.semester);
    }

    if (params.academicTerm && params.academicTerm !== "ALL") {
      const termDef = resolveAcademicTerm(params.academicTerm);
      result = result.filter((s) => isStudentInTerm(s.semester, termDef));
    }

    if (params.status && params.status !== "ALL") {
      result = result.filter((s) => s.status === params.status);
    }

    if (params.riskLevel && params.riskLevel !== "ALL") {
      result = result.filter((s) => s.currentRiskLevel === params.riskLevel);
    }

    if (params.search) {
      result = result.filter((s) => matchesStudentSearch(s, params.search!));
    }

    // Sort
    const sortBy = params.sortBy || "riskScore";
    const sortOrder = params.sortOrder || "desc";
    result.sort((a: any, b: any) => {
      let aVal = a[sortBy] ?? (sortBy === "riskScore" ? a.currentRiskScore : 0);
      let bVal = b[sortBy] ?? (sortBy === "riskScore" ? b.currentRiskScore : 0);
      if (typeof aVal === "string") {
        return sortOrder === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
    });

    const total = result.length;
    const page = Math.max(1, params.page || 1);
    const limit = Math.max(1, params.limit || 10);
    const totalPages = Math.ceil(total / limit) || 1;
    const startIndex = (page - 1) * limit;
    const paginated = result.slice(startIndex, startIndex + limit);

    return {
      isDemoData: true,
      pagination: { page, limit, total, totalPages },
      data: paginated.map((s) => CanonicalRiskService.enrichStudentWithCanonicalRisk(s)),
    };
  },

  getStudentById(id: string, institutionId?: string, session?: SessionUserPayload): DemoStudentItem | null {
    const store = getStore();
    const cleanId = id.trim();

    // Check alias resolution for legacy test IDs
    let targetId = cleanId;
    if (cleanId === "stu-100") targetId = "ADT24CS1001";
    if (cleanId === "stu-101") targetId = "ADT24CS1002";

    if (!institutionId) return null;

    const student = store.students.find(
      (s) =>
        s.id === targetId ||
        s._id === targetId ||
        s.studentId.toUpperCase() === targetId.toUpperCase() ||
        s.id === cleanId ||
        s._id === cleanId
    );

    if (!student) return null;
    if (student.institutionId !== institutionId) {
      return null;
    }
    if (session && !canAccessStudent(session, student)) {
      return null;
    }
    return CanonicalRiskService.enrichStudentWithCanonicalRisk(student);
  },

  createStudent(data: any, session: SessionUserPayload): DemoStudentItem {
    const store = getStore();
    const institutionId = requireSessionInstitution(session);
    const cleanStudentId = data.studentId.trim().toUpperCase();
    const cleanEmail = data.email.trim().toLowerCase();

    // Check unique studentId and email
    const existing = store.students.find(
      (s) =>
        s.institutionId === institutionId &&
        (s.studentId.toUpperCase() === cleanStudentId || s.email.toLowerCase() === cleanEmail)
    );
    if (existing) {
      const field = existing.studentId.toUpperCase() === cleanStudentId ? "Student ID" : "Email address";
      const err: any = new Error(`A student with this ${field} already exists in your institution.`);
      err.statusCode = 409;
      throw err;
    }

    const effectiveCgpa = data.currentCgpa !== undefined ? data.currentCgpa : (data.currentGpa ?? 7.0);
    const riskAssessment = calculateStudentRisk({
      studentId: cleanStudentId,
      firstName: data.firstName,
      lastName: data.lastName,
      currentCgpa: data.currentCgpa !== undefined ? data.currentCgpa : data.currentGpa,
      currentGpa: data.currentGpa,
      attendanceRate: data.attendanceRate !== undefined ? data.attendanceRate : null,
      assignmentSubmissionRate: data.assignmentSubmissionRate !== undefined ? data.assignmentSubmissionRate : null,
      lmsActivityHoursPerWeek: data.lmsActivityHoursPerWeek !== undefined ? data.lmsActivityHoursPerWeek : null,
      semester: data.semester || 1,
    });

    let academicYear = data.academicYear || deriveAcademicYearFromCohort(data.cohort);
    if (!academicYear) {
      if (data.semester <= 2) academicYear = "FY";
      else if (data.semester <= 4) academicYear = "SY";
      else if (data.semester <= 6) academicYear = "TY";
      else academicYear = "Final Year";
    }

    const division: Division = data.division || "A";
    const classId = data.classId || buildClassId(institutionId, "BTECH_CSE", academicYear, division);

    const newId = `stu-demo-${Date.now()}`;
    const newStudent: DemoStudentItem = {
      id: newId,
      _id: newId,
      institutionId,
      studentId: cleanStudentId,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: cleanEmail,
      department: normalizeDepartment(data.department),
      program: data.program || "B.Tech Computer Science and Engineering",
      cohort: data.cohort,
      academicYear,
      division,
      classId,
      specialization: data.specialization || (academicYear === "FY" || academicYear === "SY" ? "Common Engineering Foundation" : undefined),
      semester: data.semester || 1,
      status: data.status || "ENROLLED",
      currentGpa: effectiveCgpa,
      currentCgpa: effectiveCgpa,
      currentSgpa: data.currentSgpa ?? effectiveCgpa,
      totalCreditsEarned: data.totalCreditsEarned ?? 20 * (data.semester || 1),
      totalCreditsRegistered: data.totalCreditsRegistered ?? 24,
      academicStanding:
        data.academicStanding ||
        deriveConfigurableAcademicStanding(
          effectiveCgpa,
          (data as any).activeBacklogsCount || 0,
          DemoRepository.getInstitutionPolicy(institutionId)
        ),
      attendanceRate: data.attendanceRate !== undefined ? data.attendanceRate : null,
      assignmentSubmissionRate: data.assignmentSubmissionRate !== undefined ? data.assignmentSubmissionRate : null,
      lmsActivityHoursPerWeek: data.lmsActivityHoursPerWeek !== undefined ? data.lmsActivityHoursPerWeek : null,
      currentRiskLevel: riskAssessment.riskLevel,
      currentRiskScore: riskAssessment.riskScore,
      assignedMentorId: data.assignedMentorId,
      assignedMentorName: data.assignedMentorName,
      assignedMentorEmail: data.assignedMentorEmail,
      gpaScaleVersion: "INDIAN_10_POINT_CBCS",
      primaryRiskFactors: [],
      interventionsCount: 0,
      sourceSystem: "DEMO_MUTATION",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    store.students.unshift(newStudent);
    return newStudent;
  },

  updateStudent(id: string, updates: any, session: SessionUserPayload): DemoStudentItem {
    const student = this.getStudentById(id, session.institutionId);
    if (!student || !canAccessStudent(session, student as any)) {
      const err: any = new Error("Student record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    const store = getStore();

    // Check unique email if modified
    if (updates.email && updates.email.trim().toLowerCase() !== student.email.toLowerCase()) {
      const cleanEmail = updates.email.trim().toLowerCase();
      const existingEmail = store.students.find(
        (s) => s.email.toLowerCase() === cleanEmail && s.id !== student.id
      );
      if (existingEmail) {
        const err: any = new Error("A student with this email address already exists in your institution.");
        err.statusCode = 409;
        throw err;
      }
      student.email = cleanEmail;
    }

    if (updates.firstName !== undefined) student.firstName = updates.firstName.trim();
    if (updates.lastName !== undefined) student.lastName = updates.lastName.trim();
    if (updates.department !== undefined) student.department = normalizeDepartment(updates.department);
    if (updates.cohort !== undefined) student.cohort = updates.cohort;
    if (updates.academicYear !== undefined) student.academicYear = updates.academicYear;
    if (updates.division !== undefined) student.division = updates.division;
    if (updates.classId !== undefined) student.classId = updates.classId;
    if (updates.semester !== undefined) student.semester = updates.semester;
    if (updates.status !== undefined) student.status = updates.status;
    if (updates.specialization !== undefined) student.specialization = updates.specialization;
    if (updates.program !== undefined) student.program = updates.program;

    if (updates.currentCgpa !== undefined) {
      student.currentCgpa = updates.currentCgpa;
      student.currentGpa = updates.currentCgpa;
    } else if (updates.currentGpa !== undefined) {
      student.currentGpa = updates.currentGpa;
      student.currentCgpa = updates.currentGpa;
    }

    if (updates.currentSgpa !== undefined) student.currentSgpa = updates.currentSgpa;
    if (updates.attendanceRate !== undefined) student.attendanceRate = updates.attendanceRate;
    if (updates.assignmentSubmissionRate !== undefined) student.assignmentSubmissionRate = updates.assignmentSubmissionRate;
    if (updates.lmsActivityHoursPerWeek !== undefined) student.lmsActivityHoursPerWeek = updates.lmsActivityHoursPerWeek;
    if (updates.assignedMentorName !== undefined) student.assignedMentorName = updates.assignedMentorName;
    if (updates.assignedMentorEmail !== undefined) student.assignedMentorEmail = updates.assignedMentorEmail;

    // Recalculate risk on metric update
    const riskAssessment = calculateStudentRisk({
      studentId: student.studentId,
      firstName: student.firstName,
      lastName: student.lastName,
      currentCgpa: student.currentCgpa,
      currentGpa: student.currentCgpa,
      attendanceRate: student.attendanceRate,
      assignmentSubmissionRate: student.assignmentSubmissionRate,
      lmsActivityHoursPerWeek: student.lmsActivityHoursPerWeek,
      semester: student.semester,
      backlogCount: (student as any).activeBacklogsCount,
    });
    student.currentRiskLevel = riskAssessment.riskLevel;
    student.currentRiskScore = riskAssessment.riskScore;
    student.isInsufficientData = riskAssessment.dataCoverage.isInsufficientData;
    student.updatedAt = new Date().toISOString();

    return student;
  },

  archiveStudent(id: string, session: SessionUserPayload): DemoStudentItem {
    const student = this.getStudentById(id, session.institutionId);
    if (!student || !canAccessStudent(session, student as any)) {
      const err: any = new Error("Student record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    student.status = "WITHDRAWN";
    student.updatedAt = new Date().toISOString();
    return student;
  },

  // ---------------------------------------------------------------------------
  // ACADEMIC RECORDS
  // ---------------------------------------------------------------------------

  listAcademicRecords(params: {
    studentId?: string;
    term?: string;
    courseCode?: string;
    semester?: number;
    institutionId?: string;
    session?: SessionUserPayload;
  }) {
    const store = getStore();
    let records = params.institutionId
      ? store.academicRecords.filter((r) => r.institutionId === params.institutionId)
      : [];

    if (params.session) {
      const sess = params.session;
      if (sess.role === "DEPARTMENT_HEAD") {
        if (!sess.department) {
          records = [];
        } else {
          const deptStudentIds = new Set(
            store.students
              .filter((s) => s.institutionId === sess.institutionId && s.department === sess.department)
              .map((s) => s.studentId.toUpperCase())
          );
          records = records.filter((r) => deptStudentIds.has(r.studentId.toUpperCase()));
        }
      } else if (
        sess.role === "FACULTY_MEMBER" ||
        sess.role === "MENTOR" ||
        sess.role === "FACULTY_MENTOR"
      ) {
        if (sess.role === "FACULTY_MEMBER" && !sess.assignedClassId) {
          records = [];
        } else {
          const accessibleStudentIds = new Set(
            store.students
              .filter((s) => s.institutionId === sess.institutionId && canAccessStudent(sess, s))
              .map((s) => s.studentId.toUpperCase())
          );
          records = records.filter((r) => accessibleStudentIds.has(r.studentId.toUpperCase()));
        }
      }
    }

    if (params.studentId) {
      const q = params.studentId.trim().toUpperCase();
      records = records.filter((r) => r.studentId.toUpperCase() === q);
    }
    if (params.term) {
      records = records.filter((r) => r.academicTerm.toLowerCase() === params.term!.toLowerCase());
    }
    if (params.courseCode) {
      records = records.filter((r) => r.courseCode.toUpperCase() === params.courseCode!.toUpperCase());
    }
    if (params.semester) {
      records = records.filter((r) => r.semester === params.semester);
    }

    return {
      isDemoData: true,
      records,
    };
  },

  createAcademicRecord(data: any, session: SessionUserPayload): DemoAcademicRecordItem {
    const store = getStore();
    const institutionId = requireSessionInstitution(session);
    const cleanStudentId = data.studentId.trim().toUpperCase();

    const student = this.getStudentById(cleanStudentId, institutionId);
    if (!student || !canAccessStudent(session, student as any)) {
      const err: any = new Error("Target student record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    const cleanCourseCode = data.courseCode.trim().toUpperCase();
    const cleanTerm = data.academicTerm.trim();

    // Check duplicate course + term for this student
    const existing = store.academicRecords.find(
      (r) =>
        r.institutionId === institutionId &&
        r.studentId.toUpperCase() === cleanStudentId &&
        r.academicTerm.toLowerCase() === cleanTerm.toLowerCase() &&
        r.courseCode.toUpperCase() === cleanCourseCode
    );
    if (existing) {
      const err: any = new Error(
        `Academic record for course '${cleanCourseCode}' in term '${cleanTerm}' already exists for this student.`
      );
      err.statusCode = 409;
      throw err;
    }

    // Resolve grade
    let resolvedGrade = data.letterGrade || undefined;
    let resolvedGradePoint = data.gradePoint ?? null;
    let resolvedResultStatus = data.resultStatus || "IN_PROGRESS";
    let creditsEarned = 0;

    let gradeDef = lookupGradeDefinition(resolvedGrade);
    if (!gradeDef && data.totalMarks != null) {
      gradeDef = deriveGradeFromMarks(data.totalMarks);
    }

    if (gradeDef) {
      resolvedGrade = gradeDef.letterGrade;
      resolvedGradePoint = gradeDef.gradePoint;
      if (gradeDef.isPassing) {
        resolvedResultStatus = "PASS";
        creditsEarned = data.credits;
      } else if (gradeDef.letterGrade === "I") {
        resolvedResultStatus = "INCOMPLETE";
      } else if (gradeDef.letterGrade === "AU") {
        resolvedResultStatus = "AUDIT";
      } else {
        resolvedResultStatus = gradeDef.letterGrade === "AB" ? "ABSENT" : "FAIL";
      }
    }

    const submissionRate =
      data.assignmentSubmissionRate ??
      (data.totalAssignments > 0
        ? Math.round((data.assignmentsCompleted / data.totalAssignments) * 100)
        : 100);

    const validation = validateCourseRecordInput(data, this.getInstitutionPolicy(institutionId));
    if (!validation.isValid) {
      const err: any = new Error(validation.errors.join("; "));
      err.statusCode = 400;
      throw err;
    }

    const finalAttendance = validation.derivedAttendancePercentage;
    const finalTotalMarks = validation.derivedTotalMarks ?? (typeof data.totalMarks === "number" ? data.totalMarks : undefined);

    const isBacklog = data.isBacklog ?? (resolvedResultStatus === "FAIL" || resolvedResultStatus === "ABSENT");

    const recId = `rec-demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newRecord: DemoAcademicRecordItem = {
      _id: recId,
      id: recId,
      institutionId,
      studentId: cleanStudentId,
      academicTerm: cleanTerm,
      semester: data.semester || student.semester,
      academicYear: data.academicYear || student.academicYear,
      courseCode: cleanCourseCode,
      courseName: data.courseName.trim(),
      credits: data.credits,
      attendancePercentage: finalAttendance,
      lecturesAttended: data.lecturesAttended,
      lecturesConducted: data.lecturesConducted,
      midtermScore: data.midtermScore,
      endSemScore: data.endSemScore,
      internalScore: data.internalScore,
      practicalScore: data.practicalScore,
      totalMarks: finalTotalMarks,
      letterGrade: resolvedGrade,
      gradePoint: resolvedGradePoint,
      resultStatus: resolvedResultStatus,
      creditsEarned,
      isBacklog,
      attemptNumber: data.attemptNumber || 1,
      reExamStatus: data.reExamStatus || (isBacklog ? "ELIGIBLE" : "NOT_APPLICABLE"),
      assessmentType: data.assessmentType || (resolvedGrade ? "FINAL_SEMESTER" : "INTERNAL_ONLY"),
      assignmentsCompleted: data.assignmentsCompleted || 0,
      totalAssignments: data.totalAssignments || 0,
      assignmentSubmissionRate: submissionRate,
      lmsActivityHoursPerWeek: data.lmsActivityHoursPerWeek || 0,
      estimatedGrade: data.estimatedGrade,
      finalGrade: data.finalGrade || resolvedGrade,
      isCurrentTerm: data.isCurrentTerm ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    store.academicRecords.unshift(newRecord);

    // Deterministically recalculate student summary after record insertion
    DemoRepository.recalculateStudentStanding(cleanStudentId, institutionId);

    return newRecord;
  },

  updateAcademicRecord(recordId: string, data: any, session: SessionUserPayload): DemoAcademicRecordItem {
    const store = getStore();
    const institutionId = requireSessionInstitution(session);

    const record = store.academicRecords.find(
      (r) => (r._id === recordId || r.id === recordId) && r.institutionId === institutionId
    );
    if (!record) {
      const err: any = new Error("Academic record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    const student = this.getStudentById(record.studentId, institutionId);
    if (!student || !canAccessStudent(session, student as any)) {
      const err: any = new Error("Academic record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    let resolvedGrade = data.letterGrade !== undefined ? data.letterGrade : record.letterGrade;
    let resolvedGradePoint = data.gradePoint !== undefined ? data.gradePoint : record.gradePoint;
    let resolvedResultStatus = data.resultStatus !== undefined ? data.resultStatus : record.resultStatus;

    if (data.totalMarks !== undefined && data.letterGrade === undefined) {
      const gradeDef = deriveGradeFromMarks(data.totalMarks);
      if (gradeDef) {
        resolvedGrade = gradeDef.letterGrade;
        resolvedGradePoint = gradeDef.gradePoint;
        resolvedResultStatus = gradeDef.isPassing ? "PASS" : (gradeDef.letterGrade === "AB" ? "ABSENT" : "FAIL");
      }
    } else if (data.letterGrade !== undefined) {
      const gradeDef = lookupGradeDefinition(data.letterGrade);
      if (gradeDef) {
        resolvedGrade = gradeDef.letterGrade;
        resolvedGradePoint = gradeDef.gradePoint;
        resolvedResultStatus = gradeDef.isPassing ? "PASS" : (gradeDef.letterGrade === "AB" ? "ABSENT" : "FAIL");
      }
    }

    if (data.attendancePercentage !== undefined) record.attendancePercentage = data.attendancePercentage;
    if (data.midtermScore !== undefined) record.midtermScore = data.midtermScore;
    if (data.endSemScore !== undefined) record.endSemScore = data.endSemScore;
    if (data.totalMarks !== undefined) record.totalMarks = data.totalMarks;
    record.letterGrade = resolvedGrade;
    record.gradePoint = resolvedGradePoint;
    record.resultStatus = resolvedResultStatus;

    if (resolvedResultStatus === "PASS") {
      record.creditsEarned = record.credits;
      record.isBacklog = false;
    } else if (resolvedResultStatus === "FAIL" || resolvedResultStatus === "ABSENT") {
      record.creditsEarned = 0;
      record.isBacklog = true;
    }

    if (data.isBacklog !== undefined) record.isBacklog = data.isBacklog;
    if (data.reExamStatus !== undefined) record.reExamStatus = data.reExamStatus;
    if (data.attemptNumber !== undefined) record.attemptNumber = data.attemptNumber;
    record.updatedAt = new Date().toISOString();

    // Deterministically recalculate student summary after record update
    DemoRepository.recalculateStudentStanding(record.studentId, institutionId);

    return record;
  },

  recalculateStudentStanding(studentId: string, institutionId: string) {
    const store = getStore();
    const cleanId = studentId.toUpperCase().trim();
    const student = store.students.find(
      (s) => s.institutionId === institutionId && s.studentId.toUpperCase() === cleanId
    );
    if (!student) return null;

    const studentRecords = store.academicRecords.filter(
      (r) => r.institutionId === institutionId && r.studentId.toUpperCase() === cleanId
    );

    const semestersMap = new Map<string, SemesterRecordInput>();
    for (const rec of studentRecords) {
      const termKey = rec.academicTerm || `Semester ${rec.semester || student.semester || 1}`;
      if (!semestersMap.has(termKey)) {
        semestersMap.set(termKey, {
          academicTerm: termKey,
          semester: rec.semester || student.semester || 1,
          courses: [],
          isCompleted: !rec.isCurrentTerm && rec.resultStatus !== "IN_PROGRESS",
        });
      }
      semestersMap.get(termKey)!.courses.push({
        courseCode: rec.courseCode,
        courseName: rec.courseName,
        credits: rec.credits,
        letterGrade: rec.letterGrade || rec.finalGrade || rec.estimatedGrade || null,
        gradePoint: rec.gradePoint,
        marksObtained: rec.totalMarks,
        midtermScore: rec.midtermScore,
        attemptNumber: rec.attemptNumber || 1,
        isBacklog: rec.isBacklog,
        reExamStatus: rec.reExamStatus,
        isCurrentTerm: rec.isCurrentTerm,
        resultStatus: rec.resultStatus as any,
      });
    }

    const policy = DemoRepository.getInstitutionPolicy(institutionId);
    const calcResult = calculateCumulativeCgpa(
      Array.from(semestersMap.values()),
      undefined,
      policy
    );

    student.academicStanding = calcResult.academicStanding;
    student.totalCreditsEarned = calcResult.cumulativeCreditsEarned;
    student.totalCreditsRegistered = calcResult.cumulativeCreditsRegistered;
    (student as any).activeBacklogsCount = calcResult.activeBacklogsCount;

    if (calcResult.cgpa !== null) {
      student.currentCgpa = calcResult.cgpa;
      student.currentGpa = calcResult.cgpa;
    }
    if (calcResult.currentSgpa !== null) {
      student.currentSgpa = calcResult.currentSgpa;
    }

    const coursesForRisk = studentRecords.map((r) => ({
      courseCode: r.courseCode,
      courseName: r.courseName,
      credits: r.credits,
      attendancePercentage: r.attendancePercentage,
      midtermScore: r.midtermScore,
      endSemScore: r.endSemScore,
      totalMarks: r.totalMarks,
      letterGrade: r.letterGrade,
      gradePoint: r.gradePoint,
      resultStatus: r.resultStatus,
      isBacklog: r.isBacklog,
      attemptNumber: r.attemptNumber,
      reExamStatus: r.reExamStatus,
    }));

    const riskAssessment = calculateStudentRisk(
      {
        studentId: student.studentId,
        firstName: student.firstName,
        lastName: student.lastName,
        currentCgpa: student.currentCgpa,
        currentGpa: student.currentCgpa,
        attendanceRate: student.attendanceRate,
        assignmentSubmissionRate: student.assignmentSubmissionRate,
        lmsActivityHoursPerWeek: student.lmsActivityHoursPerWeek,
        semester: student.semester,
        backlogCount: (student as any).activeBacklogsCount,
        courses: coursesForRisk,
      },
      undefined,
      policy
    );

    student.currentRiskLevel = riskAssessment.riskLevel;
    student.currentRiskScore = riskAssessment.riskScore;
    student.isInsufficientData = riskAssessment.dataCoverage.isInsufficientData;

    return calcResult;
  },

  // ---------------------------------------------------------------------------
  // INTERVENTIONS
  // ---------------------------------------------------------------------------

  listInterventions(params: {
    status?: string;
    priority?: string;
    type?: string;
    studentId?: string;
    department?: string;
    search?: string;
    page?: number;
    limit?: number;
    institutionId?: string;
    session?: SessionUserPayload;
  }) {
    const store = getStore();
    let result = params.institutionId
      ? store.interventions.filter((i) => i.institutionId === params.institutionId)
      : [];

    if (params.session) {
      const sess = params.session;
      if (sess.role === "DEPARTMENT_HEAD") {
        if (sess.department) {
          result = result.filter((i) => i.department === sess.department);
        }
      } else if (sess.role === "FACULTY_MEMBER" || sess.role === "MENTOR" || sess.role === "FACULTY_MENTOR") {
        const accessibleStudentIds = new Set(
          store.students
            .filter((s) => canAccessStudent(sess, s))
            .map((s) => s.studentId.toUpperCase())
        );
        result = result.filter(
          (i) =>
            accessibleStudentIds.has(i.studentId.toUpperCase()) ||
            (i.assignedStaffEmail && i.assignedStaffEmail.toLowerCase() === sess.email.toLowerCase())
        );
      }
    }

    if (params.department && params.department !== "ALL") {
      result = result.filter((i) => i.department === params.department);
    }

    if (params.status) {
      result = result.filter((i) => i.status === params.status);
    }
    if (params.priority) {
      result = result.filter((i) => i.priority === params.priority);
    }
    if (params.type) {
      result = result.filter((i) => i.interventionType === params.type);
    }
    if (params.studentId) {
      const q = params.studentId.toLowerCase();
      result = result.filter((i) => i.studentId.toLowerCase().includes(q));
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      result = result.filter(
        (i) =>
          i.studentName.toLowerCase().includes(q) ||
          i.studentId.toLowerCase().includes(q) ||
          i.notes.toLowerCase().includes(q) ||
          i.title.toLowerCase().includes(q)
      );
    }

    const total = result.length;
    const page = Math.max(1, params.page || 1);
    const limit = Math.max(1, params.limit || 10);
    const totalPages = Math.ceil(total / limit) || 1;
    const startIndex = (page - 1) * limit;
    const paginated = result.slice(startIndex, startIndex + limit);

    return {
      isDemoData: true,
      interventions: paginated,
      total,
      page,
      limit,
      totalPages,
    };
  },

  getInterventionById(id: string, institutionId?: string): DemoInterventionItem | null {
    const store = getStore();
    if (!institutionId) return null;
    return (
      store.interventions.find(
        (i) => (i.id === id || i._id === id) && i.institutionId === institutionId
      ) || null
    );
  },

  createIntervention(data: any, session: SessionUserPayload): DemoInterventionItem {
    const store = getStore();
    const institutionId = requireSessionInstitution(session);
    const cleanStudentId = data.studentId.trim().toUpperCase();
    const student = this.getStudentById(cleanStudentId, institutionId);

    if (!student || !canAccessStudent(session, student as any)) {
      const err: any = new Error("Target student record not found or inaccessible.");
      err.statusCode = 404;
      throw err;
    }

    const intId = `int-demo-${Date.now()}`;
    const newIntervention: DemoInterventionItem = {
      _id: intId,
      id: intId,
      institutionId,
      studentId: cleanStudentId,
      studentName: student ? `${student.firstName} ${student.lastName}` : "Student Record",
      title: data.title.trim(),
      department: student?.department || "Computer Science",
      mentorName: data.assignedStaffName || session.name || "Academic Advisor",
      assignedStaffEmail: data.assignedStaffEmail || session.email,
      assignedStaffRole: session.role,
      interventionType: data.interventionType,
      priority: data.priority || "MEDIUM",
      status: "OPEN",
      sessionDate: data.sessionDate ? new Date(data.sessionDate).toISOString() : new Date().toISOString(),
      dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : new Date(Date.now() + 7 * 86400000).toISOString(),
      notes: data.notes.trim(),
      actionItems: data.actionItems || [],
      nextFollowUpDate: data.nextFollowUpDate ? new Date(data.nextFollowUpDate).toISOString() : undefined,
      linkedRiskScore: data.linkedRiskScore ?? (student?.currentRiskScore || 50),
      linkedRiskLevel: data.linkedRiskLevel ?? (student?.currentRiskLevel || "MODERATE"),
      triggerReason: data.triggerReason,
      followUps: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    store.interventions.unshift(newIntervention);

    // Increment intervention count on student if present
    if (student) {
      student.interventionsCount = (student.interventionsCount || 0) + 1;
    }

    return newIntervention;
  },

  updateIntervention(
    id: string,
    updates: any,
    session: SessionUserPayload
  ): DemoInterventionItem {
    const institutionId = requireSessionInstitution(session);
    const item = this.getInterventionById(id, institutionId);
    if (!item) {
      const err: any = new Error("Intervention not found.");
      err.statusCode = 404;
      throw err;
    }

    const student = this.getStudentById(item.studentId, institutionId);
    if (!student) {
      const err: any = new Error("Linked student record not found.");
      err.statusCode = 404;
      throw err;
    }

    if (!canAccessStudent(session, student)) {
      const err: any = new Error("You are not authorized to update this intervention.");
      err.statusCode = 403;
      throw err;
    }

    if (updates.status !== undefined) item.status = updates.status;
    if (updates.priority !== undefined) item.priority = updates.priority;
    if (updates.title !== undefined) item.title = updates.title.trim();
    if (updates.notes !== undefined) item.notes = updates.notes.trim();
    if (updates.actionItems !== undefined) item.actionItems = updates.actionItems;
    if (updates.dueDate !== undefined) item.dueDate = updates.dueDate ? new Date(updates.dueDate).toISOString() : item.dueDate;
    if (updates.nextFollowUpDate !== undefined) item.nextFollowUpDate = updates.nextFollowUpDate ? new Date(updates.nextFollowUpDate).toISOString() : undefined;
    if (updates.assignedStaffEmail !== undefined) item.assignedStaffEmail = updates.assignedStaffEmail;

    item.updatedAt = new Date().toISOString();
    return item;
  },

  addInterventionFollowUp(interventionId: string, data: any, session: SessionUserPayload) {
    const institutionId = requireSessionInstitution(session);
    const item = this.getInterventionById(interventionId, institutionId);
    if (!item) {
      const err: any = new Error("Intervention record not found.");
      err.statusCode = 404;
      throw err;
    }

    const student = this.getStudentById(item.studentId, institutionId);
    if (!student) {
      const err: any = new Error("Linked student record not found.");
      err.statusCode = 404;
      throw err;
    }

    if (!canAccessStudent(session, student)) {
      const err: any = new Error("You are not authorized to add follow-up notes for this student.");
      err.statusCode = 403;
      throw err;
    }

    const followUp = {
      id: `fu-demo-${Date.now()}`,
      date: new Date().toISOString(),
      actorId: session.userId,
      actorName: session.name,
      actorRole: session.role,
      actionTaken: data.actionTaken,
      observations: data.observations,
      outcome: data.outcome,
      nextSteps: data.nextSteps,
      nextFollowUpDate: data.nextFollowUpDate ? new Date(data.nextFollowUpDate).toISOString() : undefined,
      createdAt: new Date().toISOString(),
    };

    item.followUps.unshift(followUp);
    if (data.updateStatusTo) {
      item.status = data.updateStatusTo;
    }
    item.updatedAt = new Date().toISOString();

    return followUp;
  },
};
