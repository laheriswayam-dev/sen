/**
 * EDU-INSIGHT — Course, Year & Class Division Structure
 *
 * Configures the academic structure for MIT-ADT University Pune:
 * - 6 Academic Departments:
 *   1. Computer Science & Engineering (CSE)
 *   2. Information Technology (IT)
 *   3. Electronics & Communication (ECE)
 *   4. Mechanical Engineering (MECH)
 *   5. Civil Engineering (CIVIL)
 *   6. Applied Sciences (AS)
 *
 * - Exactly 8 Classes per department:
 *   1. FY-1
 *   2. FY-2
 *   3. SY-1
 *   4. SY-2
 *   5. TY-1
 *   6. TY-2
 *   7. LY-1
 *   8. LY-2
 *   Total: 48 canonical classes across 6 departments.
 *
 * - Exactly 48 Dedicated Faculty Members (1 unique faculty per class).
 * - 6 Department Heads (HODs) (1 per department).
 * - 6 Mentors (1 per department).
 * - 1 Institution Administrator (University Head).
 *   Total: Exactly 61 active staff accounts.
 */

export type Division = "1" | "2" | "A" | "B" | "C" | "D" | "E";
export const CANONICAL_DIVISIONS: Division[] = ["1", "2"];

export type AcademicYearCode = "FY" | "SY" | "TY" | "LY" | "Final Year";
export const CANONICAL_ACADEMIC_YEARS: AcademicYearCode[] = ["FY", "SY", "TY", "LY"];

export interface DepartmentDefinition {
  code: string;
  name: string;
  programCode: string;
  programName: string;
  durationYears: number;
  hodEmail: string;
  hodName: string;
  mentorEmail: string;
  mentorName: string;
}

/**
 * Academic Duration Safeguard Record
 * 
 * Formal documentation of program durations and provisional synthetic configurations.
 */
export const ACADEMIC_DURATION_SAFEGUARD = {
  standardEngineeringDurationYears: 4,
  provisionalPrograms: [
    {
      department: "Applied Sciences",
      departmentCode: "AS",
      programCode: "ENGG_AS",
      officialDuration: "1-Year Foundation Cycle (or 2-3 Year Allied Sciences)",
      configuredDurationYears: 4,
      status: "PROVISIONAL_SYNTHETIC_DEMO_CONFIGURATION",
      explanation:
        "Under MIT-ADT and AICTE regulations, the Department of Applied Sciences primarily delivers foundation coursework for First Year (FY) students and does not confer an independent 4-year B.Tech degree. To satisfy the exhaustive institutional test matrix across all 6 departments, 8 classes (FY-1 through LY-2) are provisioned strictly as a clearly labelled provisional demonstration configuration.",
    },
  ],
};

export const CONFIGURED_DEPARTMENTS: DepartmentDefinition[] = [
  {
    code: "CSE",
    name: "Computer Science & Engineering",
    programCode: "BTECH_CSE",
    programName: "B.Tech Computer Science and Engineering",
    durationYears: 4,
    hodEmail: "hod.cse@mitadt.edu.in",
    hodName: "Dr. Rajesh Sharma (HOD CSE)",
    mentorEmail: "mentor.cse@mitadt.edu.in",
    mentorName: "Prof. Priya Patil (Mentor CSE)",
  },
  {
    code: "IT",
    name: "Information Technology",
    programCode: "BTECH_IT",
    programName: "B.Tech Information Technology",
    durationYears: 4,
    hodEmail: "hod.it@mitadt.edu.in",
    hodName: "Dr. Sunita Kulkarni (HOD IT)",
    mentorEmail: "mentor.it@mitadt.edu.in",
    mentorName: "Prof. Neha Deshmukh (Mentor IT)",
  },
  {
    code: "ECE",
    name: "Electronics & Communication",
    programCode: "BTECH_ECE",
    programName: "B.Tech Electronics and Communication Engineering",
    durationYears: 4,
    hodEmail: "hod.ece@mitadt.edu.in",
    hodName: "Dr. Amit Patil (HOD ECE)",
    mentorEmail: "mentor.ece@mitadt.edu.in",
    mentorName: "Prof. Kavita Nair (Mentor ECE)",
  },
  {
    code: "MECH",
    name: "Mechanical Engineering",
    programCode: "BTECH_MECH",
    programName: "B.Tech Mechanical Engineering",
    durationYears: 4,
    hodEmail: "hod.mech@mitadt.edu.in",
    hodName: "Dr. Vikram Joshi (HOD Mech)",
    mentorEmail: "mentor.mech@mitadt.edu.in",
    mentorName: "Prof. Rohan Bhardwaj (Mentor Mech)",
  },
  {
    code: "CIVIL",
    name: "Civil Engineering",
    programCode: "BTECH_CIVIL",
    programName: "B.Tech Civil Engineering",
    durationYears: 4,
    hodEmail: "hod.civil@mitadt.edu.in",
    hodName: "Dr. Suresh Shinde (HOD Civil)",
    mentorEmail: "mentor.civil@mitadt.edu.in",
    mentorName: "Prof. Meera Chavan (Mentor Civil)",
  },
  {
    code: "AS",
    name: "Applied Sciences",
    programCode: "ENGG_AS",
    programName: "Applied Sciences & Engineering Foundation",
    durationYears: 4,
    hodEmail: "hod.as@mitadt.edu.in",
    hodName: "Dr. Anand Iyer (HOD Applied Sciences)",
    mentorEmail: "mentor.as@mitadt.edu.in",
    mentorName: "Prof. Pooja Joshi (Mentor Applied Sciences)",
  },
];

export interface ProgramDefinition {
  code: string;
  name: string;
  department: string;
  durationYears: number;
  totalSemesters: number;
  validAcademicYears: AcademicYearCode[];
}

export const SUPPORTED_PROGRAMS: ProgramDefinition[] = CONFIGURED_DEPARTMENTS.map((dept) => ({
  code: dept.programCode,
  name: dept.programName,
  department: dept.name,
  durationYears: dept.durationYears,
  totalSemesters: dept.durationYears * 2,
  validAcademicYears: ["FY", "SY", "TY", "LY"],
}));

export interface ClassDefinition {
  id: string; // e.g. "cls-inst-mitadt-pune-cse-fy-1"
  classCode: string; // e.g. "CSE-FY-1"
  name: string; // e.g. "Computer Science & Engineering — FY Division 1"
  institutionId: string;
  department: string;
  programCode: string;
  programName: string;
  academicYear: AcademicYearCode;
  division: Division;
  primaryTeacherId: string;
  primaryTeacherName: string;
  primaryTeacherEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherDefinition {
  id: string;
  name: string;
  email: string;
  role: "FACULTY_MEMBER";
  department: string;
  assignedClassId: string;
  assignedAcademicYear: AcademicYearCode;
  assignedDivision: Division;
  assignedProgram: string;
}

/**
 * Derives valid academic years based on program duration.
 */
export function getValidYearsForProgram(programNameOrCode?: string | null): AcademicYearCode[] {
  if (!programNameOrCode) return ["FY", "SY", "TY", "LY"];
  const clean = programNameOrCode.toLowerCase().trim();
  const matched = SUPPORTED_PROGRAMS.find(
    (p) => p.code.toLowerCase() === clean || p.name.toLowerCase() === clean
  );
  if (matched) {
    return [...matched.validAcademicYears];
  }
  return ["FY", "SY", "TY", "LY"];
}

/**
 * Validates whether an academic year is valid for a given degree program.
 */
export function isValidYearForProgram(year: string, programNameOrCode?: string | null): boolean {
  const normYear = year === "Final Year" ? "LY" : year;
  const validYears = getValidYearsForProgram(programNameOrCode);
  return validYears.includes(normYear as AcademicYearCode);
}

/**
 * Generates canonical class identifier.
 * e.g. "cls-inst-mitadt-pune-cse-fy-1"
 */
export function buildClassId(
  institutionId: string,
  programOrDeptCode: string,
  academicYear: string,
  division: string
): string {
  const normProg = programOrDeptCode.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/^btech-/, "");
  const normYear = (academicYear === "Final Year" ? "ly" : academicYear).toLowerCase().replace(/[^a-z0-9]/g, "-");
  const normDiv = division.toLowerCase().trim();
  return `cls-${institutionId}-${normProg}-${normYear}-${normDiv}`;
}

/**
 * Generates canonical class code (e.g. "CSE-FY-1").
 */
export function buildClassCode(
  deptCode: string,
  academicYear: string,
  division: string
): string {
  const normYear = academicYear === "Final Year" ? "LY" : academicYear.toUpperCase();
  return `${deptCode.toUpperCase()}-${normYear}-${division.toUpperCase()}`;
}

/**
 * Generates canonical faculty email.
 * e.g. "faculty.cse.fy1@mitadt.edu.in"
 */
export function buildFacultyEmail(
  deptCode: string,
  academicYear: string,
  division: string,
  domain = "mitadt.edu.in"
): string {
  const cleanDept = deptCode.toLowerCase().replace(/[^a-z0-9]/g, "");
  const cleanYear = (academicYear === "Final Year" ? "ly" : academicYear).toLowerCase().replace(/[^a-z0-9]/g, "");
  const cleanDiv = division.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `faculty.${cleanDept}.${cleanYear}${cleanDiv}@${domain}`;
}

/**
 * Realistic Indian faculty names for synthetic demo accounts.
 */
const FACULTY_NAMES = [
  "Dr. Rajesh Sharma", "Prof. Sunita Kulkarni", "Dr. Amit Patil", "Prof. Meera Deshmukh",
  "Dr. Vikram Joshi", "Prof. Neha Bhardwaj", "Dr. Suresh Shinde", "Prof. Kavita Nair",
  "Dr. Anand Iyer", "Prof. Pooja Chavan", "Dr. Sanjay Gupta", "Prof. Anjali Verma",
  "Dr. Ramesh Rao", "Prof. Deepa Nair", "Dr. Manoj Tiwari", "Prof. Shilpa Sawant",
  "Dr. Kiran Kale", "Prof. Smita More", "Dr. Pradeep Gokhale", "Prof. Archana Salunke",
  "Dr. Milind Jadhav", "Prof. Seema Thorat", "Dr. Ajay Jagtap", "Prof. Vandana Kadam",
  "Dr. Nitin Gaikwad", "Prof. Sujata Pawar", "Dr. Sandeep Mane", "Prof. Tanuja Tambe",
  "Dr. Rahul Shirole", "Prof. Pallavi Shinde", "Dr. Vijay Koli", "Prof. Madhuri Patil",
  "Dr. Arvind Kulkarni", "Prof. Rekha Joshi", "Dr. Devendra More", "Prof. Sunanda Gore",
  "Dr. Pravin Jagdale", "Prof. Rohini Gholap", "Dr. Satish Garje", "Prof. Urmila Kate",
  "Dr. Mahesh Dhore", "Prof. Snehal Raut", "Dr. Hemant Bhise", "Prof. Chitra Wagh",
  "Dr. Yogesh Shete", "Prof. Sarita Kale", "Dr. Tushar Sonawane", "Prof. Bharati Badhe",
];

/**
 * Generates the full roster of 48 classes (8 per department) and 48 assigned faculty members.
 */
export function generateInstitutionClasses(
  institutionId = "inst-mitadt-pune",
  domain = "mitadt.edu.in"
): { classes: ClassDefinition[]; teachers: TeacherDefinition[] } {
  const classes: ClassDefinition[] = [];
  const teachers: TeacherDefinition[] = [];
  const now = "2026-09-01T00:00:00.000Z";

  let facultyIdx = 0;

  for (const dept of CONFIGURED_DEPARTMENTS) {
    for (const year of CANONICAL_ACADEMIC_YEARS) {
      for (const div of CANONICAL_DIVISIONS) {
        const classId = buildClassId(institutionId, dept.code, year, div);
        const classCode = buildClassCode(dept.code, year, div);
        const facultyEmail = buildFacultyEmail(dept.code, year, div, domain);

        const facultyBaseName = FACULTY_NAMES[facultyIdx % FACULTY_NAMES.length];
        facultyIdx++;
        const facultyFullName = `${facultyBaseName} (${dept.code} ${year}-${div})`;
        const facultyUserId = `usr-faculty-${dept.code.toLowerCase()}-${year.toLowerCase()}-${div}`;

        classes.push({
          id: classId,
          classCode,
          name: `${dept.name} — ${year} Division ${div}`,
          institutionId,
          department: dept.name,
          programCode: dept.programCode,
          programName: dept.programName,
          academicYear: year,
          division: div,
          primaryTeacherId: facultyUserId,
          primaryTeacherName: facultyFullName,
          primaryTeacherEmail: facultyEmail,
          createdAt: now,
          updatedAt: now,
        });

        teachers.push({
          id: facultyUserId,
          name: facultyFullName,
          email: facultyEmail,
          role: "FACULTY_MEMBER",
          department: dept.name,
          assignedClassId: classId,
          assignedAcademicYear: year,
          assignedDivision: div,
          assignedProgram: dept.programName,
        });
      }
    }
  }

  return { classes, teachers };
}

/**
 * Generates the complete active staff roster of 61 accounts:
 * - 1 Institution Administrator
 * - 6 Department Heads (HODs)
 * - 48 Faculty Members
 * - 6 Mentors
 */
export function generateFullStaffRoster(
  institutionId = "inst-mitadt-pune",
  domain = "mitadt.edu.in"
) {
  const { teachers: facultyMembers } = generateInstitutionClasses(institutionId, domain);

  // 1. Institution Administrator
  const adminAccount = {
    institutionId,
    name: "Campus Administrator",
    email: `admin@${domain}`,
    role: "INSTITUTION_ADMIN" as const,
    department: "Administration",
    assignedClassId: undefined,
    assignedDivision: undefined,
    assignedAcademicYear: undefined,
    assignedProgram: undefined,
    status: "ACTIVE" as const,
  };

  // 2. 6 Department Heads
  const hodAccounts = CONFIGURED_DEPARTMENTS.map((dept) => ({
    institutionId,
    name: dept.hodName,
    email: dept.hodEmail,
    role: "DEPARTMENT_HEAD" as const,
    department: dept.name,
    assignedClassId: undefined,
    assignedDivision: undefined,
    assignedAcademicYear: undefined,
    assignedProgram: dept.programName,
    status: "ACTIVE" as const,
  }));

  // 3. 6 Mentors
  const mentorAccounts = CONFIGURED_DEPARTMENTS.map((dept) => ({
    institutionId,
    name: dept.mentorName,
    email: dept.mentorEmail,
    role: "FACULTY_MENTOR" as const,
    department: dept.name,
    assignedClassId: undefined,
    assignedDivision: undefined,
    assignedAcademicYear: undefined,
    assignedProgram: dept.programName,
    status: "ACTIVE" as const,
  }));

  // 4. 48 Faculty Members
  const facultyAccounts = facultyMembers.map((t) => ({
    institutionId,
    name: t.name,
    email: t.email,
    role: "FACULTY_MEMBER" as const,
    department: t.department,
    assignedClassId: t.assignedClassId,
    assignedDivision: t.assignedDivision,
    assignedAcademicYear: t.assignedAcademicYear,
    assignedProgram: t.assignedProgram,
    status: "ACTIVE" as const,
  }));

  const allStaff = [
    adminAccount,
    ...hodAccounts,
    ...facultyAccounts,
    ...mentorAccounts,
  ];

  return {
    admin: adminAccount,
    hods: hodAccounts,
    mentors: mentorAccounts,
    faculty: facultyAccounts,
    allStaff,
    totalCount: allStaff.length, // exactly 61
  };
}
