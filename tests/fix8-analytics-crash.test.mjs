/**
 * EDU-INSIGHT — FIX 8 REGRESSION TEST SUITE
 * Risk & Trends (/analytics) Client-Side Crash Prevention & Safe Department Data Mapping
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

// Load local env for auth signing
for (const envFile of [".env.production.local", ".env.local", ".env"]) {
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) {
        const idx = trimmed.indexOf("=");
        if (idx > 0) {
          const key = trimmed.slice(0, idx).trim();
          let val = trimmed.slice(idx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          if (!process.env[key]) process.env[key] = val;
        }
      }
    }
  }
}

import { signSessionToken } from "../src/lib/auth/jwt.ts";

/**
 * Pure helper mirroring the exact mapping implementation inside CohortPerformanceExplorer
 */
function mapDeptBarData(deptData) {
  return deptData.map((d) => {
    const rawDeptName = d.department || d.name || d.code || "Unknown";
    const displayName = rawDeptName.trim() || "Unknown";
    const stableId = d.code || d.department || d.name || "Unknown";
    const value = d.total ?? d.studentCount ?? 0;
    const secondaryValue = d.avgGpa ?? d.averageCgpa ?? 0;

    return {
      id: stableId,
      label: displayName.length > 15 ? displayName.split(" ")[0] : displayName,
      value,
      secondaryValue,
    };
  });
}

test("Fix 8.1 — Authoritative API department objects map correctly", () => {
  const authoritativeInput = [
    {
      code: "CSE",
      name: "Computer Science & Engineering",
      classCount: 8,
      studentCount: 240,
      criticalRiskCount: 12,
      moderateRiskCount: 35,
      needingAttentionCount: 47,
      averageAttendance: 82.4,
      averageCgpa: 7.85,
      totalBacklogs: 18,
      studentsWithBacklogsCount: 14,
      hodName: "Dr. Rajesh Sharma",
      hodEmail: "depthead.cs@mitadt.edu.in",
    },
    {
      code: "IT",
      name: "Information Technology",
      classCount: 8,
      studentCount: 180,
      criticalRiskCount: 8,
      moderateRiskCount: 22,
      needingAttentionCount: 30,
      averageAttendance: 85.1,
      averageCgpa: 8.12,
      totalBacklogs: 5,
      studentsWithBacklogsCount: 4,
      hodName: "Dr. Priya Patil",
      hodEmail: "hod.it@mitadt.edu.in",
    },
  ];

  const result = mapDeptBarData(authoritativeInput);
  assert.equal(result.length, 2);

  // First item checks
  assert.equal(result[0].id, "CSE", "Prefers stable code as ID");
  assert.equal(result[0].label, "Computer", "Shortens names > 15 chars");
  assert.equal(result[0].value, 240, "Maps studentCount to value");
  assert.equal(result[0].secondaryValue, 7.85, "Maps averageCgpa to secondaryValue");

  // Second item checks
  assert.equal(result[1].id, "IT", "Prefers stable code as ID");
  assert.equal(result[1].label, "Information", "Shortens names > 15 chars");
  assert.equal(result[1].value, 180, "Maps studentCount to value");
  assert.equal(result[1].secondaryValue, 8.12, "Maps averageCgpa to secondaryValue");
});

test("Fix 8.2 — Legacy department objects map correctly", () => {
  const legacyInput = [
    {
      department: "Civil Engineering",
      total: 120,
      avgGpa: 6.95,
      avgAttendance: 78.5,
    },
    {
      department: "Applied Sciences",
      total: 95,
      avgGpa: 7.2,
      avgAttendance: 81.0,
    },
  ];

  const result = mapDeptBarData(legacyInput);
  assert.equal(result.length, 2);

  assert.equal(result[0].id, "Civil Engineering");
  assert.equal(result[0].label, "Civil");
  assert.equal(result[0].value, 120);
  assert.equal(result[0].secondaryValue, 6.95);

  assert.equal(result[1].id, "Applied Sciences");
  assert.equal(result[1].label, "Applied");
  assert.equal(result[1].value, 95);
  assert.equal(result[1].secondaryValue, 7.2);
});

test("Fix 8.3 — Empty objects and missing optional fields default safely", () => {
  const sparseInput = [{}, { code: "BBA" }, { studentCount: 50 }];

  const result = mapDeptBarData(sparseInput);
  assert.equal(result.length, 3);

  // Fully empty object
  assert.equal(result[0].id, "Unknown");
  assert.equal(result[0].label, "Unknown");
  assert.equal(result[0].value, 0);
  assert.equal(result[0].secondaryValue, 0);

  // Object with only code
  assert.equal(result[1].id, "BBA");
  assert.equal(result[1].label, "BBA");
  assert.equal(result[1].value, 0);
  assert.equal(result[1].secondaryValue, 0);

  // Object with only studentCount
  assert.equal(result[2].id, "Unknown");
  assert.equal(result[2].label, "Unknown");
  assert.equal(result[2].value, 50);
  assert.equal(result[2].secondaryValue, 0);
});

test("Fix 8.4 — Missing, null, or empty department names never cause runtime exceptions", () => {
  const malformedInput = [
    { department: null, name: undefined, code: null },
    { department: "", name: "   ", code: "" },
    { department: undefined },
  ];

  assert.doesNotThrow(() => {
    const result = mapDeptBarData(malformedInput);
    assert.equal(result.length, 3);
    for (const item of result) {
      assert.equal(typeof item.id, "string");
      assert.equal(typeof item.label, "string");
      assert.equal(typeof item.value, "number");
      assert.equal(typeof item.secondaryValue, "number");
    }
  });
});

test("Fix 8.5 — Source code strictly maintains proper typing with no 'any' keyword", () => {
  const sourcePath = path.resolve("src/components/analytics/cohort-performance-explorer.tsx");
  const content = fs.readFileSync(sourcePath, "utf8");

  // Confirm no 'any' is introduced in CohortPerformanceExplorer
  assert.ok(!content.includes(": any"), "Must not introduce : any in cohort-performance-explorer.tsx");
  assert.ok(!content.includes("as any"), "Must not introduce as any in cohort-performance-explorer.tsx");

  // Confirm defensive department fallback chain exists
  assert.ok(
    content.includes("d.department || d.name || d.code || \"Unknown\""),
    "Must implement complete fallback chain for department name"
  );
  assert.ok(
    content.includes("d.total ?? d.studentCount ?? 0"),
    "Must implement total ?? studentCount fallback"
  );
  assert.ok(
    content.includes("d.avgGpa ?? d.averageCgpa ?? 0"),
    "Must implement avgGpa ?? averageCgpa fallback"
  );
});

// Helper for browser verification
async function runBrowserVerification(role, email) {
  const token = await signSessionToken({
    userId: `usr_test_${role}`,
    email,
    role,
    institutionId: "inst_001",
    name: `Test ${role}`,
  });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();

  await context.addCookies([
    {
      name: "edu_insight_session",
      value: token,
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  const page = await context.newPage();
  const uncaughtErrors = [];

  page.on("pageerror", (err) => {
    uncaughtErrors.push(err);
  });

  return { browser, page, uncaughtErrors };
}

test("Fix 8.6 — Browser E2E: INSTITUTION_ADMIN sidebar navigation renders /analytics without crash", async () => {
  const { browser, page, uncaughtErrors } = await runBrowserVerification(
    "INSTITUTION_ADMIN",
    "admin@mitadt.edu.in"
  );

  try {
    // Start on dashboard
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });

    // Click Risk & Trends in sidebar
    const riskLink = page.locator('a[href="/analytics"]').first();
    await riskLink.click();

    // Wait for analytics page and data load
    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await page.waitForSelector("text=Department Enrollment Breakdown", { timeout: 15000 });

    const bodyText = await page.textContent("body");
    assert.ok(
      !bodyText.includes("Application error: a client-side exception has occurred"),
      "Must not display client-side application error"
    );
    assert.equal(uncaughtErrors.length, 0, `Expected 0 uncaught exceptions, got: ${uncaughtErrors.map(e => e.message).join("; ")}`);

    // Verify charts render
    const chart = page.locator('svg[aria-label="Bar chart"]').first();
    await chart.waitFor({ state: "visible", timeout: 15000 });
    assert.ok(await chart.isVisible(), "InteractiveBarChart must render SVG");
  } finally {
    await browser.close();
  }
});

test("Fix 8.7 — Browser E2E: INSTITUTION_ADMIN direct URL navigation loads /analytics cleanly", async () => {
  const { browser, page, uncaughtErrors } = await runBrowserVerification(
    "INSTITUTION_ADMIN",
    "admin@mitadt.edu.in"
  );

  try {
    await page.goto("http://localhost:3000/analytics", { waitUntil: "networkidle" });
    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await page.waitForSelector("text=Department Enrollment Breakdown", { timeout: 15000 });

    const bodyText = await page.textContent("body");
    assert.ok(
      !bodyText.includes("Application error: a client-side exception has occurred"),
      "Must not display client-side application error"
    );
    assert.equal(uncaughtErrors.length, 0, `Expected 0 uncaught exceptions, got: ${uncaughtErrors.map(e => e.message).join("; ")}`);

    const chart = page.locator('svg[aria-label="Bar chart"]').first();
    await chart.waitFor({ state: "visible", timeout: 15000 });
    assert.ok(await chart.isVisible(), "InteractiveBarChart must render SVG");
  } finally {
    await browser.close();
  }
});

test("Fix 8.8 — Browser E2E: DEPARTMENT_HEAD sidebar navigation renders /analytics without crash", async () => {
  const { browser, page, uncaughtErrors } = await runBrowserVerification(
    "DEPARTMENT_HEAD",
    "depthead.cs@mitadt.edu.in"
  );

  try {
    await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });

    const riskLink = page.locator('a[href="/analytics"]').first();
    await riskLink.click();

    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await page.waitForSelector("text=Department Enrollment Breakdown", { timeout: 15000 });

    const bodyText = await page.textContent("body");
    assert.ok(
      !bodyText.includes("Application error: a client-side exception has occurred"),
      "Must not display client-side application error"
    );
    assert.equal(uncaughtErrors.length, 0, `Expected 0 uncaught exceptions, got: ${uncaughtErrors.map(e => e.message).join("; ")}`);

    const chart = page.locator('svg[aria-label="Bar chart"]').first();
    await chart.waitFor({ state: "visible", timeout: 15000 });
    assert.ok(await chart.isVisible(), "InteractiveBarChart must render SVG");
  } finally {
    await browser.close();
  }
});

test("Fix 8.9 — Browser E2E: DEPARTMENT_HEAD direct URL navigation loads /analytics cleanly", async () => {
  const { browser, page, uncaughtErrors } = await runBrowserVerification(
    "DEPARTMENT_HEAD",
    "depthead.cs@mitadt.edu.in"
  );

  try {
    await page.goto("http://localhost:3000/analytics", { waitUntil: "networkidle" });
    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await page.waitForSelector("text=Department Enrollment Breakdown", { timeout: 15000 });

    const bodyText = await page.textContent("body");
    assert.ok(
      !bodyText.includes("Application error: a client-side exception has occurred"),
      "Must not display client-side application error"
    );
    assert.equal(uncaughtErrors.length, 0, `Expected 0 uncaught exceptions, got: ${uncaughtErrors.map(e => e.message).join("; ")}`);

    const chart = page.locator('svg[aria-label="Bar chart"]').first();
    await chart.waitFor({ state: "visible", timeout: 15000 });
    assert.ok(await chart.isVisible(), "InteractiveBarChart must render SVG");
  } finally {
    await browser.close();
  }
});
