/**
 * EDU-INSIGHT — Indian CBCS Academic Terms Specification
 *
 * Implements standard Indian university semester terminology:
 * - Odd Semester: Semesters 1, 3, 5, 7 (Typically July - December)
 * - Even Semester: Semesters 2, 4, 6, 8 (Typically January - June)
 * Supports varied programme durations:
 * - 4-Year B.Tech / B.Des: Semesters 1 through 8
 * - 3-Year BBA / BCA / B.Sc: Semesters 1 through 6
 * - 2-Year M.Tech / MBA: Semesters 1 through 4
 */

export interface AcademicTermDefinition {
  id: string; // Internal stable identifier, e.g., "AY2024_25_ODD"
  code: string; // Standard shortcode, e.g., "AY24-25-ODD"
  name: string; // Full display name, e.g., "AY 2024-25 Odd Semester (Sem 1, 3, 5, 7)"
  shortName: string; // Short UI display, e.g., "Odd Semester (AY 2024-25)"
  academicYear: string; // "2024-25"
  termType: "ODD" | "EVEN";
  applicableSemesters: number[]; // [1, 3, 5, 7] or [2, 4, 6, 8]
  isCurrent: boolean;
  status: "ACTIVE" | "UPCOMING" | "ARCHIVED";
}

export const INSTITUTION_ACADEMIC_TERMS: AcademicTermDefinition[] = [
  {
    id: "AY2024_25_ODD",
    code: "AY24-25-ODD",
    name: "AY 2024-25 Odd Semester (Semesters 1, 3, 5, 7)",
    shortName: "Odd Semester — AY 2024-25 (Active)",
    academicYear: "2024-25",
    termType: "ODD",
    applicableSemesters: [1, 3, 5, 7],
    isCurrent: true,
    status: "ACTIVE",
  },
  {
    id: "AY2024_25_EVEN",
    code: "AY24-25-EVEN",
    name: "AY 2024-25 Even Semester (Semesters 2, 4, 6, 8)",
    shortName: "Even Semester — AY 2024-25 (Upcoming)",
    academicYear: "2024-25",
    termType: "EVEN",
    applicableSemesters: [2, 4, 6, 8],
    isCurrent: false,
    status: "UPCOMING",
  },
  {
    id: "AY2023_24_EVEN",
    code: "AY23-24-EVEN",
    name: "AY 2023-24 Even Semester (Historical — Semesters 2, 4, 6, 8)",
    shortName: "Even Semester — AY 2023-24 (Archived)",
    academicYear: "2023-24",
    termType: "EVEN",
    applicableSemesters: [2, 4, 6, 8],
    isCurrent: false,
    status: "ARCHIVED",
  },
  {
    id: "AY2023_24_ODD",
    code: "AY23-24-ODD",
    name: "AY 2023-24 Odd Semester (Historical — Semesters 1, 3, 5, 7)",
    shortName: "Odd Semester — AY 2023-24 (Archived)",
    academicYear: "2023-24",
    termType: "ODD",
    applicableSemesters: [1, 3, 5, 7],
    isCurrent: false,
    status: "ARCHIVED",
  },
];

export const DEFAULT_ACTIVE_TERM_ID = "AY2024_25_ODD";

/**
 * Resolves a term by id, code, or name (case-insensitive)
 */
export function resolveAcademicTerm(termQuery?: string | null): AcademicTermDefinition {
  if (!termQuery || termQuery.trim() === "") {
    return INSTITUTION_ACADEMIC_TERMS[0];
  }
  const clean = termQuery.trim().toLowerCase();
  
  // Exact or partial ID / Code / Name match
  const found = INSTITUTION_ACADEMIC_TERMS.find(
    (t) =>
      t.id.toLowerCase() === clean ||
      t.code.toLowerCase() === clean ||
      t.name.toLowerCase() === clean ||
      t.shortName.toLowerCase() === clean
  );
  if (found) return found;

  // Keyword-based resolution (e.g. "odd", "even", "fall", "spring")
  if (clean.includes("even") || clean.includes("spring")) {
    if (clean.includes("2023") || clean.includes("23")) {
      return INSTITUTION_ACADEMIC_TERMS[2]; // AY2023_24_EVEN
    }
    return INSTITUTION_ACADEMIC_TERMS[1]; // AY2024_25_EVEN
  }

  if (clean.includes("odd") || clean.includes("fall")) {
    if (clean.includes("2023") || clean.includes("23")) {
      return INSTITUTION_ACADEMIC_TERMS[3]; // AY2023_24_ODD
    }
    return INSTITUTION_ACADEMIC_TERMS[0]; // AY2024_25_ODD
  }

  return INSTITUTION_ACADEMIC_TERMS[0];
}

/**
 * Checks whether a given student's semester or course record matches an academic term
 */
export function isStudentInTerm(semester: number, termDef: AcademicTermDefinition): boolean {
  if (!semester || semester < 1) return false;
  return termDef.applicableSemesters.includes(semester);
}

/**
 * Returns total semesters for a given degree programme:
 * - 4-Year B.Tech / B.Des -> 8 semesters
 * - 3-Year BCA / B.Sc / BBA / B.Com -> 6 semesters
 * - 2-Year M.Tech / MBA / M.Sc / M.Des -> 4 semesters
 */
export function getProgramTotalSemesters(program?: string | null): number {
  if (!program) return 8;
  const clean = program.toLowerCase();
  if (
    clean.includes("m.tech") ||
    clean.includes("mtech") ||
    clean.includes("mba") ||
    clean.includes("m.sc") ||
    clean.includes("msc") ||
    clean.includes("m.des") ||
    clean.includes("master")
  ) {
    return 4;
  }
  if (
    clean.includes("bca") ||
    clean.includes("b.sc") ||
    clean.includes("bsc") ||
    clean.includes("bba") ||
    clean.includes("b.com")
  ) {
    return 6;
  }
  return 8;
}

/**
 * Validates semester progression against programme duration bounds.
 */
export function validateSemesterForProgram(
  semester: number,
  program?: string | null
): { isValid: boolean; maxSemesters: number; error?: string } {
  const maxSemesters = getProgramTotalSemesters(program);
  if (typeof semester !== "number" || isNaN(semester) || semester < 1) {
    return { isValid: false, maxSemesters, error: "Semester number must be at least 1." };
  }
  if (semester > maxSemesters) {
    return {
      isValid: false,
      maxSemesters,
      error: `Semester ${semester} exceeds maximum allowed semesters (${maxSemesters}) for programme '${program || "B.Tech"}'.`,
    };
  }
  return { isValid: true, maxSemesters };
}

/**
 * Returns human-readable semester label tailored for programme duration
 */
export function formatSemesterLabel(semester: number, totalSemesters = 8): string {
  const isOdd = semester % 2 !== 0;
  const parityText = isOdd ? "Odd Semester" : "Even Semester";
  return `Semester ${semester} (${parityText} of ${totalSemesters})`;
}
