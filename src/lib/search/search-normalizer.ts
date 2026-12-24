/**
 * EDU-INSIGHT — Shared Search Normalization, Canonical Identity & Department Resolution Utility
 *
 * Provides:
 * 1. Unicode NFKC + diacritic-safe search text normalization and tokenization
 * 2. PRN & institutional email canonical comparison normalization (preserving original stored values)
 * 3. Deterministic 6-department canonical resolution (strictly excluding "School of Computing")
 * 4. Multi-token student search matching (Full name, First/Middle/Last name, PRN, Email, Class/Division, Department)
 * 5. Multi-token staff/faculty search matching for FacultyAutocomplete
 */

export type CanonicalDepartmentCode = "CSE" | "IT" | "ENTC" | "MECH" | "CIVIL" | "AS" | "BBA";

export interface CanonicalDepartmentMeta {
  code: CanonicalDepartmentCode;
  name: string;
  shortLabel: string;
  programName: string;
  classPrefix: string;
}

/**
 * The authoritative academic departments of MIT-ADT University in EDU-INSIGHT.
 * "School of Computing" is strictly retired as a selectable or countable department;
 * CSE and IT are preserved as independent canonical departments.
 * BBA (Business Administration) is supported for multi-faculty academic architecture.
 */
export const CANONICAL_ACADEMIC_DEPARTMENTS: readonly CanonicalDepartmentMeta[] = [
  {
    code: "CSE",
    name: "Computer Science & Engineering",
    shortLabel: "Computer Science & Eng. (CSE)",
    programName: "B.Tech Computer Science & Engineering",
    classPrefix: "cse",
  },
  {
    code: "IT",
    name: "Information Technology",
    shortLabel: "Information Technology (IT)",
    programName: "B.Tech Information Technology",
    classPrefix: "it",
  },
  {
    code: "ENTC",
    name: "Electronics & Telecommunication",
    shortLabel: "Electronics & Telecomm. (ENTC)",
    programName: "B.Tech Electronics & Telecommunication",
    classPrefix: "ece",
  },
  {
    code: "MECH",
    name: "Mechanical Engineering",
    shortLabel: "Mechanical Engineering (MECH)",
    programName: "B.Tech Mechanical Engineering",
    classPrefix: "mech",
  },
  {
    code: "CIVIL",
    name: "Civil Engineering",
    shortLabel: "Civil Engineering (CIVIL)",
    programName: "B.Tech Civil Engineering",
    classPrefix: "civil",
  },
  {
    code: "AS",
    name: "Applied Sciences",
    shortLabel: "Applied Sciences (AS)",
    programName: "B.Tech Foundation & Applied Sciences",
    classPrefix: "as",
  },
  {
    code: "BBA",
    name: "Business Administration",
    shortLabel: "Business Administration (BBA)",
    programName: "Bachelor of Business Administration",
    classPrefix: "bba",
  },
] as const;

export const CANONICAL_DEPARTMENT_NAMES = CANONICAL_ACADEMIC_DEPARTMENTS.map((d) => d.name);
export const CANONICAL_DEPARTMENT_CODES = CANONICAL_ACADEMIC_DEPARTMENTS.map((d) => d.code);

/**
 * Normalizes text for search and comparison without mutating stored database values:
 * - Unicode NFKC normalization
 * - Diacritic stripping via NFD decomposition
 * - Lowercase conversion
 * - Safe punctuation/whitespace normalization
 */
export function normalizeSearchText(input: unknown): string {
  if (input === null || input === undefined) return "";
  return String(input)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=_`~()'"[\]\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits a search query into normalized tokens.
 * Supports multi-word queries like "Rohan Patil", "Aarav Rajesh Patil", "CSE TY 1".
 */
export function normalizeSearchTokens(input: unknown): string[] {
  const cleaned = normalizeSearchText(input);
  if (!cleaned) return [];
  return cleaned.split(" ").filter(Boolean);
}

/**
 * Normalizes a PRN / Student ID for comparison and duplicate detection while
 * preserving the original stored PRN in the database record.
 */
export function normalizePrnForComparison(prn: unknown): string {
  if (prn === null || prn === undefined) return "";
  return String(prn)
    .normalize("NFKC")
    .trim()
    .replace(/[\s\-_./]+/g, "")
    .toUpperCase();
}

/**
 * Normalizes an institutional email address for comparison and uniqueness validation.
 */
export function normalizeEmailForComparison(email: unknown): string {
  if (email === null || email === undefined) return "";
  return String(email)
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, "")
    .toLowerCase();
}

/**
 * Deterministically resolves any department string, program, classId, PRN, or email
 * to one of the 6 canonical department codes ("CSE" | "IT" | "ENTC" | "MECH" | "CIVIL" | "AS")
 * or null if unmapped.
 *
 * Prevents substring fan-out bugs:
 * - "Electronics & Communication" NEVER matches "CSE"
 * - "Computer Science & Engineering" NEVER matches "Applied Sciences"
 * - Legacy "School of Computing" records are disambiguated to "IT" or "CSE" using classId/program/PRN/email
 */
export function resolveCanonicalDepartmentCode(
  department?: string | null,
  program?: string | null,
  classId?: string | null,
  studentIdOrPrn?: string | null,
  email?: string | null
): CanonicalDepartmentCode | null {
  const d = normalizeSearchText(department);
  const p = normalizeSearchText(program);
  const c = String(classId || "").trim().toLowerCase();
  const prn = normalizePrnForComparison(studentIdOrPrn);
  const em = normalizeEmailForComparison(email);

  if (d === "administration" || d === "all" || d === "all departments") {
    return null;
  }

  // 1. Check explicit classId markers first if department is umbrella "school of computing" or missing
  if (!d || d.includes("school of computing") || d === "soc") {
    if (
      c.includes("-it-") ||
      p.includes("information technology") ||
      p.includes("btit") ||
      p.includes("btda") ||
      p.includes("btsm") ||
      prn.includes("BTIT") ||
      em.includes(".it@") ||
      em.startsWith("hod.it") ||
      em.startsWith("mentor.it") ||
      em.startsWith("faculty.it")
    ) {
      return "IT";
    }
    if (
      c.includes("-cse-") ||
      p.includes("computer science") ||
      p.includes("btcs") ||
      em.includes(".cs@") ||
      em.includes(".cse") ||
      em.startsWith("hod.cse") ||
      em.startsWith("depthead.cs") ||
      em.startsWith("mentor.cse") ||
      em.startsWith("mentor.sharma") ||
      em.startsWith("faculty.cs")
    ) {
      return "CSE";
    }
    // Ambiguous legacy SOC record: do NOT silently default to CSE!
    // Return null so the calling system flags it for review.
    return null;
  }

  // 2. Exact & unambiguous canonical department matching (order prevents substring collisions)
  if (
    d === "it" ||
    d === "information technology" ||
    d === "information technology it" ||
    d === "b tech information technology" ||
    d.startsWith("information technology")
  ) {
    return "IT";
  }

  if (
    d === "entc" ||
    d === "ece" ||
    d === "etc" ||
    d.includes("electronics") ||
    d.includes("telecommunication") ||
    d.includes("communication")
  ) {
    return "ENTC";
  }

  if (d === "mech" || d.includes("mechanical")) {
    return "MECH";
  }

  if (d === "civil" || d === "civ" || d.includes("civil")) {
    return "CIVIL";
  }

  if (
    d === "as" ||
    d === "applied sciences" ||
    d === "applied science" ||
    d.includes("applied science") ||
    d.includes("foundation science")
  ) {
    return "AS";
  }

  if (
    d === "bba" ||
    d === "management" ||
    d === "business administration" ||
    d.includes("business administration") ||
    d.includes("management") ||
    p.includes("business administration") ||
    p.includes("bba")
  ) {
    return "BBA";
  }

  if (
    d === "cse" ||
    d === "cs" ||
    d === "computer science" ||
    d.includes("computer science") ||
    d.includes("ai data science") ||
    d.includes("artificial intelligence")
  ) {
    return "CSE";
  }

  // 3. Fallback to classId / program / PRN hints if department string was non-standard
  if (c.includes("-it-") || p.includes("information technology")) return "IT";
  if (c.includes("-cse-") || p.includes("computer science")) return "CSE";
  if (c.includes("-bba-") || p.includes("bba") || p.includes("business administration")) return "BBA";
  if (c.includes("-ece-") || c.includes("-entc-") || p.includes("electronics")) return "ENTC";
  if (c.includes("-mech-") || p.includes("mechanical")) return "MECH";
  if (c.includes("-civil-") || p.includes("civil")) return "CIVIL";
  if (c.includes("-as-") || p.includes("applied science") || p.includes("foundation science")) return "AS";

  return null;
}

/**
 * Resolves any department input to its canonical display name (one of the 6 academic departments).
 * Never returns "School of Computing".
 */
export function resolveCanonicalDepartmentName(
  department?: string | null,
  program?: string | null,
  classId?: string | null,
  studentIdOrPrn?: string | null,
  email?: string | null
): string {
  if (department && department.trim().toLowerCase() === "administration") {
    return "Administration";
  }
  const code = resolveCanonicalDepartmentCode(department, program, classId, studentIdOrPrn, email);
  if (!code) {
    const rawLower = String(department || "").trim().toLowerCase();
    if (rawLower.includes("school of computing") || rawLower === "soc") {
      return "Unresolved SOC (Review Required)";
    }
    return department ? department.trim() : "Unresolved SOC (Review Required)";
  }
  const found = CANONICAL_ACADEMIC_DEPARTMENTS.find((d) => d.code === code);
  return found ? found.name : "Unresolved SOC (Review Required)";
}

/**
 * Checks whether two department strings resolve to the same canonical department.
 */
export function isCanonicalDepartmentMatch(
  deptA?: string | null,
  deptB?: string | null,
  contextA?: { program?: string | null; classId?: string | null; studentId?: string | null; email?: string | null }
): boolean {
  if (!deptB || deptB === "ALL" || deptB === "All Departments") return true;
  if (!deptA) return false;
  const codeA = resolveCanonicalDepartmentCode(
    deptA,
    contextA?.program,
    contextA?.classId,
    contextA?.studentId,
    contextA?.email
  );
  const codeB = resolveCanonicalDepartmentCode(deptB);
  if (codeA && codeB) {
    return codeA === codeB;
  }
  return normalizeSearchText(deptA) === normalizeSearchText(deptB);
}

/**
 * Returns the database department strings stored in Supabase that correspond to a canonical department code.
 */
export function getDatabaseDepartmentAliases(departmentInput?: string | null): string[] {
  const code = resolveCanonicalDepartmentCode(departmentInput);
  switch (code) {
    case "CSE":
      return ["Computer Science & Engineering", "CSE", "Computer Science"];
    case "IT":
      return ["Information Technology", "IT"];
    case "ENTC":
      return ["Electronics & Communication", "Electronics & Telecommunication", "ENTC", "ECE"];
    case "MECH":
      return ["Mechanical Engineering", "MECH"];
    case "CIVIL":
      return ["Civil Engineering", "CIVIL"];
    case "AS":
      return ["Applied Sciences", "AS", "First Year Engineering & Applied Sciences"];
    case "BBA":
      return ["Business Administration", "BBA", "Management", "School of Management"];
    default:
      return departmentInput ? [departmentInput.trim()] : [];
  }
}

/**
 * Evaluates whether a student record matches a search query across all searchable attributes:
 * - Full name, First name, Middle name, Last name / Surname
 * - PRN / Student ID (normalized & raw)
 * - Institutional email
 * - Class / division / cohort
 * - Canonical department code & name
 *
 * Returns a numeric relevance score (> 0 means match, 0 means no match).
 */
export function scoreStudentSearchMatch(student: any, rawQuery: unknown): number {
  const queryNorm = normalizeSearchText(rawQuery);
  if (!queryNorm) return 1;

  const queryPrn = normalizePrnForComparison(rawQuery).toLowerCase();
  const tokens = normalizeSearchTokens(rawQuery);
  if (tokens.length === 0) return 1;

  const firstName = String(student.firstName ?? student.first_name ?? "").trim();
  const lastName = String(student.lastName ?? student.last_name ?? "").trim();
  const fullName = String(student.name || `${firstName} ${lastName}`).trim();
  const studentId = String(student.studentId ?? student.student_id ?? "").trim();
  const email = String(student.email ?? "").trim();
  const rawDept = String(student.department ?? "").trim();
  const program = String(student.program ?? "").trim();
  const classId = String(student.classId ?? student.class_id ?? "").trim();
  const academicYear = String(student.academicYear ?? student.academic_year ?? "").trim();
  const division = String(student.division ?? "").trim();
  const cohort = String(student.cohort ?? "").trim();

  const canonCode = resolveCanonicalDepartmentCode(rawDept, program, classId, studentId, email) || "";
  const canonName = resolveCanonicalDepartmentName(rawDept, program, classId, studentId, email);

  const normFullName = normalizeSearchText(fullName);
  const normFirst = normalizeSearchText(firstName);
  const normLast = normalizeSearchText(lastName);
  const normPrn = normalizePrnForComparison(studentId).toLowerCase();
  const normEmail = normalizeEmailForComparison(email);
  const normClass = normalizeSearchText(`${classId} ${ canonCode } ${academicYear} ${division} ${academicYear}-${division} ${canonCode}-${academicYear}-${division}`);
  const normDept = normalizeSearchText(`${canonCode} ${canonName} ${rawDept}`);
  const normCohort = normalizeSearchText(cohort);

  // Fast exact checks for highest relevance ranking
  if (normPrn === queryPrn && queryPrn.length >= 3) return 100;
  if (normFullName === queryNorm) return 95;
  if (normEmail === queryNorm) return 90;
  if (normPrn.startsWith(queryPrn) && queryPrn.length >= 3) return 85;
  if (normFullName.startsWith(queryNorm)) return 80;

  // Build composite searchable haystack for multi-token verification
  const searchableFields = [
    normFullName,
    normFirst,
    normLast,
    normPrn,
     normalizeSearchText(studentId),
    normEmail,
    normClass,
    normDept,
    normCohort,
  ];

  // Every query token must match at least one searchable field (or normalized PRN) for Tier-1 (score >= 50)
  let allTokensMatched = true;
  for (const token of tokens) {
    const tokenClean = token.replace(/[\s\-_]+/g, "");
    const matchedToken =
      searchableFields.some((field) => field.includes(token)) ||
      (tokenClean.length >= 2 && normPrn.includes(tokenClean));
    if (!matchedToken) {
      allTokensMatched = false;
      break;
    }
  }

  if (allTokensMatched) {
    // Compute relevance score based on where tokens matched (Tier 1: 50..100)
    let score = 50;
    if (normFullName.includes(queryNorm)) score += 25;
    if (normFirst.startsWith(tokens[0])) score += 15;
    if (normLast.startsWith(tokens[tokens.length - 1])) score += 10;
    if (normPrn.includes(queryPrn)) score += 15;
    return score;
  }

  // Full-name searches strictly require ALL query tokens to match the same student.
  // Never return unrelated students who only match an individual token as a full match.
  return 0;
}

export function matchesStudentSearch(student: any, rawQuery: unknown): boolean {
  return scoreStudentSearchMatch(student, rawQuery) > 0;
}

export interface PartialTokenSuggestion {
  studentId: string;
  name: string;
  department: string;
  matchedToken: string;
  isPartialMatch: true;
}

/**
 * When a multi-token query produces 0 full-name matches, surfaces clearly labeled
 * individual-token suggestions (e.g. students who match "Rohan" or students who match "Patil")
 * without mixing them into full-name results.
 */
export function findPartialTokenSuggestions(
  studentsList: any[],
  rawQuery: unknown,
  limit = 5
): PartialTokenSuggestion[] {
  const tokens = normalizeSearchTokens(rawQuery);
  if (tokens.length < 2) return [];

  const results: PartialTokenSuggestion[] = [];
  const seenIds = new Set<string>();

  for (const token of tokens) {
    if (token.length < 3) continue;
    for (const stu of studentsList) {
      const id = String(stu.studentId || stu.id || "");
      if (seenIds.has(id)) continue;
      const fn = normalizeSearchText(stu.firstName || stu.first_name);
      const ln = normalizeSearchText(stu.lastName || stu.last_name);
      if (fn.includes(token) || ln.includes(token)) {
        seenIds.add(id);
        const firstName = String(stu.firstName || stu.first_name || "");
        const lastName = String(stu.lastName || stu.last_name || "");
        results.push({
          studentId: id,
          name: `${firstName} ${lastName}`.trim(),
          department: stu.department || "MIT-ADT",
          matchedToken: token,
          isPartialMatch: true,
        });
        if (results.length >= limit) return results;
      }
    }
  }

  return results;
}

/**
 * Evaluates whether a staff/faculty record matches a search query for FacultyAutocomplete.
 */
export function scoreStaffSearchMatch(staff: any, rawQuery: unknown): number {
  const queryNorm = normalizeSearchText(rawQuery);
  if (!queryNorm) return 1;

  const tokens = normalizeSearchTokens(rawQuery);
  if (tokens.length === 0) return 1;

  const name = String(staff.name ?? "").trim();
  const email = String(staff.email ?? "").trim();
  const role = String(staff.role ?? "").trim();
  const rawDept = String(staff.department ?? "").trim();
  const classId = String(staff.assignedClassId ?? staff.assigned_class_id ?? "").trim();
  const year = String(staff.assignedAcademicYear ?? staff.assigned_academic_year ?? "").trim();
  const div = String(staff.assignedDivision ?? staff.assigned_division ?? "").trim();
  const program = String(staff.assignedProgram ?? staff.assigned_program ?? "").trim();

  const canonCode = resolveCanonicalDepartmentCode(rawDept, program, classId, undefined, email) || "";
  const canonName = resolveCanonicalDepartmentName(rawDept, program, classId, undefined, email);

  const normName = normalizeSearchText(name);
  const normEmail = normalizeEmailForComparison(email);
  const normDept = normalizeSearchText(`${canonCode} ${canonName}`);
  const normScope = normalizeSearchText(`${role} ${classId} ${year} ${div} ${year}-${div}`);

  if (normEmail === queryNorm) return 100;
  if (normName === queryNorm) return 95;
  if (normEmail.startsWith(queryNorm)) return 88;
  if (normName.startsWith(queryNorm)) return 85;

  const fields = [normName, normEmail, normDept, normScope];
  for (const token of tokens) {
    if (!fields.some((f) => f.includes(token))) {
      return 0;
    }
  }

  let score = 50;
  if (normName.includes(queryNorm)) score += 20;
  if (normEmail.includes(queryNorm)) score += 15;
  return score;
}
