/**
 * EDU-INSIGHT — Authoritative Institutional Report Schemas
 * Single Source of Truth for:
 * 1. Schema Preview Modals & UI descriptions
 * 2. CSV Column Headers & Accessor Specifications
 * 3. Validation Tests & Schema/Header Parity Verification
 */

export interface ColumnSchema {
  name: string;
  type: string;
  example: string;
  note: string;
}

export interface ReportDefinition {
  id: "RISK_SUMMARY" | "COURSE_FAILURES" | "ATTENDANCE_COMPLIANCE" | "INTERVENTION_LOG" | "COHORT_SUMMARY";
  title: string;
  category: string;
  categoryColor: string;
  description: string;
  audience: string;
  format: string;
  tags: string[];
  securityNotice: string;
  columns: ColumnSchema[];
}

export const REPORT_SCHEMAS: Record<string, ReportDefinition> = {
  RISK_SUMMARY: {
    id: "RISK_SUMMARY",
    title: "Semester Risk & Retention Roster",
    category: "Early Warning",
    categoryColor: "bg-[rgba(20,32,27,0.06)] text-[#15241F] border-[rgba(20,32,27,0.08)]",
    description:
      "Comprehensive roster of evaluated students with deterministic rule-v2.0 risk scores, categories, contributing factors, and last assessment dates.",
    audience: "Dean of Academics, Academic Steering Committee, HODs",
    format: "RFC 4180 CSV (Default: 500 rows • Server Ceiling: 1,000)",
    tags: ["10-Pt CBCS", "Heuristic Scoring", "RFC 4180", "Mentor Assigned"],
    securityNotice:
      "Risk scores are evaluated via deterministic transparent rules. Missing academic values remain explicitly N/A or NOT_RECORDED, never zeroed.",
    columns: [
      { name: "Student ID", type: "String", example: "MIT2023CS001", note: "Institutional Roll Number" },
      { name: "First Name", type: "String", example: "Aarav", note: "Sanitized text" },
      { name: "Last Name", type: "String", example: "Patel", note: "Sanitized text" },
      { name: "Department", type: "String", example: "Computer Science & Engineering", note: "Degree School" },
      { name: "Cohort", type: "String", example: "2023-2027", note: "Admitted Class Batch" },
      { name: "Semester", type: "Integer", example: "3", note: "Current Term" },
      { name: "Academic Standing", type: "Enum", example: "GOOD_STANDING", note: "CBCS Standing" },
      { name: "Current SGPA", type: "Decimal", example: "7.85", note: "10-point scale (or N/A)" },
      { name: "Cumulative CGPA", type: "Decimal", example: "7.60", note: "Multi-semester weighted average" },
      { name: "Attendance (%)", type: "Percentage", example: "82.4%", note: "Lectures Attended / Conducted" },
      { name: "Debarment Status", type: "Enum", example: "COMPLIANT", note: "Provisional threshold check" },
      { name: "Coursework (%)", type: "Percentage", example: "88.0%", note: "LMS submission rate" },
      { name: "Risk Level", type: "Enum", example: "LOW", note: "CRITICAL, MODERATE, LOW" },
      { name: "Risk Score", type: "Integer", example: "18", note: "Deterministic 0–100 pts" },
      { name: "Assigned Mentor", type: "String", example: "Dr. K. Sharma", note: "Faculty Mentor" },
    ],
  },

  COURSE_FAILURES: {
    id: "COURSE_FAILURES",
    title: "Academic Deficit & Course Failure Report",
    category: "Academic Deficit",
    categoryColor: "bg-[#FEF2F2] text-[#991B1B] border-[#FCA5A5]",
    description:
      "Filtered roster of students with cumulative CGPA < 5.00, active backlogs, or flagged as CRITICAL risk for Dean and HOD remediation review.",
    audience: "Deans, Examination Cell, Department Heads, Remedial Coordinators",
    format: "RFC 4180 CSV (Default: 500 rows • Server Ceiling: 1,000)",
    tags: ["CGPA < 5.00", "Active Backlogs", "Critical Risk", "Remediation"],
    securityNotice:
      "Includes Active Backlogs count to ensure arrear courses are never masked. Values strictly conform to Indian CBCS 10-point scale.",
    columns: [
      { name: "Student ID", type: "String", example: "MIT2022CS044", note: "Institutional Roll Number" },
      { name: "First Name", type: "String", example: "Rohan", note: "Sanitized text" },
      { name: "Last Name", type: "String", example: "Deshmukh", note: "Sanitized text" },
      { name: "Department", type: "String", example: "Computer Science & Engineering", note: "Department" },
      { name: "Cohort", type: "String", example: "2022-2026", note: "Third Year (TY)" },
      { name: "Semester", type: "Integer", example: "5", note: "Term" },
      { name: "Academic Standing", type: "Enum", example: "ACADEMIC_WARNING", note: "Standing Code" },
      { name: "Current SGPA", type: "Decimal", example: "4.80", note: "Term SGPA on 10.0 scale" },
      { name: "Cumulative CGPA", type: "Decimal", example: "4.92", note: "Cumulative on 10.0 scale" },
      { name: "Active Backlogs", type: "Integer", example: "2", note: "Count of uncleared courses" },
      { name: "Attendance (%)", type: "Percentage", example: "64.5%", note: "Recorded attendance" },
      { name: "Debarment Status", type: "Enum", example: "DEBARMENT_WARNING", note: "Exam eligibility warning" },
      { name: "Coursework (%)", type: "Percentage", example: "52.0%", note: "LMS submission rate" },
      { name: "Risk Level", type: "Enum", example: "CRITICAL", note: "Deficit Priority" },
      { name: "Risk Score", type: "Integer", example: "78", note: "Risk points" },
      { name: "Assigned Mentor", type: "String", example: "Prof. S. Joshi", note: "Faculty Mentor" },
    ],
  },

  ATTENDANCE_COMPLIANCE: {
    id: "ATTENDANCE_COMPLIANCE",
    title: "Attendance Compliance & Absenteeism Report",
    category: "Compliance",
    categoryColor: "bg-[#FFFBEB] text-[#92400E] border-[#FCD34D]",
    description:
      "Roster of students falling below institutional attendance benchmarks, formatted for faculty mentors, counseling committees, and exam eligibility notices.",
    audience: "Attendance In-Charge, Chief Mentor, Department Heads, Examination Cell",
    format: "RFC 4180 CSV (Default: 500 rows • Server Ceiling: 1,000)",
    tags: ["Provisional Cutoff", "Debarment Warning", "RFC 4180", "Counseling"],
    securityNotice:
      "The 75.0% cutoff is a provisional simulation benchmark. Examination ineligibility remains unconfirmed until official university condonation board proceedings.",
    columns: [
      { name: "Student ID", type: "String", example: "MIT2024AI012", note: "Institutional Roll Number" },
      { name: "First Name", type: "String", example: "Priya", note: "Sanitized text" },
      { name: "Last Name", type: "String", example: "Kulkarni", note: "Sanitized text" },
      { name: "Department", type: "String", example: "Artificial Intelligence & Analytics", note: "Department" },
      { name: "Cohort", type: "String", example: "2024-2028", note: "First Year (FY)" },
      { name: "Semester", type: "Integer", example: "1", note: "Term" },
      { name: "Academic Standing", type: "Enum", example: "GOOD_STANDING", note: "CBCS Standing" },
      { name: "Current SGPA", type: "Decimal", example: "N/A", note: "Pending term exam" },
      { name: "Cumulative CGPA", type: "Decimal", example: "N/A", note: "Pending term exam" },
      { name: "Attendance (%)", type: "Percentage", example: "68.2%", note: "Below benchmark" },
      { name: "Debarment Status", type: "Enum", example: "DEBARMENT_WARNING", note: "Provisional simulation" },
      { name: "Coursework (%)", type: "Percentage", example: "72.0%", note: "LMS submission rate" },
      { name: "Risk Level", type: "Enum", example: "MODERATE", note: "Attendance Priority" },
      { name: "Risk Score", type: "Integer", example: "45", note: "Risk points" },
      { name: "Assigned Mentor", type: "String", example: "Prof. S. Joshi", note: "Faculty Mentor" },
    ],
  },

  INTERVENTION_LOG: {
    id: "INTERVENTION_LOG",
    title: "Mentoring & Intervention Accountability Log",
    category: "Audit Trail",
    categoryColor: "bg-[#F0FDF4] text-[#166534] border-[#86EFAC]",
    description:
      "Full audit trail of logged student support sessions, assigned staff owners, due dates, follow-up timeline counts, and baseline vs outcome CGPA shifts.",
    audience: "Dean of Student Welfare, Head of Mentoring, Academic Quality Cell",
    format: "RFC 4180 CSV (Default: 500 rows • Server Ceiling: 1,000)",
    tags: ["Caseload Audit", "Follow-Up Tracking", "Staff Accountability", "RFC 4180"],
    securityNotice:
      "Confidential counseling narratives are excluded from export. Scoped strictly to authenticated institutional boundaries.",
    columns: [
      { name: "Case ID", type: "String", example: "cas-101", note: "Unique case identifier" },
      { name: "Student ID", type: "String", example: "MIT2023CS001", note: "Target student identifier" },
      { name: "Student Name", type: "String", example: "Aarav Patel", note: "Student name" },
      { name: "Department", type: "String", example: "Computer Science & Engineering", note: "Case department" },
      { name: "Title", type: "String", example: "Academic Support for Discrete Mathematics", note: "Session focus" },
      { name: "Type", type: "Enum", example: "ACADEMIC_ADVISING", note: "Intervention category" },
      { name: "Priority", type: "Enum", example: "CRITICAL", note: "Case priority" },
      { name: "Status", type: "Enum", example: "IN_PROGRESS", note: "Lifecycle state" },
      { name: "Assigned Staff", type: "String", example: "mentor@mitadt.edu", note: "Owner email" },
      { name: "Assigned Role", type: "Enum", example: "FACULTY_MENTOR", note: "Staff role" },
      { name: "Due Date", type: "Date", example: "2024-11-15", note: "Follow-up due" },
      { name: "Follow-Up Count", type: "Integer", example: "2", note: "Logged progress entries" },
      { name: "Created At", type: "Date", example: "2024-10-12", note: "Date opened" },
    ],
  },

  COHORT_SUMMARY: {
    id: "COHORT_SUMMARY",
    title: "Department & Cohort Aggregated Summary",
    category: "Executive",
    categoryColor: "bg-[rgba(20,32,27,0.06)] text-[#15241F] border-[rgba(20,32,27,0.08)]",
    description:
      "High-level department-by-cohort aggregate table reporting student headcounts, mean CGPAs, average attendance, and risk level counts.",
    audience: "Vice Chancellor, Registrar, Deans, IQAC Accreditation Cell",
    format: "RFC 4180 CSV (Default: 500 rows • Server Ceiling: 1,000)",
    tags: ["Zero PII", "Institutional Aggregates", "IQAC Metric", "RFC 4180"],
    securityNotice:
      "Contains zero personally identifiable information (PII). Suitable for institutional accreditation and external compliance reporting.",
    columns: [
      { name: "Department", type: "String", example: "Computer Science & Engineering", note: "Academic Unit" },
      { name: "Cohort", type: "String", example: "2023-2027", note: "Admitted Class Batch" },
      { name: "Total Students", type: "Integer", example: "250", note: "Active enrolled headcount" },
      { name: "Average GPA", type: "Decimal", example: "7.42", note: "Mean cohort CGPA (10.0 scale)" },
      { name: "Average Attendance (%)", type: "Percentage", example: "78.4%", note: "Cohort attendance rate" },
      { name: "Critical Risk Count", type: "Integer", example: "18", note: "Students with score >= 60" },
      { name: "Moderate Risk Count", type: "Integer", example: "42", note: "Students with score 30–59" },
      { name: "Low Risk Count", type: "Integer", example: "190", note: "Students with score < 30" },
    ],
  },
};

/**
 * Returns the exact column header names for a report type.
 */
export function getReportHeaders(reportType: string): string[] {
  const schema = REPORT_SCHEMAS[reportType];
  if (!schema) return [];
  return schema.columns.map((c) => c.name);
}
