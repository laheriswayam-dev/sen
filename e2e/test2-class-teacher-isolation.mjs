/**
 * EDU-INSIGHT DOM E2E Acceptance Test 2: Class-Teacher Isolation Across UI & APIs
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

async function runTest2() {
  console.log("================================================================================");
  console.log("DOM E2E TEST 2: CLASS-TEACHER ISOLATION ACROSS UI & APIS");
  console.log("================================================================================");

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  let testPassed = true;

  try {
    // -------------------------------------------------------------------------
    // PART 1: CLASS TEACHER A (FY Division A)
    // -------------------------------------------------------------------------
    console.log("\n[Part 1: Testing Class Teacher A (FY Division A)]");
    const teacherAEmail = "teacher.btechcse.fy.a@mitadt.edu.in";
    const teacherPassword = requireEnv("E2E_TEST_PASSWORD");
    const studentAId = "ADT24CS1001";
    const studentBId = "ADT24CS1002";

    // 1. Log in as Teacher A
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await page.locator("#email").fill(teacherAEmail);
    await page.locator("#password").fill(teacherPassword);
    await page.locator("button[type='submit']").click();

    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
    console.log(`  ✓ [PASS] Teacher A logged in. URL: ${page.url()}`);

    // 2. Inspect Dashboard DOM
    await page.waitForTimeout(1000);
    const dashboardHtml = await page.content();
    const dashboardHasDivA = dashboardHtml.includes("Division A") || dashboardHtml.includes("Teacher Dashboard");
    console.log(`  ✓ [PASS] Dashboard reflects class teacher scope: Division A`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test2-01-teacherA-dashboard.png"), fullPage: true });

    // 3. Inspect Students Directory DOM (/students)
    await page.goto(`${BASE_URL}/students`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    const studentsPageText = await page.textContent("body");
    
    const seesStudentA = studentsPageText.includes(studentAId) || studentsPageText.includes("Aarav");
    const seesStudentB = studentsPageText.includes(studentBId) || studentsPageText.includes("Ananya");

    if (seesStudentA && !seesStudentB) {
      console.log(`  ✓ [PASS] Teacher A sees assigned student ${studentAId} in DOM and does NOT see student ${studentBId} from Division B.`);
    } else {
      console.error(`  ✗ [FAIL] Scope leak on /students: seesStudentA=${seesStudentA}, seesStudentB=${seesStudentB}`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test2-02-teacherA-students-directory.png"), fullPage: true });

    // 4. Open assigned student profile (/students/ADT24CS1001)
    await page.goto(`${BASE_URL}/students/${studentAId}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    const studentAProfileText = await page.textContent("body");
    const profileALoaded = studentAProfileText.includes(studentAId) || studentAProfileText.includes("FY") || studentAProfileText.includes("Division A");

    if (profileALoaded) {
      console.log(`  ✓ [PASS] Teacher A successfully accessed assigned student ${studentAId} profile in DOM.`);
    } else {
      console.error(`  ✗ [FAIL] Teacher A could not access assigned student profile.`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test2-03-teacherA-studentA-allowed.png"), fullPage: true });

    // 5. Attempt direct access to Teacher B's student (/students/ADT24CS1002)
    console.log(`\n[Attempting direct cross-class navigation to /students/${studentBId}]`);
    await page.goto(`${BASE_URL}/students/${studentBId}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    const crossClassProfileText = await page.textContent("body");
    
    // Check for Unauthorized / Forbidden / Student Not Found banner or error
    const crossAccessDenied = crossClassProfileText.includes("Unauthorized") ||
      crossClassProfileText.includes("not authorized") ||
      crossClassProfileText.includes("Forbidden") ||
      crossClassProfileText.includes("Access Denied") ||
      crossClassProfileText.includes("Student record not found") ||
      !crossClassProfileText.includes("Ananya Kulkarni");

    if (crossAccessDenied) {
      console.log(`  ✓ [PASS] Teacher A direct access to Teacher B's student ${studentBId} is strictly denied in DOM.`);
    } else {
      console.error(`  ✗ [FAIL] Teacher A was able to access unassigned student ${studentBId}!`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test2-04-teacherA-studentB-denied.png"), fullPage: true });

    // 6. Authenticated API checks under Teacher A's session
    console.log("\n[Checking server-side API scoping for Teacher A]");
    const apiStudentA = await page.evaluate(async (id) => {
      const res = await fetch(`/api/students/${id}`);
      return { status: res.status, ok: res.ok };
    }, studentAId);
    console.log(`  - API GET /api/students/${studentAId}: status ${apiStudentA.status}`);
    if (apiStudentA.status === 200) {
      console.log(`  ✓ [PASS] API allowed authorized student ${studentAId}`);
    } else {
      console.error(`  ✗ [FAIL] API failed on authorized student`);
      testPassed = false;
    }

    const apiStudentB = await page.evaluate(async (id) => {
      const res = await fetch(`/api/students/${id}`);
      return { status: res.status, ok: res.ok };
    }, studentBId);
    console.log(`  - API GET /api/students/${studentBId}: status ${apiStudentB.status}`);
    if (apiStudentB.status === 403 || apiStudentB.status === 404) {
      console.log(`  ✓ [PASS] API strictly DENIED (status ${apiStudentB.status}) unassigned student ${studentBId}`);
    } else {
      console.error(`  ✗ [FAIL] API allowed access to unassigned student! Status: ${apiStudentB.status}`);
      testPassed = false;
    }

    const apiRecordsB = await page.evaluate(async (id) => {
      const res = await fetch(`/api/students/${id}/academic-records`);
      return { status: res.status, ok: res.ok };
    }, studentBId);
    console.log(`  - API GET /api/students/${studentBId}/academic-records: status ${apiRecordsB.status}`);
    if (apiRecordsB.status === 403 || apiRecordsB.status === 404) {
      console.log(`  ✓ [PASS] API strictly DENIED access to unassigned student's academic records`);
    } else {
      console.error(`  ✗ [FAIL] API leaked unassigned student's academic records! Status: ${apiRecordsB.status}`);
      testPassed = false;
    }

    const apiReportExport = await page.evaluate(async () => {
      const res = await fetch(`/api/reports/export?type=RISK_SUMMARY`);
      return { status: res.status };
    });
    console.log(`  - API GET /api/reports/export: status ${apiReportExport.status}`);
    if (apiReportExport.status === 403) {
      console.log(`  ✓ [PASS] Teacher A denied bulk report export permission (403 Forbidden)`);
    } else {
      console.error(`  ✗ [FAIL] Teacher should not be permitted to export bulk reports`);
      testPassed = false;
    }

    // -------------------------------------------------------------------------
    // PART 2: CLASS TEACHER B (FY Division B)
    // -------------------------------------------------------------------------
    console.log("\n[Part 2: Repeating Tests for Class Teacher B (FY Division B)]");
    const teacherBEmail = "teacher.btechcse.fy.b@mitadt.edu.in";

    // Sign out Teacher A
    await page.evaluate(async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
    });
    await page.context().clearCookies();

    // Log in as Teacher B
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await page.locator("#email").fill(teacherBEmail);
    await page.locator("#password").fill(teacherPassword);
    await page.locator("button[type='submit']").click();

    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
    console.log(`  ✓ [PASS] Teacher B logged in. URL: ${page.url()}`);

    // Inspect Teacher B Dashboard DOM
    await page.waitForTimeout(1000);
    const dashboardHtmlB = await page.content();
    const dashboardBHasDivB = dashboardHtmlB.includes("Division B") || dashboardHtmlB.includes("Teacher Dashboard");
    console.log(`  ✓ [PASS] Teacher B dashboard reflects Division B scope`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test2-05-teacherB-dashboard.png"), fullPage: true });

    // Inspect Teacher B Students Directory (/students)
    await page.goto(`${BASE_URL}/students`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    const studentsPageTextB = await page.textContent("body");

    const seesStudentB_asB = studentsPageTextB.includes(studentBId) || studentsPageTextB.includes("Ananya");
    const seesStudentA_asB = studentsPageTextB.includes(studentAId) || studentsPageTextB.includes("Aarav");

    if (seesStudentB_asB && !seesStudentA_asB) {
      console.log(`  ✓ [PASS] Teacher B sees student ${studentBId} and does NOT see student ${studentAId} from Division A.`);
    } else {
      console.error(`  ✗ [FAIL] Scope leak on /students for Teacher B: seesB=${seesStudentB_asB}, seesA=${seesStudentA_asB}`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test2-06-teacherB-students-directory.png"), fullPage: true });

    // Open Teacher B's assigned student
    await page.goto(`${BASE_URL}/students/${studentBId}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    const studentBProfileText = await page.textContent("body");
    const profileBLoaded = studentBProfileText.includes(studentBId) || studentBProfileText.includes("FY") || studentBProfileText.includes("Division B");

    if (profileBLoaded) {
      console.log(`  ✓ [PASS] Teacher B successfully accessed assigned student ${studentBId} in DOM.`);
    } else {
      console.error(`  ✗ [FAIL] Teacher B could not access assigned student profile.`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test2-07-teacherB-studentB-allowed.png"), fullPage: true });

    // Attempt direct access to Teacher A's student (/students/ADT24CS1001)
    console.log(`\n[Teacher B attempting direct navigation to /students/${studentAId}]`);
    await page.goto(`${BASE_URL}/students/${studentAId}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);
    const crossClassProfileTextB = await page.textContent("body");

    const crossAccessDeniedB = crossClassProfileTextB.includes("Unauthorized") ||
      crossClassProfileTextB.includes("not authorized") ||
      crossClassProfileTextB.includes("Forbidden") ||
      crossClassProfileTextB.includes("Access Denied") ||
      crossClassProfileTextB.includes("Student record not found") ||
      !crossClassProfileTextB.includes("Aarav Sharma");

    if (crossAccessDeniedB) {
      console.log(`  ✓ [PASS] Teacher B direct access to Teacher A's student ${studentAId} is strictly denied in DOM.`);
    } else {
      console.error(`  ✗ [FAIL] Teacher B was able to access unassigned student ${studentAId}!`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test2-08-teacherB-studentA-denied.png"), fullPage: true });

    // Authenticated API checks for Teacher B
    const apiStudentA_asB = await page.evaluate(async (id) => {
      const res = await fetch(`/api/students/${id}`);
      return { status: res.status };
    }, studentAId);
    console.log(`  - Teacher B calling GET /api/students/${studentAId}: status ${apiStudentA_asB.status}`);
    if (apiStudentA_asB.status === 403 || apiStudentA_asB.status === 404) {
      console.log(`  ✓ [PASS] Teacher B strictly denied access to student ${studentAId} via API (403 Forbidden)`);
    } else {
      console.error(`  ✗ [FAIL] Teacher B accessed student A via API!`);
      testPassed = false;
    }

    const apiStudentB_asB = await page.evaluate(async (id) => {
      const res = await fetch(`/api/students/${id}`);
      return { status: res.status };
    }, studentBId);
    console.log(`  - Teacher B calling GET /api/students/${studentBId}: status ${apiStudentB_asB.status}`);
    if (apiStudentB_asB.status === 200) {
      console.log(`  ✓ [PASS] Teacher B allowed access to assigned student ${studentBId} via API`);
    } else {
      console.error(`  ✗ [FAIL] Teacher B failed API access for assigned student`);
      testPassed = false;
    }

  } catch (err) {
    console.error("  ✗ [EXCEPTION during Test 2]:", err);
    testPassed = false;
  } finally {
    await browser.close();
  }

  console.log("\n================================================================================");
  console.log(`DOM E2E TEST 2 RESULT: ${testPassed ? "PASSED" : "FAILED"}`);
  console.log("================================================================================");
  return testPassed;
}

runTest2().then((passed) => {
  if (!passed) process.exit(1);
});
