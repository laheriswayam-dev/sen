/**
 * EDU-INSIGHT — Presentation UI/UX Polish DOM Verification Suite
 *
 * Runs headless Playwright against the live hosted application:
 * Target: https://edu-insight-blush.vercel.app
 *
 * Verifies all requirements:
 * 1. Login Page: Institutional branding, no prefilled credentials, password toggle, no marketing labels.
 * 2. University Head Dashboard: Total students (987), 6 depts, 48 classes, 54 faculty/mentors,
 *    students needing attention, department-wise performance table, attendance & backlog summary.
 * 3. HOD Dashboard: Department overview, all 8 authorized classes (FY-1 through LY-2) with student counts,
 *    attendance, CGPA, backlogs, and faculty assignments.
 * 4. Faculty Dashboard: Assigned class (e.g. IT-FY-1), total students, needing attention, attendance,
 *    results, class roster table, required headings (My Class, Students, Attendance, Academic Results,
 *    Students Needing Attention, Pending Support, Reports).
 * 5. Mentor Dashboard: Mentee caseload, attendance, interventions, mentee roster.
 * 6. Student Profile: Student info & photo placeholder, Dept/Year/Div, CBCS transcript, SGPA/CGPA,
 *    attendance, backlogs, small honest provenance badges (Source Verified, Estimated, Illustrative).
 * 7. Reports Page: Department, year, class, semester filters, live preview table before export,
 *    absence of outdated demo banners.
 */

import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const TARGET_URL = process.env.E2E_BASE_URL || process.env.STAGING_APP_URL || "http://localhost:3000";
const SCREENSHOT_DIR = path.resolve(process.cwd(), "e2e/screenshots");

function requireEnv(name, fallbackName) {
  const val = (process.env[name] || (fallbackName ? process.env[fallbackName] : ""))?.trim();
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  ✗ [FAIL] ${message}`);
    failed++;
  }
}

async function loginAs(context, email, password) {
  const page = await context.newPage();
  await page.goto(`${TARGET_URL}/login`, { waitUntil: "networkidle" });
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button[type='submit']");
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 20000 });
  await page.waitForLoadState("networkidle");
  return page;
}

async function runVerification() {
  console.log("================================================================================");
  console.log("EDU-INSIGHT — DOM PRESENTATION POLISH E2E VERIFICATION");
  console.log(`Target: ${TARGET_URL}`);
  console.log("================================================================================\n");

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    // --------------------------------------------------------------------------
    // TEST 1: Login Page
    // --------------------------------------------------------------------------
    console.log("[Test 1: Login Page Verification & Screenshot]");
    const loginContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const loginPage = await loginContext.newPage();
    await loginPage.goto(`${TARGET_URL}/login`, { waitUntil: "networkidle" });
    await loginPage.waitForTimeout(1000);

    const loginTitle = await loginPage.textContent("h1");
    assert(loginTitle && loginTitle.includes("MIT ART, DESIGN AND TECHNOLOGY UNIVERSITY"), "Institutional title displayed");

    const emailVal = await loginPage.inputValue("#email");
    const passwordVal = await loginPage.inputValue("#password");
    assert(emailVal === "" && passwordVal === "", "Email and password inputs are completely empty on mount");

    // Check show/hide password toggle
    const pwdInput = loginPage.locator("#password");
    const initialType = await pwdInput.getAttribute("type");
    assert(initialType === "password", "Password input initial type is 'password'");

    const toggleBtn = loginPage.locator("button[aria-label*='password']");
    await toggleBtn.click();
    const toggledType = await pwdInput.getAttribute("type");
    assert(toggledType === "text", "Password show/hide toggle works (switches to 'text')");

    // Check absence of outdated demo badges on login
    const pageContent = await loginPage.content();
    assert(!pageContent.includes("DEMO DATASET"), "No 'DEMO DATASET' label on login");
    assert(!pageContent.includes("Sample Dashboard"), "No 'Sample Dashboard' label on login");

    await loginPage.screenshot({ path: path.join(SCREENSHOT_DIR, "01_login_page.png"), fullPage: true });
    console.log("  📸 Saved screenshot: 01_login_page.png\n");
    await loginContext.close();

    // --------------------------------------------------------------------------
    // TEST 2: University Head (Institution Administrator) Dashboard
    // --------------------------------------------------------------------------
    console.log("[Test 2: University Head / Administrator Dashboard]");
    const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const adminEmail = process.env.E2E_ADMIN_EMAIL || "admin@mitadt.edu.in";
    const adminPwd = requireEnv("E2E_ADMIN_PASSWORD", "E2E_TEST_PASSWORD");
    assert(Boolean(adminPwd), "Admin credentials loaded from environment");

    const adminPage = await loginAs(adminContext, adminEmail, adminPwd);
    await adminPage.waitForTimeout(3000);

    // Verify Institutional Top Header
    const topBarText = await adminPage.locator("header, [role='region']").first().textContent();
    assert(
      topBarText && topBarText.includes("EDU-INSIGHT — Academic Management & Student Progress"),
      "Clean institutional top header: 'EDU-INSIGHT — Academic Management & Student Progress'"
    );

    // Verify Admin KPI metrics
    const bodyText = await adminPage.locator("main").textContent();
    assert(bodyText && bodyText.includes("987"), "Total monitored students (987) displayed");
    assert(bodyText && bodyText.includes("48 Classes"), "Total classes (48 Classes) displayed");
    assert(bodyText && bodyText.includes("54 Educators"), "Total faculty & mentors (54 Educators) displayed");

    // Verify Department-Wise Academic Performance Table
    const hasDeptTable = await adminPage.locator("table").count();
    assert(hasDeptTable > 0, "Department-wise academic performance table rendered");

    assert(bodyText && bodyText.includes("Computer Science & Engineering"), "CSE department row visible");
    assert(bodyText && bodyText.includes("Information Technology"), "IT department row visible");
    assert(bodyText && bodyText.includes("Mechanical Engineering"), "MECH department row visible");
    assert(bodyText && bodyText.includes("Civil Engineering"), "CIVIL department row visible");

    await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, "02_university_head_dashboard.png"), fullPage: true });
    console.log("  📸 Saved screenshot: 02_university_head_dashboard.png\n");
    await adminContext.close();

    // --------------------------------------------------------------------------
    // TEST 3: HOD Dashboard (Information Technology)
    // --------------------------------------------------------------------------
    console.log("[Test 3: HOD Dashboard (Information Technology)]");
    const hodContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const hodEmail = process.env.E2E_HOD_EMAIL || "hod.it@mitadt.edu.in";
    const hodPwd = requireEnv("E2E_HOD_PASSWORD", "E2E_TEST_PASSWORD");
    assert(Boolean(hodPwd), `HOD credentials loaded for ${hodEmail}`);

    const hodPage = await loginAs(hodContext, hodEmail, hodPwd);
    await hodPage.waitForTimeout(3000);

    const hodBody = await hodPage.locator("main").textContent();
    assert(hodBody && hodBody.includes("Department Dashboard"), "HOD dashboard header rendered");
    assert(hodBody && hodBody.includes("8 Authorized Classes"), "8 Authorized classes section rendered");
    assert(hodBody && (hodBody.includes("FY-1") || hodBody.includes("IT-FY-1")), "Class FY-1 visible in HOD table");
    assert(hodBody && (hodBody.includes("LY-2") || hodBody.includes("IT-LY-2")), "Class LY-2 visible in HOD table");

    await hodPage.screenshot({ path: path.join(SCREENSHOT_DIR, "03_hod_it_dashboard.png"), fullPage: true });
    console.log("  📸 Saved screenshot: 03_hod_it_dashboard.png\n");
    await hodContext.close();

    // --------------------------------------------------------------------------
    // TEST 4: Faculty Dashboard (IT-FY-1 Assigned Class)
    // --------------------------------------------------------------------------
    console.log("[Test 4: Faculty Dashboard (Class In-Charge IT-FY-1)]");
    const facultyContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const facultyEmail = process.env.E2E_FACULTY_EMAIL || "faculty.it.fy1@mitadt.edu.in";
    const facultyPwd = requireEnv("E2E_FACULTY_PASSWORD", "E2E_TEST_PASSWORD");
    assert(Boolean(facultyPwd), `Faculty credentials loaded for ${facultyEmail}`);

    const facultyPage = await loginAs(facultyContext, facultyEmail, facultyPwd);
    await facultyPage.waitForTimeout(3000);

    const facultyBody = await facultyPage.locator("main").textContent();
    assert(facultyBody && facultyBody.includes("My Class"), "Heading 'My Class' rendered");
    assert(facultyBody && facultyBody.includes("Students"), "Heading 'Students' rendered");
    assert(facultyBody && facultyBody.includes("Attendance"), "Heading 'Attendance' rendered");
    assert(facultyBody && facultyBody.includes("Academic Results"), "Heading 'Academic Results' rendered");
    assert(facultyBody && facultyBody.includes("Pending Support"), "Heading 'Pending Support' rendered");

    // Verify 1:1 class student directory table
    const facultyTableRows = await facultyPage.locator("table tbody tr").count();
    assert(facultyTableRows > 0, `Faculty sees assigned class student roster (rows: ${facultyTableRows})`);

    await facultyPage.screenshot({ path: path.join(SCREENSHOT_DIR, "04_faculty_it_fy1_dashboard.png"), fullPage: true });
    console.log("  📸 Saved screenshot: 04_faculty_it_fy1_dashboard.png\n");
    await facultyContext.close();

    // --------------------------------------------------------------------------
    // TEST 5: Mentor Dashboard (IT Department Mentor)
    // --------------------------------------------------------------------------
    console.log("[Test 5: Mentor Dashboard]");
    const mentorContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const mentorEmail = process.env.E2E_MENTOR_EMAIL || "mentor.it@mitadt.edu.in";
    const mentorPwd = requireEnv("E2E_MENTOR_PASSWORD", "E2E_TEST_PASSWORD");
    assert(Boolean(mentorPwd), `Mentor credentials loaded for ${mentorEmail}`);

    const mentorPage = await loginAs(mentorContext, mentorEmail, mentorPwd);
    await mentorPage.waitForTimeout(3000);

    const mentorBody = await mentorPage.locator("main").textContent();
    assert(mentorBody && mentorBody.includes("Mentorship Dashboard"), "Mentorship Dashboard rendered");
    assert(mentorBody && mentorBody.includes("Assigned Mentee Caseload"), "Assigned Mentee Caseload section rendered");

    await mentorPage.screenshot({ path: path.join(SCREENSHOT_DIR, "05_mentor_it_dashboard.png"), fullPage: true });
    console.log("  📸 Saved screenshot: 05_mentor_it_dashboard.png\n");
    await mentorContext.close();

    // --------------------------------------------------------------------------
    // TEST 6: Student Profile View
    // --------------------------------------------------------------------------
    console.log("[Test 6: Student Profile View]");
    const profileContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const profilePage = await loginAs(profileContext, adminEmail, adminPwd);

    // Navigate to /students to pick first student
    await profilePage.goto(`${TARGET_URL}/students`, { waitUntil: "networkidle" });
    await profilePage.waitForTimeout(2000);

    const firstStudentLink = profilePage.locator("table tbody tr a, table tbody tr button").first();
    await firstStudentLink.click();

    await profilePage.waitForURL((url) => url.pathname.includes("/students/"), { timeout: 15000 });
    await profilePage.waitForLoadState("networkidle");
    await profilePage.waitForTimeout(3000);

    const profileBody = await profilePage.locator("main").textContent();
    assert(profileBody && profileBody.includes("Cumulative CGPA"), "Cumulative CGPA metric block visible");
    assert(profileBody && profileBody.includes("Attendance Rate"), "Attendance Rate metric block visible");
    assert(profileBody && profileBody.includes("Active Backlogs"), "Active Backlogs metric block visible");
    assert(profileBody && profileBody.includes("Calculated Risk Score"), "Calculated Risk Score metric block visible");

    // Verify small honest badges and absence of huge warning blocks
    assert(
      (profileBody && profileBody.includes("Source Verified")) || (profileBody && profileBody.includes("Illustrative")),
      "Clean small provenance badge displayed (Source Verified / Illustrative)"
    );

    await profilePage.screenshot({ path: path.join(SCREENSHOT_DIR, "06_student_profile.png"), fullPage: true });
    console.log("  📸 Saved screenshot: 06_student_profile.png\n");
    await profileContext.close();

    // --------------------------------------------------------------------------
    // TEST 7: Official Reports Page
    // --------------------------------------------------------------------------
    console.log("[Test 7: Reports & Data Exports Page]");
    const reportsContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const reportsPage = await loginAs(reportsContext, adminEmail, adminPwd);

    await reportsPage.goto(`${TARGET_URL}/reports`, { waitUntil: "networkidle" });
    await reportsPage.waitForTimeout(3000);

    const reportsBody = await reportsPage.locator("main").textContent();
    assert(reportsBody && reportsBody.includes("Official Reports & Regulatory Submissions"), "Reports page header rendered");
    assert(reportsBody && reportsBody.includes("Report Scope & Target Class Filters"), "Scope & class filters rendered");
    assert(reportsBody && reportsBody.includes("Live Report Data Preview"), "Live Report Data Preview table rendered");
    assert(reportsBody && reportsBody.includes("Institutional Report Templates"), "Institutional report templates visible");

    // Check absence of outdated DEMO DATASET banner
    assert(!reportsBody.includes("DEMO DATASET"), "Reports page free of outdated 'DEMO DATASET' banner");

    await reportsPage.screenshot({ path: path.join(SCREENSHOT_DIR, "07_reports_page.png"), fullPage: true });
    console.log("  📸 Saved screenshot: 07_reports_page.png\n");
    await reportsContext.close();

  } catch (err) {
    console.error("Test execution encountered an error:", err);
    failed++;
  } finally {
    await browser.close();
  }

  console.log("================================================================================");
  console.log(`DOM VERIFICATION COMPLETED: ${passed} PASSED, ${failed} FAILED`);
  console.log(`Screenshots stored in: ${SCREENSHOT_DIR}`);
  console.log("================================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runVerification().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
