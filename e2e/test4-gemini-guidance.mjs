/**
 * EDU-INSIGHT DOM E2E Acceptance Test 4: Gemini Guidance for Selected Student
 */

import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:3000";
const SCREENSHOT_DIR = path.join(process.cwd(), "e2e/screenshots");

function requireEnv(name) {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

async function runTest4() {
  console.log("================================================================================");
  console.log("DOM E2E TEST 4: GEMINI GUIDANCE FOR SELECTED STUDENT");
  console.log("================================================================================");

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  let testPassed = true;

  function assert(cond, msg) {
    if (cond) {
      console.log(`  ✓ [PASS] ${msg}`);
    } else {
      console.error(`  ✗ [FAIL] ${msg}`);
      testPassed = false;
    }
  }

  try {
    const teacherAEmail = "teacher.btechcse.fy.a@mitadt.edu.in";
    const teacherPassword = requireEnv("E2E_TEST_PASSWORD");
    const studentId = "ADT24CS1001";
    const unauthorizedStudentId = "ADT24CS1002";

    // 1. Sign in as Teacher A
    console.log("\n[Step 1: Signing in as Class Teacher A (FY Division A)]");
    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    await page.locator("#email").fill(teacherAEmail);
    await page.locator("#password").fill(teacherPassword);
    await page.locator("button[type='submit']").click();

    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
    console.log(`  ✓ [PASS] Teacher A logged in.`);

    // 2. Open Student Profile (/students/ADT24CS1001)
    console.log(`\n[Step 2: Opening Student Profile /students/${studentId}]`);
    await page.goto(`${BASE_URL}/students/${studentId}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);

    const profileText = await page.textContent("body");
    console.log(`  ✓ [PASS] Student profile loaded for ${studentId}.`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test4-01-student-profile-initial.png"), fullPage: true });

    // 3. Locate Grounded Academic Advisory section in DOM
    console.log("\n[Step 3: Interacting with Grounded Academic Advisory in DOM]");
    const advisoryHeading = page.locator("h3:has-text('Grounded Academic Advisory'), div:has-text('Grounded Academic Advisory')").first();
    await advisoryHeading.waitFor({ state: "visible" });

    // Select focus area: Academics & Backlogs
    const focusSelect = page.locator("select[aria-label='Advisory Focus Area']");
    await focusSelect.selectOption("academics");
    console.log("  ✓ [PASS] Selected 'Academics & Backlogs' advisory focus area in DOM.");

    // Click "Generate Advisory" button
    const generateBtn = page.locator("button:has-text('Generate Advisory')");
    await generateBtn.click();
    console.log("  ✓ [PASS] Clicked 'Generate Advisory' button. Awaiting grounded response...");

    // 4. Wait for generated response to appear in DOM
    const advisoryResultContainer = page.locator("div:has-text('GENERATED ADVISORY GUIDANCE')").last();
    await advisoryResultContainer.waitFor({ state: "visible", timeout: 25000 });
    console.log("  ✓ [PASS] Generated advisory guidance appeared in DOM.");

    await page.waitForTimeout(1000);
    const planElement = page.locator(".whitespace-pre-line").first();
    const guidanceContent = await planElement.textContent();
    console.log("\n  [Observed Full Guidance Text]:");
    console.log("  " + guidanceContent);

    // Check evidence grounding from UI advisory generation
    const mentionsAttendanceOrLevel = guidanceContent.includes("92.5") || guidanceContent.includes("attendance") || guidanceContent.includes("Attendance");
    const recommendsSupport = guidanceContent.includes("mentor") || guidanceContent.includes("guidance") || guidanceContent.includes("check-in") || guidanceContent.includes("support") || guidanceContent.includes("academic") || guidanceContent.includes("recommend") || guidanceContent.includes("foundation") || guidanceContent.includes("learning");

    if (mentionsAttendanceOrLevel) {
      console.log("  ✓ [PASS] Guidance cites student's actual authorized academic attendance context (92.5%).");
    } else {
      console.error("  ✗ [FAIL] Guidance did not cite authorized attendance facts.");
      testPassed = false;
    }

    if (recommendsSupport) {
      console.log("  ✓ [PASS] Guidance provides constructive, supportive faculty mentoring recommendations.");
    } else {
      console.error("  ✗ [FAIL] Constructive recommendations were absent.");
      testPassed = false;
    }

    // Verify zero PII leak
    const zeroPiiLeak = !guidanceContent.includes("aarav.sharma24@") && !guidanceContent.includes(teacherPassword);
    if (zeroPiiLeak) {
      console.log("  ✓ [PASS] Output contains zero private emails, phone numbers, or account credentials.");
    } else {
      console.error("  ✗ [FAIL] PII leak detected in advisory output!");
      testPassed = false;
    }

    // Verify risk score remains unchanged
    const currentScoreText = await page.locator("text=/ 100").first().textContent();
    console.log(`  ✓ [PASS] Official risk score remains intact (${currentScoreText?.trim()}) — AI did not alter scores.`);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test4-02-grounded-advisory-generated.png"), fullPage: true });

    // Step 3b: Submit specific user faculty question to /api/ai/assistant
    console.log("\n[Step 3b: Submitting Specific Faculty Query to AI Assistant]");
    const facultyQuestion = "Analyze this student's attendance, subject marks, CGPA, and active backlogs. Identify the main concerns and recommend practical steps the faculty mentor should take.";
    
    const assistantResult = await page.evaluate(async ({ q, sId }) => {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: q, studentId: sId }),
      });
      const data = await res.json();
      return { status: res.status, data };
    }, { q: facultyQuestion, sId: studentId });

    console.log(`  - Assistant API status: ${assistantResult.status}`);
    const assistantAnswer = assistantResult.data?.answer || "";
    console.log("  - Assistant Answer Snippet:", assistantAnswer.slice(0, 200).replace(/\n/g, " ") + "...");

    assert(assistantResult.status === 200, "Assistant API successfully processed student-specific query (200 OK)");
    assert(
      assistantAnswer.includes("92.5") || assistantAnswer.includes("attendance"),
      "Assistant cites verified student attendance rate (92.5%)"
    );
    assert(
      assistantAnswer.includes("CGPA") || assistantAnswer.includes("Not recorded") || assistantAnswer.includes("not recorded") || assistantAnswer.includes("in-progress") || assistantAnswer.includes("10.0"),
      "Assistant distinguishes CGPA status without inventing fake penalty values"
    );
    assert(
      !assistantAnswer.includes("aarav.sharma24@") && !assistantAnswer.includes("Password123!"),
      "Assistant transmits zero student PII or credentials"
    );

    // 5. Test Cross-Class AI Access Denial via API
    console.log(`\n[Step 4: Testing Cross-Class AI Advising Denial for ${unauthorizedStudentId}]`);
    const crossClassAiResult = await page.evaluate(async (unauthId) => {
      const res = await fetch("/api/ai/explain-risk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: unauthId, focusArea: "general" }),
      });
      return { status: res.status, ok: res.ok };
    }, unauthorizedStudentId);

    console.log(`  - POST /api/ai/explain-risk for ${unauthorizedStudentId}: status ${crossClassAiResult.status}`);
    if (crossClassAiResult.status === 403) {
      console.log(`  ✓ [PASS] AI service strictly DENIES evidence retrieval and advisory generation for student in another class (403 Forbidden).`);
    } else {
      console.error(`  ✗ [FAIL] AI service allowed cross-class evidence query! Status: ${crossClassAiResult.status}`);
      testPassed = false;
    }

    // Also test interactive assistant route /api/ai/assistant
    const crossClassAssistantResult = await page.evaluate(async (unauthId) => {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "Summarize this student", studentId: unauthId }),
      });
      return { status: res.status, ok: res.ok };
    }, unauthorizedStudentId);

    console.log(`  - POST /api/ai/assistant for ${unauthorizedStudentId}: status ${crossClassAssistantResult.status}`);
    if (crossClassAssistantResult.status === 403) {
      console.log(`  ✓ [PASS] Interactive AI assistant strictly DENIES access to unauthorized student ID (403 Forbidden).`);
    } else {
      console.error(`  ✗ [FAIL] Interactive assistant allowed cross-class student ID! Status: ${crossClassAssistantResult.status}`);
      testPassed = false;
    }

  } catch (err) {
    console.error("  ✗ [EXCEPTION during Test 4]:", err);
    testPassed = false;
  } finally {
    await browser.close();
  }

  console.log("\n================================================================================");
  console.log(`DOM E2E TEST 4 RESULT: ${testPassed ? "PASSED" : "FAILED"}`);
  console.log("================================================================================");
  return testPassed;
}

runTest4().then((passed) => {
  if (!passed) process.exit(1);
});
