// src/types/domain/assignment.ts

export type AssignmentStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';

export type AssignmentType =
  | 'HOMEWORK'
  | 'PROJECT'
  | 'LAB'
  | 'CASE_STUDY'
  | 'ESSAY'
  | 'QUIZ';

export type AssignmentSubmissionStatus =
  | 'NOT_SUBMITTED'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'LATE'
  | 'UNDER_REVIEW'
  | 'GRADED'
  | 'REVISION_REQUESTED';

export interface IAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  storagePath: string;
  url?: string;
}

export interface IRubricCriterion {
  criterion: string;
  maxMarks: number;
  marksObtained?: number;
  feedback?: string;
}

export interface IAssignment {
  id: string;
  institutionId: string;
  title: string;
  description: string;
  instructions?: string;
  department: string;
  departmentCode: string;
  classId: string;
  classCode: string;
  courseCode: string;
  courseName: string;
  createdByFacultyId: string;
  assignedFacultyId: string;
  assignedFacultyName: string;
  assignedFacultyEmail: string;
  maxMarks: number;
  assignmentType: AssignmentType;
  creationDate: string;
  publicationDate?: string;
  dueDate: string;
  submissionDeadline: string;
  allowLateSubmissions: boolean;
  latePenaltyPercentage: number;
  status: AssignmentStatus;
  attachments: IAttachment[];
  dataOrigin?: string;
  createdAt?: string;
  updatedAt?: string;

  // Joined/Aggregated metrics
  submissionsCount?: number;
  gradedCount?: number;
  averageScore?: number;
}

export interface ISubmissionVersion {
  id: string;
  submissionId: string;
  versionNumber: number;
  submittedText?: string;
  attachments: IAttachment[];
  submittedAt: string;
  submittedBy: string;
  resubmissionReason?: string;
  createdAt?: string;
}

export interface IAssignmentGrade {
  id: string;
  submissionId: string;
  assignmentId: string;
  marksObtained: number;
  maxMarks: number;
  facultyEvaluatorId: string;
  facultyEvaluatorName: string;
  facultyEvaluatorEmail: string;
  evaluatedAt: string;
  feedback?: string;
  rubricBreakdown?: IRubricCriterion[];
  revisionRequested: boolean;
  revisionInstructions?: string;
  isPublished: boolean;
  dataOrigin?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface IAssignmentSubmission {
  id: string;
  institutionId: string;
  assignmentId: string;
  studentId: string;
  studentPrn: string;
  studentName: string;
  studentEmail: string;
  submissionStatus: AssignmentSubmissionStatus;
  submittedAt?: string;
  submittedText?: string;
  attachments: IAttachment[];
  isLate: boolean;
  currentVersion: number;
  dataOrigin?: string;
  createdAt?: string;
  updatedAt?: string;

  // Joined information
  versions?: ISubmissionVersion[];
  grade?: IAssignmentGrade;
  assignmentTitle?: string;
  courseCode?: string;
  courseName?: string;
  classCode?: string;
  maxMarks?: number;
  dueDate?: string;
}

export interface IAssignmentAnalyticsSummary {
  totalAssignments: number;
  publishedAssignments: number;
  closedAssignments: number;

  // Slot-level tracking metrics
  totalSlots: number;
  submittedSlots: number;
  notSubmittedSlots: number;
  draftSlots: number;
  gradedSubmissions: number;
  pendingGrading: number;
  lateSubmissions: number;
  revisionRequestedCount: number;
  slotCompletionRatePercentage: number;

  // Unique student participation metrics
  totalStudents: number;
  participatingStudents: number;
  fullCompletionStudents: number;
  zeroSubmissionStudents: number;
  studentParticipationRatePercentage: number;
  allAssignmentsCompletedRatePercentage: number;

  // Evaluation & grade metrics
  publishedEvaluationsCount: number;
  unpublishedEvaluationsCount: number;
  totalEvaluationsCount: number;
  averagePublishedScorePercentage: number;

  // Backward compatibility fields
  totalSubmissions: number;
  completionRatePercentage: number;
  averageScorePercentage: number;
}

