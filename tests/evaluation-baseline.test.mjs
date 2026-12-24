/**
 * EDU-INSIGHT 2.0 — Research Evaluation Baseline Automated Test Suite
 *
 * Test Harness: tests/evaluation-baseline.test.mjs
 * Classification: Offline Verification & Performance Benchmarking
 *
 * SUITE OVERVIEW:
 * 1. Suite 1: Synthetic Fixture Validation (75 Synthetic Profiles, 100% Fixture Pass Rate)
 * 2. Suite 2: Core Independent Rule Evaluation & Pending-State Semantics (Sections A & B)
 * 3. Suite 3: Deterministic Repeatability Verification (100 Repeated Cycles, 0.00% Drift)
 * 4. Suite 4: Multi-Run Synthetic Cohort Performance Benchmark (N = 6,228; Median & p95)
 * 5. Suite 5: Production Architectural Isolation Audit (0 Production Imports)
 */

import fs from "fs";
import path from "path";
import os from "os";
import assert from "assert";

import {
  evaluateStudentBaseline,
  evaluateBaselineCohort,
  isValidBacklogs,
  isValidGpa,
} from "../src/lib/ai-evaluation/evaluation-baseline.ts";

async function runTestSuite() {
  console.log("================================================================================");
  console.log("EDU-INSIGHT 2.0 — PHASE 1 SEMANTIC HARDENING TEST SUITE");
  console.log("Environment:", os.type(), os.release(), `(${os.arch()})`, "| Node:", process.version);
  console.log("CPU:", os.cpus()[0]?.model || "Generic CPU");
  console.log("Timestamp:", new Date().toISOString());
  console.log("================================================================================\n");

  let suitesPassed = 0;
  let individualTestsRun = 0;
  let individualTestsPassed = 0;
  let assertionsVerified = 0;

  const staticTimestamp = "2026-11-02T12:00:00.000Z";

  // ----------------------------------------------------------------------------
  // SUITE 1: 75 SYNTHETIC FIXTURE VALIDATION
  // ----------------------------------------------------------------------------
  console.log(">>> SUITE 1: Synthetic Fixture Validation (Boundaries, Missing vs Invalid, Pending Semantics)...");

  const fixturesPath = path.resolve("tests/fixtures/synthetic-student-fixtures.json");
  const fixtures = JSON.parse(fs.readFileSync(fixturesPath, "utf8"));
  assert.strictEqual(fixtures.length, 75, "Expected exactly 75 synthetic test fixtures");

  let fixturePassCount = 0;

  for (let i = 0; i < fixtures.length; i++) {
    individualTestsRun++;
    const f = fixtures[i];
    const res = evaluateStudentBaseline(
      {
        studentRef: f.studentRef,
        currentSgpa: f.currentSgpa,
        currentCgpa: f.currentCgpa,
        activeBacklogsCount: f.activeBacklogsCount,
        department: f.department,
        semester: f.semester,
        academicYear: f.academicYear,
      },
      staticTimestamp
    );

    // Verify classification
    assert.strictEqual(
      res.classification,
      f.expectedClassification,
      `[${f.studentRef}] Classification mismatch for '${f.description}'. Expected ${f.expectedClassification}, got ${res.classification}`
    );
    assertionsVerified++;

    // Verify isAtRisk tripartite semantics: true for AT_RISK, false for NORMAL, null for ASSESSMENT_PENDING
    assert.strictEqual(
      res.isAtRisk,
      f.expectedIsAtRisk,
      `[${f.studentRef}] isAtRisk tripartite mismatch for '${f.description}'. Expected ${f.expectedIsAtRisk}, got ${res.isAtRisk}`
    );
    assertionsVerified++;

    // Explicit invariant: pending must NEVER evaluate to false (cannot be confused with confirmed normal)
    if (res.classification === "ASSESSMENT_PENDING") {
      assert.strictEqual(res.isAtRisk, null, `Pending assessment ${f.studentRef} must have isAtRisk === null`);
      assertionsVerified++;
    } else if (res.classification === "NORMAL") {
      assert.strictEqual(res.isAtRisk, false, `Normal assessment ${f.studentRef} must have isAtRisk === false`);
      assertionsVerified++;
    } else if (res.classification === "AT_RISK") {
      assert.strictEqual(res.isAtRisk, true, `At-risk assessment ${f.studentRef} must have isAtRisk === true`);
      assertionsVerified++;
    }

    // Verify triggered rules
    const actualRuleIds = res.triggeredRules.map((r) => r.ruleId).sort();
    const expectedRuleIds = [...f.expectedTriggeredRules].sort();
    assert.deepStrictEqual(
      actualRuleIds,
      expectedRuleIds,
      `[${f.studentRef}] Triggered rules mismatch for '${f.description}'. Expected ${JSON.stringify(
        expectedRuleIds
      )}, got ${JSON.stringify(actualRuleIds)}`
    );
    assertionsVerified++;

    // Verify Rule B descriptive wording contains "provisional research threshold"
    const ruleB = res.triggeredRules.find((r) => r.ruleId === "RULE_B_SUB_PASSING_SGPA");
    if (ruleB) {
      assert.ok(
        ruleB.description.includes("provisional research threshold"),
        `Rule B description must cite 'provisional research threshold', got: ${ruleB.description}`
      );
      assert.ok(
        !ruleB.description.includes("minimum passing benchmark"),
        `Rule B description must NOT cite 'minimum passing benchmark', got: ${ruleB.description}`
      );
      assertionsVerified += 2;
    }

    // Verify missing indicators (null/undefined)
    const actualMissing = [...res.dataSufficiency.missingIndicators].sort();
    const expectedMissing = [...(f.expectedMissingIndicators || [])].sort();
    assert.deepStrictEqual(
      actualMissing,
      expectedMissing,
      `[${f.studentRef}] Missing indicators mismatch for '${f.description}'. Expected ${JSON.stringify(
        expectedMissing
      )}, got ${JSON.stringify(actualMissing)}`
    );
    assertionsVerified++;

    // Verify invalid indicators (negative, non-integer, out-of-range, NaN)
    const actualInvalid = [...res.dataSufficiency.invalidIndicators].sort();
    const expectedInvalid = [...(f.expectedInvalidIndicators || [])].sort();
    assert.deepStrictEqual(
      actualInvalid,
      expectedInvalid,
      `[${f.studentRef}] Invalid indicators mismatch for '${f.description}'. Expected ${JSON.stringify(
        expectedInvalid
      )}, got ${JSON.stringify(actualInvalid)}`
    );
    assertionsVerified++;

    // Verify heuristic version
    assert.strictEqual(res.heuristicVersion, "research-baseline-v1.0");
    assertionsVerified++;

    fixturePassCount++;
    individualTestsPassed++;
  }

  const fixturePassRate = (fixturePassCount / fixtures.length) * 100;
  console.log(
    `  ✓ Fixture Pass Rate: ${fixturePassRate.toFixed(1)}% (${fixturePassCount}/${fixtures.length} synthetic fixtures passed).`
  );
  suitesPassed++;

  // ----------------------------------------------------------------------------
  // SUITE 2: CORE INDEPENDENT RULE EVALUATION & PENDING-STATE SEMANTICS
  // ----------------------------------------------------------------------------
  console.log("\n>>> SUITE 2: Core Independent Rule Evaluation & Pending-State Semantics...");

  const coreScenarios = [
    {
      name: "Example 1: SGPA=null, CGPA=null, backlogs=2",
      input: { studentRef: "EX-1", currentSgpa: null, currentCgpa: null, activeBacklogsCount: 2 },
      expectedClass: "AT_RISK",
      expectedIsAtRisk: true,
      expectedRules: ["RULE_A_BACKLOG_BURDEN"],
      expectedMissing: ["currentSgpa", "currentCgpa"],
      expectedInvalid: [],
    },
    {
      name: "Example 2: SGPA=4.5, CGPA=null, backlogs=null",
      input: { studentRef: "EX-2", currentSgpa: 4.5, currentCgpa: null, activeBacklogsCount: null },
      expectedClass: "AT_RISK",
      expectedIsAtRisk: true,
      expectedRules: ["RULE_B_SUB_PASSING_SGPA"],
      expectedMissing: ["activeBacklogsCount", "currentCgpa"],
      expectedInvalid: [],
    },
    {
      name: "Example 3: SGPA=null, CGPA=5.2, backlogs=1",
      input: { studentRef: "EX-3", currentSgpa: null, currentCgpa: 5.2, activeBacklogsCount: 1 },
      expectedClass: "AT_RISK",
      expectedIsAtRisk: true,
      expectedRules: ["RULE_C_BORDERLINE_CGPA_WITH_BACKLOG"],
      expectedMissing: ["currentSgpa"],
      expectedInvalid: [],
    },
    {
      name: "Example 4: SGPA=null, CGPA=null, backlogs=0 -> ASSESSMENT_PENDING (isAtRisk === null)",
      input: { studentRef: "EX-4", currentSgpa: null, currentCgpa: null, activeBacklogsCount: 0 },
      expectedClass: "ASSESSMENT_PENDING",
      expectedIsAtRisk: null,
      expectedRules: [],
      expectedMissing: ["currentSgpa", "currentCgpa"],
      expectedInvalid: [],
    },
    {
      name: "Example 5: SGPA=7.5, CGPA=7.2, backlogs=0 -> NORMAL (isAtRisk === false)",
      input: { studentRef: "EX-5", currentSgpa: 7.5, currentCgpa: 7.2, activeBacklogsCount: 0 },
      expectedClass: "NORMAL",
      expectedIsAtRisk: false,
      expectedRules: [],
      expectedMissing: [],
      expectedInvalid: [],
    },
    {
      name: "Example 6: SGPA=4.5, CGPA=null, backlogs=2",
      input: { studentRef: "EX-6", currentSgpa: 4.5, currentCgpa: null, activeBacklogsCount: 2 },
      expectedClass: "AT_RISK",
      expectedIsAtRisk: true,
      expectedRules: ["RULE_A_BACKLOG_BURDEN", "RULE_B_SUB_PASSING_SGPA"],
      expectedMissing: ["currentCgpa"],
      expectedInvalid: [],
    },
    {
      name: "Example 7: Null backlogs with valid low SGPA 4.2",
      input: { studentRef: "EX-7", currentSgpa: 4.2, currentCgpa: 7.0, activeBacklogsCount: null },
      expectedClass: "AT_RISK",
      expectedIsAtRisk: true,
      expectedRules: ["RULE_B_SUB_PASSING_SGPA"],
      expectedMissing: ["activeBacklogsCount"],
      expectedInvalid: [],
    },
    {
      name: "Example 8: Null backlogs with normal SGPA/CGPA -> ASSESSMENT_PENDING (isAtRisk === null)",
      input: { studentRef: "EX-8", currentSgpa: 7.0, currentCgpa: 7.0, activeBacklogsCount: null },
      expectedClass: "ASSESSMENT_PENDING",
      expectedIsAtRisk: null,
      expectedRules: [],
      expectedMissing: ["activeBacklogsCount"],
      expectedInvalid: [],
    },
    {
      name: "Example 9: Negative backlogs (-1) with low SGPA -> AT_RISK (Rule B) with invalid indicator",
      input: { studentRef: "EX-9", currentSgpa: 4.0, currentCgpa: 7.0, activeBacklogsCount: -1 },
      expectedClass: "AT_RISK",
      expectedIsAtRisk: true,
      expectedRules: ["RULE_B_SUB_PASSING_SGPA"],
      expectedMissing: [],
      expectedInvalid: ["activeBacklogsCount"],
    },
    {
      name: "Example 10: Non-integer backlogs (2.5) with normal SGPA/CGPA -> ASSESSMENT_PENDING (isAtRisk === null)",
      input: { studentRef: "EX-10", currentSgpa: 7.0, currentCgpa: 7.5, activeBacklogsCount: 2.5 },
      expectedClass: "ASSESSMENT_PENDING",
      expectedIsAtRisk: null,
      expectedRules: [],
      expectedMissing: [],
      expectedInvalid: ["activeBacklogsCount"],
    },
    {
      name: "Example 11: Out-of-range SGPA (12.0) with normal CGPA -> ASSESSMENT_PENDING (isAtRisk === null)",
      input: { studentRef: "EX-11", currentSgpa: 12.0, currentCgpa: 7.5, activeBacklogsCount: 0 },
      expectedClass: "ASSESSMENT_PENDING",
      expectedIsAtRisk: null,
      expectedRules: [],
      expectedMissing: [],
      expectedInvalid: ["currentSgpa"],
    },
  ];

  for (const s of coreScenarios) {
    individualTestsRun++;
    const res = evaluateStudentBaseline(s.input, staticTimestamp);
    assert.strictEqual(res.classification, s.expectedClass, `${s.name}: class mismatch`);
    assert.strictEqual(res.isAtRisk, s.expectedIsAtRisk, `${s.name}: isAtRisk mismatch`);
    assert.deepStrictEqual(
      res.triggeredRules.map((r) => r.ruleId).sort(),
      [...s.expectedRules].sort(),
      `${s.name}: rules mismatch`
    );
    assert.deepStrictEqual(
      [...res.dataSufficiency.missingIndicators].sort(),
      [...s.expectedMissing].sort(),
      `${s.name}: missing indicators mismatch`
    );
    assert.deepStrictEqual(
      [...res.dataSufficiency.invalidIndicators].sort(),
      [...s.expectedInvalid].sort(),
      `${s.name}: invalid indicators mismatch`
    );
    assertionsVerified += 5;
    individualTestsPassed++;
  }

  console.log(`  ✓ All ${coreScenarios.length} core scenarios verified with pending-state & invalid/missing separation.`);
  suitesPassed++;

  // ----------------------------------------------------------------------------
  // SUITE 3: DETERMINISTIC REPEATABILITY ACROSS 100 CYCLES
  // ----------------------------------------------------------------------------
  console.log("\n>>> SUITE 3: Deterministic Repeatability Verification (100 Repeated Passes)...");

  individualTestsRun++;
  const baselinePass = fixtures.map((f) => evaluateStudentBaseline(f, staticTimestamp));

  for (let pass = 1; pass <= 100; pass++) {
    for (let i = 0; i < fixtures.length; i++) {
      const current = evaluateStudentBaseline(fixtures[i], staticTimestamp);
      assert.deepStrictEqual(
        current,
        baselinePass[i],
        `Deterministic drift on pass ${pass} for ${fixtures[i].studentRef}`
      );
      assertionsVerified++;
    }
  }

  individualTestsPassed++;
  console.log("  ✓ 100-cycle deterministic repeatability confirmed: 0.000% variance.");
  suitesPassed++;

  // ----------------------------------------------------------------------------
  // SUITE 4: MULTI-RUN SYNTHETIC BENCHMARK (N = 6,228 RECORDS)
  // ----------------------------------------------------------------------------
  console.log("\n>>> SUITE 4: Multi-Run Synthetic Cohort Performance Benchmark (N = 6,228)...");
  console.log("  (Procedurally synthesized in memory; ZERO queries or exports of production data)");

  // Procedural generator
  const syntheticCohort = new Array(6228);
  for (let i = 0; i < 6228; i++) {
    const hash = (i * 2654435761) >>> 0;
    const sgpaVal = (hash % 600) / 100 + 4.0; // 4.00 to 9.99
    const cgpaVal = ((hash >> 4) % 550) / 100 + 4.5; // 4.50 to 9.99
    const backlogsVal = hash % 20 === 0 ? 3 : hash % 10 === 0 ? 2 : hash % 4 === 0 ? 1 : 0;

    syntheticCohort[i] = {
      studentRef: `BENCH-SYNTH-${String(i + 1).padStart(5, "0")}`,
      currentSgpa: Math.round(sgpaVal * 100) / 100,
      currentCgpa: Math.round(cgpaVal * 100) / 100,
      activeBacklogsCount: backlogsVal,
      department: i % 2 === 0 ? "Computer Science & Engineering" : "Information Technology",
      semester: ((i % 4) + 1) * 2 - 1,
    };
  }

  // Warm-up runs (2 iterations to allow V8 JIT optimization)
  for (let w = 0; w < 2; w++) {
    evaluateBaselineCohort(syntheticCohort, staticTimestamp);
  }

  // Timed benchmark: 20 iterations
  const ITERATIONS = 20;
  const runtimesMs = [];

  for (let iter = 0; iter < ITERATIONS; iter++) {
    const t0 = process.hrtime.bigint();
    const batch = evaluateBaselineCohort(syntheticCohort, staticTimestamp);
    const t1 = process.hrtime.bigint();
    const durationMs = Number(t1 - t0) / 1_000_000;
    runtimesMs.push(durationMs);
    assert.strictEqual(batch.results.length, 6228);
    assertionsVerified++;
  }

  individualTestsRun++;
  individualTestsPassed++;

  // Statistical calculations
  runtimesMs.sort((a, b) => a - b);
  const medianRuntimeMs =
    ITERATIONS % 2 === 0
      ? (runtimesMs[ITERATIONS / 2 - 1] + runtimesMs[ITERATIONS / 2]) / 2
      : runtimesMs[Math.floor(ITERATIONS / 2)];
  const p95Index = Math.floor(ITERATIONS * 0.95);
  const p95RuntimeMs = runtimesMs[p95Index];
  const minRuntimeMs = runtimesMs[0];
  const maxRuntimeMs = runtimesMs[ITERATIONS - 1];
  const averageMicrosecondsPerRecord = (medianRuntimeMs / 6228) * 1000;

  console.log(`  ✓ Benchmark Completed over ${ITERATIONS} Consecutive Measured Iterations:`);
  console.log(`    • Min Runtime:    ${minRuntimeMs.toFixed(2)} ms`);
  console.log(`    • Median Runtime: ${medianRuntimeMs.toFixed(2)} ms`);
  console.log(`    • p95 Runtime:    ${p95RuntimeMs.toFixed(2)} ms`);
  console.log(`    • Max Runtime:    ${maxRuntimeMs.toFixed(2)} ms`);
  console.log(`    • Median Throughput: ${averageMicrosecondsPerRecord.toFixed(2)} µs per record (~${Math.round(1_000_000 / averageMicrosecondsPerRecord).toLocaleString()} records/sec)`);

  assert.ok(medianRuntimeMs < 500, `Median runtime ${medianRuntimeMs.toFixed(2)}ms exceeded 500ms`);
  assert.ok(p95RuntimeMs < 500, `p95 runtime ${p95RuntimeMs.toFixed(2)}ms exceeded 500ms`);
  assertionsVerified += 2;
  suitesPassed++;

  // ----------------------------------------------------------------------------
  // SUITE 5: ARCHITECTURAL ISOLATION AUDIT
  // ----------------------------------------------------------------------------
  console.log("\n>>> SUITE 5: Production Architectural Isolation Audit...");

  individualTestsRun++;
  function checkDir(dir) {
    let files = [];
    const list = fs.readdirSync(dir);
    for (const f of list) {
      const full = path.join(dir, f);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        if (!["node_modules", ".next", ".git", "tests"].includes(f)) {
          files = files.concat(checkDir(full));
        }
      } else if (f.endsWith(".ts") || f.endsWith(".tsx") || f.endsWith(".js") || f.endsWith(".mjs")) {
        files.push(full);
      }
    }
    return files;
  }

  const allSrcFiles = checkDir("src");
  const offendingImports = [];

  for (const file of allSrcFiles) {
    if (
      file.includes("evaluation-baseline.ts") ||
      file.includes(path.join("src", "lib", "ai")) ||
      file.includes(path.join("src", "app", "ai-advisor")) ||
      file.includes(path.join("src", "app", "api", "ai"))
    ) {
      continue;
    }

    const content = fs.readFileSync(file, "utf8");
    if (
      content.includes("evaluation-baseline") ||
      content.includes("evaluateStudentBaseline") ||
      content.includes("evaluateBaselineCohort")
    ) {
      offendingImports.push(file);
    }
  }

  assert.strictEqual(
    offendingImports.length,
    0,
    `Found illicit imports of research evaluation baseline in canonical production code: ${JSON.stringify(
      offendingImports
    )}`
  );
  assertionsVerified++;
  individualTestsPassed++;

  console.log("  ✓ Architectural isolation verified: 0 imports in production application codebase.");
  suitesPassed++;

  // ----------------------------------------------------------------------------
  // SUMMARY
  // ----------------------------------------------------------------------------
  console.log("\n================================================================================");
  console.log("ACTUAL TEST RUNNER EXECUTION SUMMARY:");
  console.log(`• Top-Level Test Suites Passed: ${suitesPassed} of ${suitesPassed} (100%)`);
  console.log(`• Individual Tests Executed:    ${individualTestsRun}`);
  console.log(`• Individual Tests Passed:      ${individualTestsPassed} of ${individualTestsRun} (100.0% Pass Rate)`);
  console.log(`• Total Assertions Verified:    ${assertionsVerified}`);
  console.log(`• Scientific Accuracy Claim:    NONE (Evaluates fixture compliance & execution speed only)`);
  console.log("================================================================================\n");
}

runTestSuite().catch((err) => {
  console.error("Test execution failure:", err);
  process.exit(1);
});
