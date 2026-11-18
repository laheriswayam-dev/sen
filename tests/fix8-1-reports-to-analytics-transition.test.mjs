/**
 * EDU-INSIGHT — FIX 8.1 REGRESSION TEST SUITE
 * Reports -> Risk & Trends Route Transition & Active Metric Tab Verification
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

async function createBrowserSession(role = "INSTITUTION_ADMIN", email = "admin@mitadt.edu.in") {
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
    uncaughtErrors.push(err.message || String(err));
  });

  return { browser, context, page, uncaughtErrors };
}

// Helper to wait until PageTransition finishes entrance animation and settles opacity >= 0.95
async function waitForTransitionComplete(page, timeout = 15000) {
  await page.waitForFunction(() => {
    const main = document.getElementById("main-content");
    const div = main?.firstElementChild;
    if (!div) return false;
    const opacity = parseFloat(window.getComputedStyle(div).opacity || "0");
    return opacity >= 0.95;
  }, { timeout });
}

// 0. Static Code Assertion
test("Fix 8.1.0 — Source code assertion: olvara-reports-analytics.tsx has no layoutId on metric pill", () => {
  const filePath = path.resolve("src/components/reports/olvara-reports-analytics.tsx");
  const content = fs.readFileSync(filePath, "utf8");

  assert.ok(
    !content.includes('layoutId="activeMetricPill"'),
    "Must not contain layoutId='activeMetricPill'"
  );
  assert.ok(
    content.includes('className="absolute inset-0 bg-[#EBDFC6] rounded-[16px] shadow-sm z-0"'),
    "Must retain active pill styling"
  );
  assert.ok(
    content.includes("isSelected &&"),
    "Must retain isSelected conditional rendering"
  );
});

// 1. Direct Navigation to /analytics
test("Fix 8.1.1 — Direct navigation to /analytics renders cleanly with charts", async () => {
  const { browser, page, uncaughtErrors } = await createBrowserSession();
  try {
    await page.goto("http://localhost:3000/analytics", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await waitForTransitionComplete(page);

    const state = await page.evaluate(() => {
      const main = document.getElementById("main-content");
      const div = main?.firstElementChild;
      return {
        url: window.location.pathname,
        opacity: div ? parseFloat(window.getComputedStyle(div).opacity) : 0,
        heading: document.querySelector("h1")?.innerText,
        svgCount: document.querySelectorAll("svg").length,
      };
    });

    assert.equal(state.url, "/analytics");
    assert.ok(state.opacity >= 0.95, `Opacity must be visible (>= 0.95), got ${state.opacity}`);
    assert.ok(state.heading?.includes("Academic Analytics Explorer"));
    assert.ok(state.svgCount > 0, "Must render interactive charts and icons");
    assert.equal(uncaughtErrors.length, 0, "No uncaught runtime errors");
  } finally {
    await browser.close();
  }
});

// 2. Overview -> Risk & Trends
test("Fix 8.1.2 — Overview -> Risk & Trends sidebar navigation transitions cleanly", async () => {
  const { browser, page, uncaughtErrors } = await createBrowserSession();
  try {
    await page.goto("http://localhost:3000/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);

    const link = page.locator('aside nav a[href="/analytics"]');
    await link.click();
    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await waitForTransitionComplete(page);

    const state = await page.evaluate(() => {
      const main = document.getElementById("main-content");
      const div = main?.firstElementChild;
      return {
        url: window.location.pathname,
        opacity: div ? parseFloat(window.getComputedStyle(div).opacity) : 0,
        heading: document.querySelector("h1")?.innerText,
      };
    });

    assert.equal(state.url, "/analytics");
    assert.ok(state.opacity >= 0.95, `Opacity must be visible (>= 0.95), got ${state.opacity}`);
    assert.ok(state.heading?.includes("Academic Analytics Explorer"));
    assert.equal(uncaughtErrors.length, 0);
  } finally {
    await browser.close();
  }
});

// 3. Reports -> Risk & Trends (The Reported Issue)
test("Fix 8.1.3 — Reports -> Risk & Trends sidebar navigation transitions cleanly without blank page", async () => {
  const { browser, page, uncaughtErrors } = await createBrowserSession();
  try {
    await page.goto("http://localhost:3000/reports", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("text=Academic Intelligence & Regulatory Reports", { timeout: 15000 });
    await page.waitForTimeout(1000);

    const link = page.locator('aside nav a[href="/analytics"]');
    await link.click();
    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await waitForTransitionComplete(page);

    const state = await page.evaluate(() => {
      const main = document.getElementById("main-content");
      const div = main?.firstElementChild;
      return {
        url: window.location.pathname,
        style: div?.getAttribute("style"),
        opacity: div ? parseFloat(window.getComputedStyle(div).opacity) : 0,
        heading: document.querySelector("h1")?.innerText,
        svgCount: document.querySelectorAll("svg").length,
      };
    });

    assert.equal(state.url, "/analytics");
    assert.ok(state.opacity >= 0.95, `Must not remain stuck at opacity: 0; got ${state.opacity}`);
    assert.ok(state.heading?.includes("Academic Analytics Explorer"));
    assert.ok(state.svgCount > 0, "Interactive SVG charts must be visible");
    assert.equal(uncaughtErrors.length, 0, "Zero browser uncaught exceptions");
  } finally {
    await browser.close();
  }
});

// 4. Reports -> Students
test("Fix 8.1.4 — Reports -> Students sidebar navigation transitions cleanly", async () => {
  const { browser, page, uncaughtErrors } = await createBrowserSession();
  try {
    await page.goto("http://localhost:3000/reports", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);

    const link = page.locator('aside nav a[href="/students"]');
    await link.click();
    await page.waitForSelector("text=Student Directory", { timeout: 15000 });
    await waitForTransitionComplete(page);

    const state = await page.evaluate(() => {
      const main = document.getElementById("main-content");
      const div = main?.firstElementChild;
      return {
        url: window.location.pathname,
        opacity: div ? parseFloat(window.getComputedStyle(div).opacity) : 0,
        heading: document.querySelector("h1")?.innerText,
      };
    });

    assert.equal(state.url, "/students");
    assert.ok(state.opacity >= 0.95, `Must be visible (>= 0.95), got ${state.opacity}`);
    assert.ok(state.heading?.includes("Student Directory"));
    assert.equal(uncaughtErrors.length, 0);
  } finally {
    await browser.close();
  }
});

// 5. Reports -> Overview
test("Fix 8.1.5 — Reports -> Overview sidebar navigation transitions cleanly", async () => {
  const { browser, page, uncaughtErrors } = await createBrowserSession();
  try {
    await page.goto("http://localhost:3000/reports", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);

    const link = page.locator('aside nav a[href="/"]');
    await link.click();
    await page.waitForSelector("text=Executive Dashboard", { timeout: 15000 });
    await waitForTransitionComplete(page);

    const state = await page.evaluate(() => {
      const main = document.getElementById("main-content");
      const div = main?.firstElementChild;
      return {
        url: window.location.pathname,
        opacity: div ? parseFloat(window.getComputedStyle(div).opacity) : 0,
        heading: document.querySelector("h1")?.innerText,
      };
    });

    assert.equal(state.url, "/");
    assert.ok(state.opacity >= 0.95, `Must be visible (>= 0.95), got ${state.opacity}`);
    assert.ok(state.heading?.includes("Executive Dashboard"));
    assert.equal(uncaughtErrors.length, 0);
  } finally {
    await browser.close();
  }
});

// 6. Reports -> Students -> Risk & Trends (Multi-Hop Navigation)
test("Fix 8.1.6 — Reports -> Students -> Risk & Trends multi-hop navigation transitions cleanly", async () => {
  const { browser, page, uncaughtErrors } = await createBrowserSession();
  try {
    // 1. Load Reports
    await page.goto("http://localhost:3000/reports", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);

    // 2. Click Students
    await page.locator('aside nav a[href="/students"]').click();
    await page.waitForSelector("text=Student Directory", { timeout: 15000 });
    await waitForTransitionComplete(page);

    const studentState = await page.evaluate(() => {
      const main = document.getElementById("main-content");
      const div = main?.firstElementChild;
      return {
        url: window.location.pathname,
        opacity: div ? parseFloat(window.getComputedStyle(div).opacity) : 0,
      };
    });
    assert.equal(studentState.url, "/students");
    assert.ok(studentState.opacity >= 0.95);

    // 3. Click Risk & Trends
    await page.locator('aside nav a[href="/analytics"]').click();
    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await waitForTransitionComplete(page);

    const analyticsState = await page.evaluate(() => {
      const main = document.getElementById("main-content");
      const div = main?.firstElementChild;
      return {
        url: window.location.pathname,
        opacity: div ? parseFloat(window.getComputedStyle(div).opacity) : 0,
        heading: document.querySelector("h1")?.innerText,
      };
    });

    assert.equal(analyticsState.url, "/analytics");
    assert.ok(analyticsState.opacity >= 0.95);
    assert.ok(analyticsState.heading?.includes("Academic Analytics Explorer"));
    assert.equal(uncaughtErrors.length, 0);
  } finally {
    await browser.close();
  }
});

// 7. Clicking Different Metric Tabs on Reports Updates Active Selection Correctly
test("Fix 8.1.7 — Clicking different metric tabs on Reports updates active selection and visual pill", async () => {
  const { browser, page, uncaughtErrors } = await createBrowserSession();
  try {
    await page.goto("http://localhost:3000/reports", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("text=Academic Intelligence & Regulatory Reports", { timeout: 15000 });

    const tabs = ["Attendance", "CGPA Analytics", "Course Backlogs", "Interventions", "Cohort Population", "Risk Standing"];

    for (const tabName of tabs) {
      const button = page.locator(`button:has-text("${tabName}")`).first();
      await button.click();
      await page.waitForTimeout(200);

      const isPillInside = await button.evaluate((btn) => {
        const pill = btn.querySelector(".bg-\\[\\#EBDFC6\\]");
        return !!pill;
      });

      assert.ok(isPillInside, `Active pill must be rendered inside clicked tab: "${tabName}"`);
    }

    assert.equal(uncaughtErrors.length, 0, "No errors while switching metric tabs");
  } finally {
    await browser.close();
  }
});

// 8. Visual Chart Rendering & Data Loading Validation on /analytics
test("Fix 8.1.8 — /analytics renders bar charts and KPI metrics after API data loads", async () => {
  const { browser, page, uncaughtErrors } = await createBrowserSession();
  try {
    await page.goto("http://localhost:3000/reports", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(800);

    // Navigate to /analytics
    await page.locator('aside nav a[href="/analytics"]').click();
    await page.waitForSelector("text=Academic Analytics Explorer", { timeout: 15000 });
    await page.waitForSelector("text=Department Enrollment Breakdown", { timeout: 15000 });
    await waitForTransitionComplete(page);

    // Verify InteractiveBarChart SVG renders
    const barChartSvg = page.locator('svg[aria-label="Bar chart"]').first();
    await barChartSvg.waitFor({ state: "visible", timeout: 15000 });
    assert.ok(await barChartSvg.isVisible(), "InteractiveBarChart must render visible SVG");

    const bodyText = await page.textContent("body");
    assert.ok(!bodyText.includes("Application error"), "Must have no client-side error");
    assert.equal(uncaughtErrors.length, 0);
  } finally {
    await browser.close();
  }
});
