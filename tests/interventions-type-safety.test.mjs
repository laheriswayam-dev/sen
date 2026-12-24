/**
 * EDU-INSIGHT — Focused Type Safety and Null-Safety Test Suite
 * File: tests/interventions-type-safety.test.mjs
 * 
 * Verifies that intervention type formatting:
 * 1. Correctly formats valid interventionType
 * 2. Correctly falls back to legacy type field
 * 3. Handles null interventionType safely
 * 4. Handles undefined interventionType safely
 * 5. Handles both fields missing (or missing item) by defaulting to "GENERAL_ADVISING"
 * 6. Never throws under any malformed or unexpected input
 */

import assert from "node:assert/strict";
import { formatSafeInterventionType } from "../src/lib/utils/safe-display.ts";

console.log("================================================================================");
console.log("EDU-INSIGHT — INTERVENTION TYPE SAFETY & REGRESSION TEST SUITE");
console.log("Timestamp:", new Date().toISOString());
console.log("================================================================================\n");

let testsRun = 0;
let testsPassed = 0;

function runTest(name, fn) {
  testsRun++;
  try {
    fn();
    testsPassed++;
    console.log(`  ✓ [PASS] ${name}`);
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

// 1. Valid interventionType
runTest("Scenario 1A: Valid canonical interventionType with underscores", () => {
  const result = formatSafeInterventionType({ interventionType: "ACADEMIC_SUPPORT" });
  assert.equal(result, "ACADEMIC SUPPORT");
});

runTest("Scenario 1B: Valid canonical interventionType without underscores", () => {
  const result = formatSafeInterventionType({ interventionType: "MENTORING" });
  assert.equal(result, "MENTORING");
});

runTest("Scenario 1C: Canonical interventionType takes precedence over legacy type", () => {
  const result = formatSafeInterventionType({
    interventionType: "ACADEMIC_SUPPORT",
    type: "LEGACY_FALLBACK",
  });
  assert.equal(result, "ACADEMIC SUPPORT");
});

// 2. Legacy type field
runTest("Scenario 2A: Legacy type field used when interventionType is absent", () => {
  const result = formatSafeInterventionType({ type: "COUNSELING_SESSION" });
  assert.equal(result, "COUNSELING SESSION");
});

runTest("Scenario 2B: Legacy type field used when interventionType is empty string", () => {
  const result = formatSafeInterventionType({ interventionType: "", type: "PEER_TUTORING" });
  assert.equal(result, "PEER TUTORING");
});

runTest("Scenario 2C: Legacy type field with whitespace trimmed", () => {
  const result = formatSafeInterventionType({ interventionType: "   ", type: "STUDY_SKILLS" });
  assert.equal(result, "STUDY SKILLS");
});

// 3. Null interventionType
runTest("Scenario 3A: Null interventionType with valid legacy type", () => {
  const result = formatSafeInterventionType({ interventionType: null, type: "FINANCIAL_ADVICE" });
  assert.equal(result, "FINANCIAL ADVICE");
});

runTest("Scenario 3B: Null interventionType with null legacy type", () => {
  const result = formatSafeInterventionType({ interventionType: null, type: null });
  assert.equal(result, "GENERAL ADVISING");
});

runTest("Scenario 3C: Null interventionType with no legacy type property", () => {
  const result = formatSafeInterventionType({ interventionType: null });
  assert.equal(result, "GENERAL ADVISING");
});

// 4. Undefined interventionType
runTest("Scenario 4A: Undefined interventionType with valid legacy type", () => {
  const result = formatSafeInterventionType({ interventionType: undefined, type: "ATTENDANCE_REVIEW" });
  assert.equal(result, "ATTENDANCE REVIEW");
});

runTest("Scenario 4B: Undefined interventionType with undefined legacy type", () => {
  const result = formatSafeInterventionType({ interventionType: undefined, type: undefined });
  assert.equal(result, "GENERAL ADVISING");
});

runTest("Scenario 4C: Undefined interventionType with no legacy type property", () => {
  const result = formatSafeInterventionType({ interventionType: undefined });
  assert.equal(result, "GENERAL ADVISING");
});

// 5. Both fields missing / edge cases
runTest("Scenario 5A: Empty object {}", () => {
  const result = formatSafeInterventionType({});
  assert.equal(result, "GENERAL ADVISING");
});

runTest("Scenario 5B: Object with unrelated properties", () => {
  const result = formatSafeInterventionType({ studentId: "CS-2024-001", priority: "HIGH" });
  assert.equal(result, "GENERAL ADVISING");
});

runTest("Scenario 5C: null item passed", () => {
  const result = formatSafeInterventionType(null);
  assert.equal(result, "GENERAL ADVISING");
});

runTest("Scenario 5D: undefined item passed", () => {
  const result = formatSafeInterventionType(undefined);
  assert.equal(result, "GENERAL ADVISING");
});

runTest("Scenario 5E: Malformed inputs (numbers, booleans, arrays) - never throws", () => {
  assert.doesNotThrow(() => formatSafeInterventionType(12345));
  assert.doesNotThrow(() => formatSafeInterventionType(true));
  assert.doesNotThrow(() => formatSafeInterventionType([]));
  assert.doesNotThrow(() => formatSafeInterventionType("random-string"));
  assert.equal(formatSafeInterventionType([]), "GENERAL ADVISING");
});

console.log("\n--------------------------------------------------------------------------------");
console.log(`Test Results: ${testsPassed}/${testsRun} passed (${Math.round((testsPassed / testsRun) * 100)}%)`);
console.log("--------------------------------------------------------------------------------\n");

if (testsPassed === testsRun) {
  console.log("✓ ALL INTERVENTION TYPE SAFETY TESTS PASSED SUCCESSFULLY");
} else {
  console.error("✗ SOME TESTS FAILED");
  process.exit(1);
}
