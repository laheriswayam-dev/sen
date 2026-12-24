/**
 * EDU-INSIGHT DOM E2E Acceptance Test Suite Runner
 * Executes Tests 1 through 5 sequentially and outputs a unified acceptance summary.
 */

import { execFileSync } from "child_process";
import path from "path";

const TESTS = [
  { id: "Test 1", name: "Create faculty account and log in", file: "e2e/test1-faculty-lifecycle.mjs" },
  { id: "Test 2", name: "Verify class-teacher isolation across UI and APIs", file: "e2e/test2-class-teacher-isolation.mjs" },
  { id: "Test 3", name: "Verify HOD department restrictions", file: "e2e/test3-hod-department-restrictions.mjs" },
  { id: "Test 4", name: "Test Gemini guidance for a selected student", file: "e2e/test4-gemini-guidance.mjs" },
  { id: "Test 5", name: "Verify missing-data handling and demo isolation", file: "e2e/test5-missing-data-demo-isolation.mjs" },
];

console.log("================================================================================");
console.log("EDU-INSIGHT — DOM-BASED ACCEPTANCE TEST SUITE (TESTS 1 - 5)");
console.log("================================================================================\n");

const results = [];
let overallPass = true;

for (const t of TESTS) {
  console.log(`>>> RUNNING: ${t.id} — ${t.name}`);
  const startTime = Date.now();
  try {
    const stdout = execFileSync("node", [t.file], {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: "pipe",
    });
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`✓ ${t.id} PASSED (${duration}s)\n`);
    results.push({ ...t, status: "PASS", duration: `${duration}s` });
  } catch (err) {
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.error(`✗ ${t.id} FAILED (${duration}s)\n`);
    if (err.stdout) console.log(err.stdout);
    if (err.stderr) console.error(err.stderr);
    results.push({ ...t, status: "FAIL", duration: `${duration}s`, error: err.message });
    overallPass = false;
  }
}

console.log("================================================================================");
console.log("DOM ACCEPTANCE TEST SUITE SUMMARY");
console.log("================================================================================");
console.table(results.map(r => ({ "Test ID": r.id, "Title": r.name, "Status": r.status, "Duration": r.duration })));

if (overallPass) {
  console.log("ALL 5 ACCEPTANCE TESTS COMPLETED WITH STATUS: PASS\n");
  process.exit(0);
} else {
  console.error("ACCEPTANCE TEST SUITE FAILED: ONE OR MORE TESTS FAILED\n");
  process.exit(1);
}

