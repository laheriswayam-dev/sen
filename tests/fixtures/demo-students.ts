import type { StudentAdvisoryProfile } from "../../src/types/domain/student.ts";
/**
 * EDU-INSIGHT 2.0 — Synthetic Demonstration Cohort Catalog
 *
 * Module: src/lib/ai/demo-students.ts
 * Classification: Synthetic-data cloud demonstration (Zero Production PII)
 *
 * STRICT GOVERNANCE & PRIVACY:
 * - All student references, names, grades, and records are procedurally generated synthetic mockups.
 * - ZERO real student PRNs, emails, UUIDs, or transcripts appear in this catalog.
 * - This catalog powers the AI Academic Advisor demonstration interface under the label:
 *   "SIMULATED DATA — AI DEMONSTRATION"
 * - Operational mode: Synthetic-data cloud demonstration (Cloudflare Workers AI free-tier consumption).
 * - Academic regulations: No unverified clause numbers or ordinance citations are asserted;
 *   all policy recommendations are subject to official university policy verification.
 */

import {
  evaluateStudentBaseline,
  type BaselineEvaluationResult,
} from "../../src/lib/ai-evaluation/evaluation-baseline.ts";

export interface SyntheticCourseRecord {
  courseCode: string;
  courseName: string;
  credits: number;
  grade: string;
  gradePoint: number;
  resultStatus: "PASS" | "FAIL" | "BACKLOG";
  isBacklog: boolean;
  prerequisiteCourseCode?: string;
  prerequisiteCourseName?: string;
  isPrerequisiteOfficial?: boolean; // False for synthetic demo data; non-official until university syllabus is verified
  prerequisiteDisclaimer?: string;
  concernsSummary?: string;
  hasModuleLevelEvidence?: boolean; // True only if explicit question/module-level assessment breakdown is recorded
}

export interface SyntheticDemoStudent extends StudentAdvisoryProfile {
  id: string;
  token: string;
  displayName: string;
  archetypeLabel: string;
  institutionId: string; // Tenant institutional scope
  department: string;
  program: string;
  semester: number;
  academicYear: string;
  division: string;
  currentSgpa: number | null;
  currentCgpa: number | null;
  activeBacklogsCount: number;
  totalCreditsEarned: number;
  totalCreditsRegistered: number;
  courseRecords: SyntheticCourseRecord[];
  missingIndicators: string[];
  simulationNotes: string;
  hasLongitudinalHistory: boolean;
  applicableRegulations: string;
}

export const SYNTHETIC_DEMO_STUDENTS: SyntheticDemoStudent[] = [
  {
    id: "DEMO-SYNTH-001",
    token: "STU-A1B2C3D4",
    displayName: "Synthetic Student Alpha (AT_RISK — Provisional Research Heuristic)",
    archetypeLabel: "AT_RISK — Provisional Research Heuristic",
    institutionId: "mit-adt-pune",
    department: "Computer Science & Engineering",
    program: "B.Tech. Computer Science & Engineering",
    semester: 5,
    academicYear: "TY",
    division: "Division 1 · Simulated",
    currentSgpa: 4.65,
    currentCgpa: 5.15,
    activeBacklogsCount: 2,
    totalCreditsEarned: 92,
    totalCreditsRegistered: 110,
    missingIndicators: ["attendanceRate", "lmsHours"],
    simulationNotes:
      "Demonstrates multi-course core failure in prerequisite subjects with borderline cumulative CGPA.",
    hasLongitudinalHistory: false,
    applicableRegulations: "Subject to official university academic policy and examination ordinance verification.",
    courseRecords: [
      {
        courseCode: "23CS501",
        courseName: "Design and Analysis of Algorithms",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "BACKLOG",
        isBacklog: true,
        hasModuleLevelEvidence: false,
        prerequisiteCourseCode: "23CS301",
        prerequisiteCourseName: "Data Structures",
        isPrerequisiteOfficial: false,
        prerequisiteDisclaimer:
          "Illustrative prerequisite relationship only — non-official until formally verified against approved university syllabus and course catalogue documents.",
        concernsSummary: "Failed end-semester examination; recommended diagnostic inquiry into dynamic programming.",
      },
      {
        courseCode: "23CS502",
        courseName: "Operating Systems Architecture",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "BACKLOG",
        isBacklog: true,
        hasModuleLevelEvidence: false,
        concernsSummary: "Failed end-semester examination; recommended diagnostic inquiry into concurrency and memory management.",
      },
      {
        courseCode: "23CS503",
        courseName: "Software Engineering & Agile Methodologies",
        credits: 3,
        grade: "B",
        gradePoint: 6,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23CS504",
        courseName: "Database Engineering & Web Systems",
        credits: 4,
        grade: "B+",
        gradePoint: 7,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23CS505",
        courseName: "Professional Ethics & Communication",
        credits: 2,
        grade: "A",
        gradePoint: 8,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
    ],
  },
  {
    id: "DEMO-SYNTH-002",
    token: "STU-E5F6A7B8",
    displayName: "Synthetic Student Beta (Term Drop / Borderline)",
    archetypeLabel: "Sub-Passing Term SGPA with Single Failure",
    institutionId: "mit-adt-pune",
    department: "Information Technology",
    program: "B.Tech. Information Technology",
    semester: 3,
    academicYear: "SY",
    division: "Division 2 · Simulated",
    currentSgpa: 4.40,
    currentCgpa: 6.20,
    activeBacklogsCount: 1,
    totalCreditsEarned: 42,
    totalCreditsRegistered: 50,
    missingIndicators: ["attendanceRate"],
    simulationNotes:
      "Demonstrates steep SGPA deceleration from prior academic standing, triggering Rule B early warning.",
    hasLongitudinalHistory: false,
    applicableRegulations: "Subject to official university academic policy and examination ordinance verification.",
    courseRecords: [
      {
        courseCode: "23IT301",
        courseName: "Object Oriented Programming with Java",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "BACKLOG",
        isBacklog: true,
        hasModuleLevelEvidence: false,
        concernsSummary: "Failed end-semester examination; recommended diagnostic inquiry into object-oriented concepts.",
      },
      {
        courseCode: "23IT302",
        courseName: "Discrete Mathematics & Graph Theory",
        credits: 3,
        grade: "P",
        gradePoint: 4,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23IT303",
        courseName: "Computer Networks & Protocols",
        credits: 4,
        grade: "C",
        gradePoint: 5,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23IT304",
        courseName: "Digital Electronics & Logic Design",
        credits: 3,
        grade: "B",
        gradePoint: 6,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
    ],
  },
  {
    id: "DEMO-SYNTH-003",
    token: "STU-C9D0E1F2",
    displayName: "Synthetic Student Gamma (Borderline CGPA / Single Backlog)",
    archetypeLabel: "Rule C Trigger — Cumulative Standing Watch",
    institutionId: "mit-adt-pune",
    department: "Computer Science & Engineering",
    program: "B.Tech. CSE (Artificial Intelligence & Analytics)",
    semester: 5,
    academicYear: "TY",
    division: "Division 1 · Simulated",
    currentSgpa: 5.60,
    currentCgpa: 5.25,
    activeBacklogsCount: 1,
    totalCreditsEarned: 88,
    totalCreditsRegistered: 104,
    missingIndicators: ["attendanceRate", "lmsHours"],
    simulationNotes:
      "Demonstrates low cumulative CGPA (< 5.50) carrying an un-cleared core backlog, triggering Rule C.",
    hasLongitudinalHistory: false,
    applicableRegulations: "Subject to official university academic policy and examination ordinance verification.",
    courseRecords: [
      {
        courseCode: "23AI501",
        courseName: "Machine Learning Foundations",
        credits: 4,
        grade: "F",
        gradePoint: 0,
        resultStatus: "BACKLOG",
        isBacklog: true,
        hasModuleLevelEvidence: false,
        prerequisiteCourseCode: "23MA301",
        prerequisiteCourseName: "Linear Algebra & Probability",
        isPrerequisiteOfficial: false,
        prerequisiteDisclaimer:
          "Illustrative prerequisite relationship only — non-official until formally verified against approved university syllabus and course catalogue documents.",
        concernsSummary: "Failed end-semester examination; recommended diagnostic inquiry into optimization and gradient derivations.",
      },
      {
        courseCode: "23AI502",
        courseName: "Deep Learning Architectures",
        credits: 4,
        grade: "B",
        gradePoint: 6,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23AI503",
        courseName: "Computer Vision & Processing",
        credits: 3,
        grade: "B+",
        gradePoint: 7,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23AI504",
        courseName: "Data Engineering Pipelines",
        credits: 3,
        grade: "B",
        gradePoint: 6,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
    ],
  },
  {
    id: "DEMO-SYNTH-004",
    token: "STU-3A4B5C6D",
    displayName: "Synthetic Student Delta (Incomplete Data / Missing Indicators)",
    archetypeLabel: "Assessment Pending — Incomplete Indicators",
    institutionId: "mit-adt-pune",
    department: "Computer Science & Engineering",
    program: "B.Tech. Computer Science & Engineering",
    semester: 1,
    academicYear: "FY",
    division: "Division 3 · Simulated",
    currentSgpa: null,
    currentCgpa: null,
    activeBacklogsCount: 0,
    totalCreditsEarned: 0,
    totalCreditsRegistered: 20,
    missingIndicators: ["currentSgpa", "currentCgpa", "attendanceRate"],
    simulationNotes:
      "New First-Year enrollment awaiting initial examination results. Demonstrates safe ASSESSMENT_PENDING fallback.",
    hasLongitudinalHistory: false,
    applicableRegulations: "Subject to official university academic policy and examination ordinance verification.",
    courseRecords: [
      {
        courseCode: "23CS101",
        courseName: "Engineering Mathematics I",
        credits: 4,
        grade: "PENDING",
        gradePoint: 0,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23CS102",
        courseName: "Problem Solving & C Programming",
        credits: 4,
        grade: "PENDING",
        gradePoint: 0,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
    ],
  },
  {
    id: "DEMO-SYNTH-005",
    token: "STU-7E8F9A0B",
    displayName: "Synthetic Student Epsilon (High Performer)",
    archetypeLabel: "Good Standing — Normal Academic Progression",
    institutionId: "mit-adt-pune",
    department: "Computer Science & Engineering",
    program: "B.Tech. Computer Science & Engineering",
    semester: 7,
    academicYear: "LY",
    division: "Division 1 · Simulated",
    currentSgpa: 8.90,
    currentCgpa: 8.75,
    activeBacklogsCount: 0,
    totalCreditsEarned: 148,
    totalCreditsRegistered: 148,
    missingIndicators: [],
    simulationNotes:
      "Consistent high performer in final year with zero backlogs and honors-level CGPA.",
    hasLongitudinalHistory: false,
    applicableRegulations: "Subject to official university academic policy and examination ordinance verification.",
    courseRecords: [
      {
        courseCode: "23CS701",
        courseName: "Distributed Systems & Cloud Computing",
        credits: 4,
        grade: "A+",
        gradePoint: 9,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23CS702",
        courseName: "Information & Network Security",
        credits: 4,
        grade: "A",
        gradePoint: 8,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
      {
        courseCode: "23CS703",
        courseName: "Capstone Project Phase I",
        credits: 6,
        grade: "O",
        gradePoint: 10,
        resultStatus: "PASS",
        isBacklog: false,
        hasModuleLevelEvidence: false,
      },
    ],
  },
];

export function getSyntheticDemoStudent(idOrToken: string): SyntheticDemoStudent | undefined {
  return SYNTHETIC_DEMO_STUDENTS.find(
    (s) => s.id === idOrToken || s.token === idOrToken
  );
}

export function getBaselineForDemoStudent(student: SyntheticDemoStudent): BaselineEvaluationResult {
  return evaluateStudentBaseline({
    studentRef: student.token,
    currentSgpa: student.currentSgpa,
    currentCgpa: student.currentCgpa,
    activeBacklogsCount: student.activeBacklogsCount,
    department: student.department,
    semester: student.semester,
    academicYear: student.academicYear,
  });
}
