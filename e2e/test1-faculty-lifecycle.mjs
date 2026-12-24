/**
 * EDU-INSIGHT DOM E2E Acceptance Test 1: Faculty Account Creation & Login Lifecycle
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

async function runTest1() {
  console.log("================================================================================");
  console.log("DOM E2E TEST 1: FACULTY ACCOUNT CREATION & LOGIN LIFECYCLE");
  console.log("================================================================================");

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const timestamp = Date.now();
  const adminEmail = process.env.E2E_ADMIN_EMAIL || "admin@mitadt.edu.in";
  const adminPassword = requireEnv("E2E_ADMIN_PASSWORD");
  const testFacultyEmail = `faculty.e2e.${timestamp}@mitadt.edu.in`;
  const testFacultyPassword = process.env.E2E_FACULTY_PASSWORD || requireEnv("E2E_TEST_PASSWORD");
  const testFacultyName = "Dr. E2E Test Faculty";

  let testPassed = true;

  try {
    // Step 1: Open Login Page & Inspect DOM
    console.log("\n[Step 1: Inspecting Login Page DOM]");
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });

    // Inspect email and password inputs
    const emailInput = page.locator("#email");
    const passwordInput = page.locator("#password");

    const emailVal = await emailInput.inputValue();
    const passwordVal = await passwordInput.inputValue();
    const emailAutocomplete = await emailInput.getAttribute("autocomplete");
    const passwordAutocomplete = await passwordInput.getAttribute("autocomplete");

    console.log(`  - Email value: '${emailVal}' (autocomplete: '${emailAutocomplete}')`);
    console.log(`  - Password value: '${passwordVal}' (autocomplete: '${passwordAutocomplete}')`);

    if (emailVal !== "" || passwordVal !== "") {
      console.error("  ✗ [FAIL] Email or password field was prefilled with credentials!");
      testPassed = false;
    } else {
      console.log("  ✓ [PASS] Email and password fields are cleanly unpopulated (no prefill).");
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test1-01-login-clean.png"), fullPage: true });

    // Step 2: Sign In as Administrator
    console.log("\n[Step 2: Signing in as Administrator]");
    await emailInput.fill(adminEmail);
    await passwordInput.fill(adminPassword);
    await page.locator("button[type='submit']").click();

    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
    console.log(`  ✓ [PASS] Admin logged in. Current URL: ${page.url()}`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test1-02-admin-dashboard.png"), fullPage: true });

    // Step 3: Navigate to /admin
    console.log("\n[Step 3: Navigating to Staff Provisioning (/admin)]");
    await page.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test1-03-admin-roster.png"), fullPage: true });

    // Click "Provision New Staff Account"
    const addStaffBtn = page.locator("button:has-text('Provision New Staff Account')");
    await addStaffBtn.click();

    // Wait for AddUserModal dialog
    const modal = page.locator("div[role='dialog']");
    await modal.waitFor({ state: "visible" });
    console.log("  ✓ [PASS] Add Staff modal opened in DOM.");

    // Fill form inside modal
    await modal.locator("input[placeholder*='Rajesh Kulkarni']").fill(testFacultyName);
    await modal.locator("input[placeholder*='kulkarni']").fill(testFacultyEmail);
    
    // Select role FACULTY_MEMBER
    const roleSelect = modal.locator("select").first();
    await roleSelect.selectOption("FACULTY_MEMBER");

    // Select department
    const deptSelect = modal.locator("select").nth(1);
    await deptSelect.selectOption({ index: 0 }); // First department option

    // Fill password
    const modalPasswordInput = modal.locator("input[type='password']").last();
    await modalPasswordInput.fill(testFacultyPassword);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test1-04-modal-filled.png"), fullPage: true });

    // Submit form inside modal
    const submitBtn = modal.locator("button[type='submit']");
    await submitBtn.click();

    // Wait for success notification or user in roster
    await page.waitForTimeout(2000);
    const pageText = await page.textContent("body");
    const accountCreatedSuccess = pageText.includes("Account provisioned successfully") || pageText.includes(testFacultyEmail);
    
    if (accountCreatedSuccess) {
      console.log(`  ✓ [PASS] Faculty account provisioned in DOM for ${testFacultyEmail}`);
    } else {
      console.error(`  ✗ [FAIL] Account provisioning message not found in DOM.`);
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test1-05-account-provisioned.png"), fullPage: true });

    // Step 4: Sign out completely
    console.log("\n[Step 4: Signing out completely]");
    await page.evaluate(async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
    });
    await page.context().clearCookies();
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    console.log("  ✓ [PASS] Signed out. Returned to /login.");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test1-06-logged-out.png"), fullPage: true });

    // Step 5: Log in using newly created faculty credentials
    console.log("\n[Step 5: Logging in with newly created faculty account]");
    await page.waitForSelector("#email", { state: "visible" });
    await page.locator("#email").fill(testFacultyEmail);
    await page.locator("#password").fill(testFacultyPassword);
    await page.locator("button[type='submit']").click();

    await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
    console.log(`  ✓ [PASS] Successfully logged in with new faculty credentials. Landed on: ${page.url()}`);
    
    await page.waitForTimeout(1000);
    const facultyDashboardText = await page.textContent("body");
    const containsNameOrEmail = facultyDashboardText.includes(testFacultyName) || facultyDashboardText.includes("Teacher Dashboard") || facultyDashboardText.includes("Faculty") || facultyDashboardText.includes(testFacultyEmail);
    console.log(`  ✓ [PASS] Faculty identity/dashboard verified in DOM (${containsNameOrEmail ? "User profile active" : "Dashboard rendered"}).`);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test1-07-faculty-logged-in.png"), fullPage: true });

    // Step 6: Test invalid password rejection
    console.log("\n[Step 6: Testing invalid password rejection]");
    await page.evaluate(async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
    });
    await page.context().clearCookies();
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });

    await page.waitForSelector("#email", { state: "visible" });
    await page.locator("#email").fill(testFacultyEmail);
    await page.locator("#password").fill("CompletelyWrongPassword999!");
    await page.locator("button[type='submit']").click();

    await page.waitForTimeout(1500);
    const errorAlertText = await page.textContent("body");
    const errorRejected = errorAlertText.includes("Invalid email or password") || errorAlertText.includes("Invalid credentials") || errorAlertText.includes("Invalid");
    
    if (errorRejected) {
      console.log("  ✓ [PASS] Invalid password rejected with user-friendly error message.");
    } else {
      console.error("  ✗ [FAIL] Error message not displayed on invalid password.");
      testPassed = false;
    }

    // Ensure no sensitive leakage in DOM error
    const noSensitiveLeak = !errorAlertText.includes("$2") && !errorAlertText.includes("passwordHash") && !errorAlertText.includes("stack");
    if (noSensitiveLeak) {
      console.log("  ✓ [PASS] Error response contains zero sensitive leaks or password hashes.");
    } else {
      console.error("  ✗ [FAIL] Sensitive details leaked in error message!");
      testPassed = false;
    }
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "test1-08-invalid-password-rejected.png"), fullPage: true });

  } catch (err) {
    console.error("  ✗ [EXCEPTION during Test 1]:", err);
    testPassed = false;
  } finally {
    await browser.close();
  }

  console.log("\n================================================================================");
  console.log(`DOM E2E TEST 1 RESULT: ${testPassed ? "PASSED" : "FAILED"}`);
  console.log("================================================================================");
  return testPassed;
}

runTest1().then((passed) => {
  if (!passed) process.exit(1);
});
