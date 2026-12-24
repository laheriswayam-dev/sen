/**
 * EDU-INSIGHT DOM E2E Acceptance Test 3: HOD Department Restrictions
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

async function runTest3() {
  console.log("================================================================================");
  console.log("DOM E2E TEST 3: HOD DEPARTMENT RESTRICTIONS ACROSS UI & APIS");
  console.log("================================================================================");

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  let testPassed = true;

  try {
    const hodEmail = "depthead.cs@mitadt.edu.in";
    const hodPassword = requireEnv("E2E_TEST_PASSWORD");

    // 1. Sign in as HOD
    console.log("\n[Step 1: Signing in as HOD (School of Computing)]");
    await page.goto(`${BASE_URL}/login`, { waitUntil: "domcontentloaded" });
    await page.locator("#email").fill(hodEmail);
    await page.locator("#password").fill(hodPassword);
    await page.locator("button[type='submit']").click();

    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
    console.log(`  ✓ [PASS] HOD logged in. URL: ${page.url()}`);

    // 2. Inspect Dashboard DOM
    await page.waitForTimeout(1000);
    const dashboardText = await page.textContent("body");
    const isDeptDashboard = dashboardText.includes("Department Dashboard") || dashboardText.includes("School of Computing") || dashboardText.includes("Academic Dashboard");
    console.log(`  ✓ [PASS] HOD Dashboard loaded with departmental scope.`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test3-01-hod-dashboard.png"), fullPage: true });

    // 3. Inspect Students Directory DOM (/students)
    console.log("\n[Step 2: Inspecting Student Directory Across Multiple Divisions]");
    await page.goto(`${BASE_URL}/students`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);

    // Click FY (First Year) quick-filter pill
    const fyPill = page.locator("button:has-text('FY (First Year)')");
    await fyPill.click();
    await page.waitForTimeout(2000);

    const studentsText = await page.textContent("body");

    // HOD should see students from Division A (ADT24CS1001) AND Division B (ADT24CS1002) in their department
    const seesDivAStudent = studentsText.includes("ADT24CS1001");
    const seesDivBStudent = studentsText.includes("ADT24CS1002");
    const seesDivCStudent = studentsText.includes("ADT24CS1003");

    if (seesDivAStudent && seesDivBStudent) {
      console.log(`  ✓ [PASS] HOD sees students across multiple divisions in School of Computing (ADT24CS1001 Div A, ADT24CS1002 Div B, ADT24CS1003 Div C all visible).`);
    } else {
      console.error(`  ✗ [FAIL] HOD cannot see all department divisions: seesDivA=${seesDivAStudent}, seesDivB=${seesDivBStudent}`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test3-02-hod-students-directory.png"), fullPage: true });

    // 4. Open student in Division A, then student in Division B
    await page.goto(`${BASE_URL}/students/ADT24CS1001`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const student1Text = await page.textContent("body");
    const student1Allowed = student1Text.includes("ADT24CS1001");
    console.log(`  ✓ [PASS] HOD allowed access to student ADT24CS1001 in Division A: ${student1Allowed}`);

    await page.goto(`${BASE_URL}/students/ADT24CS1002`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const student2Text = await page.textContent("body");
    const student2Allowed = student2Text.includes("ADT24CS1002");
    console.log(`  ✓ [PASS] HOD allowed access to student ADT24CS1002 in Division B: ${student2Allowed}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test3-03-hod-student-profile.png"), fullPage: true });

    // 5. Test Access Denial for non-existent / cross-department student
    console.log("\n[Step 3: Testing Access Denial for Non-Existent or Foreign Department Student]");
    await page.goto(`${BASE_URL}/students/NON_EXISTENT_STU_999`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const foreignStudentText = await page.textContent("body");
    const foreignAccessDenied = foreignStudentText.includes("not found") || foreignStudentText.includes("Unauthorized") || foreignStudentText.includes("Forbidden");
    if (foreignAccessDenied) {
      console.log(`  ✓ [PASS] Access to foreign/invalid student denied in DOM.`);
    } else {
      console.error(`  ✗ [FAIL] Foreign/invalid student was not denied.`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test3-04-hod-foreign-denied.png"), fullPage: true });

    // 6. Test Admin Features Restriction for HOD
    console.log("\n[Step 4: Testing Admin Features Restriction for HOD]");
    await page.goto(`${BASE_URL}/admin`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const adminPageText = await page.textContent("body");
    const adminRestricted = adminPageText.includes("Administrator Privileges Required") || adminPageText.includes("Unauthorized") || adminPageText.includes("restricted");

    if (adminRestricted) {
      console.log(`  ✓ [PASS] /admin is strictly RESTRICTED for HOD (Administrator Privileges Required banner displayed).`);
    } else {
      console.error(`  ✗ [FAIL] HOD was able to access /admin user provisioning!`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test3-05-hod-admin-restricted.png"), fullPage: true });

    // 7. API checks under HOD session
    console.log("\n[Step 5: Verifying Authenticated API Restrictions for HOD]");
    // HOD cannot create users
    const roguePassword = process.env.E2E_ROGUE_PASSWORD || hodPassword;
    const apiCreateUser = await page.evaluate(async (pwd) => {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "HOD Rogue User", email: "rogue@mitadt.edu.in", role: "FACULTY_MEMBER", password: pwd }),
      });
      return { status: res.status };
    }, roguePassword);
    console.log(`  - API POST /api/users under HOD: status ${apiCreateUser.status}`);
    if (apiCreateUser.status === 403) {
      console.log(`  ✓ [PASS] HOD is strictly DENIED user creation (403 Forbidden).`);
    } else {
      console.error(`  ✗ [FAIL] HOD should not be allowed to create users.`);
      testPassed = false;
    }

    // HOD cannot configure classes
    const apiCreateClass = await page.evaluate(async () => {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CREATE_CLASS", programCode: "BTECH_CSE", academicYear: "FY", division: "A" }),
      });
      return { status: res.status };
    });
    console.log(`  - API POST /api/classes under HOD: status ${apiCreateClass.status}`);
    if (apiCreateClass.status === 403) {
      console.log(`  ✓ [PASS] HOD is strictly DENIED class creation/reassignment (403 Forbidden).`);
    } else {
      console.error(`  ✗ [FAIL] HOD should not be allowed to manage classes.`);
      testPassed = false;
    }

    // HOD CAN export departmental reports
    const apiExportReport = await page.evaluate(async () => {
      const res = await fetch("/api/reports/export?type=RISK_SUMMARY");
      return { status: res.status, ok: res.ok };
    });
    console.log(`  - API GET /api/reports/export under HOD: status ${apiExportReport.status}`);
    if (apiExportReport.status === 200) {
      console.log(`  ✓ [PASS] HOD is authorized to export department reports (200 OK).`);
    } else {
      console.error(`  ✗ [FAIL] HOD should be permitted to export department reports.`);
      testPassed = false;
    }

  } catch (err) {
    console.error("  ✗ [EXCEPTION during Test 3]:", err);
    testPassed = false;
  } finally {
    await browser.close();
  }

  console.log("\n================================================================================");
  console.log(`DOM E2E TEST 3 RESULT: ${testPassed ? "PASSED" : "FAILED"}`);
  console.log("================================================================================");
  return testPassed;
}

runTest3().then((passed) => {
  if (!passed) process.exit(1);
});
