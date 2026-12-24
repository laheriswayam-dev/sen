/**
 * EDU-INSIGHT — CGPA Scale Conversion & Rounding Utilities
 * Converts legacy 4.0 GPA scale to Indian standard 10.0 CGPA scale with decimal-safe half-up rounding.
 */

/**
 * Converts a 4.0 scale GPA value to a 10.0 scale Indian CGPA value.
 *
 * Method:
 * 1. Expresses the 4.0 GPA in integer centi-units (e.g., 2.63 -> 263 centi-units).
 * 2. Multiplies by 25 and divides by 10 to obtain the exact deci-scale value without binary IEEE-754 precision loss:
 *    - 2.63 -> 263 * 25 / 10 = 657.5 centi-units.
 * 3. Applies standard half-up rounding (Math.round(657.5) -> 658 centi-units).
 * 4. Divides by 100 to yield 6.58.
 *
 * Examples:
 * - 2.63 * 2.5 = 6.575 -> 6.58
 * - 2.35 * 2.5 = 5.875 -> 5.88
 * - 3.35 * 2.5 = 8.375 -> 8.38
 * - 1.55 * 2.5 = 3.875 -> 3.88
 * - 4.00 * 2.5 = 10.00 -> 10.00
 * - 0.00 * 2.5 = 0.00  -> 0.00
 */
export function convertGpa4To10(gpa4: number | null | undefined): number | null {
  if (gpa4 === null || gpa4 === undefined || typeof gpa4 !== "number" || isNaN(gpa4)) {
    return null;
  }

  // Clamp within 4.0 scale boundaries
  const clamped = Math.max(0.0, Math.min(4.0, gpa4));

  // Integer centi-unit scaling: (Math.round(clamped * 100) * 25) / 10
  const centiUnits = Math.round(clamped * 100);
  const scaledDeci = (centiUnits * 25) / 10;
  const roundedCenti = Math.round(scaledDeci);

  return Number((roundedCenti / 100).toFixed(2));
}

/**
 * Validates whether a numeric CGPA is valid on the 10.0 Indian scale.
 */
export function isValid10PointCgpa(cgpa: number | null | undefined): boolean {
  if (cgpa === null || cgpa === undefined || typeof cgpa !== "number" || isNaN(cgpa)) {
    return false;
  }
  return cgpa >= 0.0 && cgpa <= 10.0;
}

/**
 * Converts a 10.0 scale Indian CGPA value back to a 4.0 scale GPA value.
 */
export function convertGpa10To4(cgpa10: number | null | undefined): number | null {
  if (cgpa10 === null || cgpa10 === undefined || typeof cgpa10 !== "number" || isNaN(cgpa10)) {
    return null;
  }
  const clamped = Math.max(0.0, Math.min(10.0, cgpa10));
  const rawGpa = clamped / 2.5;
  return Number(rawGpa.toFixed(2));
}

/**
 * Decimal half-up rounder for precision safety.
 */
export function roundToTwoDecimals(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}
