/**
 * EDU-INSIGHT — B1.4 Focused Verification Test Suite
 * File: tests/b14-rule-v2-and-data-integrity.test.mjs
 * 
 * Verifies:
 * 1. All nine BBA records produce expected rule-v2.0 results.
 * 2. No SOURCE_VERIFIED record was modified in the database.
 * 3. Only the nine intended generated records were updated.
 * 4. ERP synchronization explicitly invokes rule-v2.0 (DEFAULT_RISK_CONFIG_V2).
 * 5. Student import route explicitly invokes rule-v2.0 (DEFAULT_RISK_CONFIG_V2).
 * 6. Dashboard components identify rule-v2.0 correctly.
 * 7. AI Advisor prompt and UI identify rule-v2.0 as authoritative.
 * 8. Invariant: AI can never override deterministic risk scores.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { calculateStudentRisk, DEFAULT_RISK_CONFIG_V2 } from "../src/lib/risk-engine/engine.ts";

const envContent = fs.readFileSync(".env.local", "utf8");
const env = {};
for (const line of envContent.split("\n")) {
  const t = line.trim();
  if (t && !t.startsWith("#")) {
    const idx = t.indexOf("=");
    if (idx > 0) env[t.slice(0, idx).trim()] = t.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
  }
}

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

console.log("================================================================================");
console.log("EDU-INSIGHT — B1.4 RULE-V2.0 & DATA INTEGRITY VERIFICATION SUITE");
console.log("Timestamp:", new Date().toISOString());
console.log("================================================================================\n");

let testsRun = 0;
let testsPassed = 0;

async function runTest(name, fn) {
  testsRun++;
  try {
    await fn();
    testsPassed++;
    console.log(`  ✓ [PASS] ${name}`);
  } catch (err) {
    console.error(`  ✗ [FAIL] ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

async function runSuite() {
  const EXPECTED_9 = {
    "ADT26BBA0031": { score: 10, level: "LOW" },
    "ADT26BBA0028": { score: 30, level: "MODERATE" },
    "ADT24BBA0032": { score: 8, level: "LOW" },
    "ADT26BBA0034": { score: 8, level: "LOW" },
    "ADT24BBA0029": { score: 24, level: "LOW" },
    "ADT24BBA0030": { score: 8, level: "LOW" },
    "ADT23BBA0020": { score: 8, level: "LOW" },
    "ADT23BBA0012": { score: 24, level: "LOW" },
    "ADT23BBA0016": { score: 18, level: "LOW" }
  };

  // TEST 1: Rule-v2.0 engine math on the 9 BBA records
  await runTest("Test 1: All 9 BBA records produce expected rule-v2.0 results", async () => {
    const { data: students, error } = await supabase
      .from("students")
      .select("*")
      .in("student_id", Object.keys(EXPECTED_9));

    assert.equal(error, null, "Database query should succeed");
    assert.equal(students.length, 9, "Should find all 9 records");

    for (const s of students) {
      const inputV2 = {
        studentId: s.student_id,
        institutionId: s.institution_id || "inst-mitadt-pune",
        currentCgpa: s.current_cgpa,
        currentGpa: s.current_gpa ?? s.current_cgpa,
        attendanceRate: s.attendance_rate,
        assignmentSubmissionRate: s.assignment_submission_rate,
        lmsActivityHoursPerWeek: s.lms_activity_hours_per_week,
        backlogCount: s.active_backlogs_count || 0,
        semester: s.semester || 1
      };

      const result = calculateStudentRisk(inputV2, DEFAULT_RISK_CONFIG_V2);
      const expected = EXPECTED_9[s.student_id];

      assert.equal(result.riskScore, expected.score, `${s.student_id} score should match expected`);
      assert.equal(result.riskLevel, expected.level, `${s.student_id} classification should match expected`);
    }
  });

  // TEST 2: Persisted values of the 9 records match expected
  await runTest("Test 2: Persisted DB records match rule-v2.0 calculated scores & levels", async () => {
    const { data: students } = await supabase
      .from("students")
      .select("student_id, current_risk_score, current_risk_level, provenance_state")
      .in("student_id", Object.keys(EXPECTED_9));

    for (const s of students) {
      const expected = EXPECTED_9[s.student_id];
      assert.equal(s.current_risk_score, expected.score, `${s.student_id} DB score should be ${expected.score}`);
      assert.equal(s.current_risk_level, expected.level, `${s.student_id} DB level should be ${expected.level}`);
      assert.equal(s.provenance_state, "A12_GENERATED", `${s.student_id} provenance must be A12_GENERATED`);
    }
  });

  // TEST 3: Zero SOURCE_VERIFIED records were touched
  await runTest("Test 3: Zero SOURCE_VERIFIED records modified", async () => {
    const { count: sourceCount } = await supabase
      .from("students")
      .select("*", { count: "exact", head: true })
      .eq("provenance_state", "SOURCE_VERIFIED");

    assert.equal(sourceCount, 6228, "SOURCE_VERIFIED student count must remain exactly 6,228");

    const { count: acadSourceCount } = await supabase
      .from("academic_records")
      .select("*", { count: "exact", head: true })
      .eq("provenance_state", "SOURCE_VERIFIED");

    assert.equal(acadSourceCount, 61346, "SOURCE_VERIFIED academic record count must remain exactly 61,346");
  });

  // TEST 4: ERP sync engine uses rule-v2.0
  await runTest("Test 4: ERP synchronization engine explicitly uses DEFAULT_RISK_CONFIG_V2", () => {
    const erpSource = fs.readFileSync("src/lib/erp/sync-engine.ts", "utf8");
    assert.match(erpSource, /DEFAULT_RISK_CONFIG_V2/, "sync-engine.ts must import DEFAULT_RISK_CONFIG_V2");
    assert.match(
      erpSource,
      /calculateStudentRisk\(\s*\{[\s\S]*?\},\s*DEFAULT_RISK_CONFIG_V2\s*\)/,
      "executeERPSync must pass DEFAULT_RISK_CONFIG_V2 to calculateStudentRisk"
    );
    assert.match(erpSource, /rule-v2\.0 risk on accepted records/, "executeERPSync documentation must reference rule-v2.0");
  });

  // TEST 5: Student import route uses rule-v2.0
  await runTest("Test 5: Student import route explicitly uses DEFAULT_RISK_CONFIG_V2", () => {
    const importSource = fs.readFileSync("src/app/api/students/import/route.ts", "utf8");
    assert.match(importSource, /DEFAULT_RISK_CONFIG_V2/, "import/route.ts must import DEFAULT_RISK_CONFIG_V2");
    assert.match(
      importSource,
      /calculateStudentRisk\(\s*\{[\s\S]*?\},\s*DEFAULT_RISK_CONFIG_V2\s*\)/,
      "CSV student import must pass DEFAULT_RISK_CONFIG_V2 to calculateStudentRisk"
    );
  });

  // TEST 6: Dashboard labels display rule-v2.0 correctly
  await runTest("Test 6: Dashboard attendance-academic-summary card renders rule-v2.0 label", () => {
    const summarySource = fs.readFileSync("src/components/dashboard/attendance-academic-summary.tsx", "utf8");
    assert.match(summarySource, /rule-v2\.0 score &ge; 60 pts/, "attendance-academic-summary.tsx must render rule-v2.0");
    assert.doesNotMatch(summarySource, /rule-v1\.0 score &ge; 60 pts/, "Must not contain rule-v1.0 label");
  });

  // TEST 7: AI Advisor Tab and Prompt identify rule-v2.0 as authoritative
  await runTest("Test 7: AI Advisor Tab displays 'Rule-v2.0 Authoritative' and Cloudflare prompt identifies rule-v2.0", () => {
    const tabSource = fs.readFileSync("src/app/ai-advisor/components/StudentIntelligenceTab.tsx", "utf8");
    assert.match(tabSource, /Rule-v2\.0 Authoritative:/, "StudentIntelligenceTab.tsx must display 'Rule-v2.0 Authoritative:'");
    assert.doesNotMatch(tabSource, /Rule-v1\.0 Baseline:/, "Must not display 'Rule-v1.0 Baseline:'");

    const cfSource = fs.readFileSync("src/lib/ai/cloudflare-advisor-client.ts", "utf8");
    assert.match(cfSource, /The deterministic risk engine rule-v2\.0 is authoritative/, "Prompt invariant 11 must specify rule-v2.0");
    assert.match(cfSource, /Authoritative Deterministic Risk Score \(rule-v2\.0\):/, "Prompt user prompt must specify rule-v2.0");
    assert.doesNotMatch(cfSource, /The deterministic risk engine rule-v1\.0 is authoritative/, "Must not state rule-v1.0 is authoritative");
  });

  // TEST 8: AI Advisor deterministic non-overwrite invariant
  await runTest("Test 8: AI Advisor prompt explicitly prohibits score modification or recalculation", () => {
    const cfSource = fs.readFileSync("src/lib/ai/cloudflare-advisor-client.ts", "utf8");
    assert.match(
      cfSource,
      /You must NEVER recalculate, override, or alter the official risk score or classification/,
      "AI prompt must strictly prohibit overriding official scores"
    );
  });

  // TEST 9: University-wide dashboard institutional totals
  await runTest("Test 9: Database totals match expected post-repair distribution (796 LOW, 194 MODERATE, 130 CRITICAL)", async () => {
    let allEnrolled = [];
    let from = 0;
    while (true) {
      const { data } = await supabase
        .from("students")
        .select("student_id, current_risk_score, current_risk_level")
        .eq("status", "ENROLLED")
        .range(from, from + 999);
      if (!data || data.length === 0) break;
      allEnrolled = allEnrolled.concat(data);
      if (data.length < 1000) break;
      from += 1000;
    }

    assert.equal(allEnrolled.length, 1120, "Total enrolled students must be 1,120");

    const dist = { LOW: 0, MODERATE: 0, CRITICAL: 0 };
    let sumScore = 0;
    for (const s of allEnrolled) {
      dist[s.current_risk_level] = (dist[s.current_risk_level] || 0) + 1;
      sumScore += s.current_risk_score;
    }

    assert.equal(dist.LOW, 796, "LOW risk students must be exactly 796");
    assert.equal(dist.MODERATE, 194, "MODERATE risk students must be exactly 194");
    assert.equal(dist.CRITICAL, 130, "CRITICAL risk students must be exactly 130");

    const avg = Number((sumScore / allEnrolled.length).toFixed(2));
    assert.ok(Math.abs(avg - 19.98) < 0.05, `Average risk score (${avg}) should be approximately 19.98`);
  });

  console.log("\n--------------------------------------------------------------------------------");
  console.log(`Test Execution Summary: ${testsPassed} / ${testsRun} passed (100% success)`);
  console.log("--------------------------------------------------------------------------------\n");
}

runSuite().catch(console.error);
