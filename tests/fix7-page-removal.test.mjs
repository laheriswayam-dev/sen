/**
 * EDU-INSIGHT — FIX 7 OF 17 REGRESSION TEST SUITE
 * Complete Removal of Attendance and Assignments Pages Across All 5 Staff Roles
 *
 * Verifies:
 * 1. Removal from desktop sidebar and mobile navigation across all 5 roles.
 * 2. Removal of Attendance Workspace shortcut from Faculty page.
 * 3. Graceful redirect to "/" for /attendance, /assignments, and /assignments/[id].
 * 4. Clean removal of unused icon imports and navigation items.
 * 5. Complete retention of all 11 backend attendance & assignment API routes.
 * 6. Full preservation of student profile attendance metrics and rule-v2.0 calculation engine.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";

test("Fix 7.1 — Desktop sidebar navigation removes Attendance and Assignments", () => {
  const sidebarPath = path.resolve("src/components/layout/sidebar.tsx");
  const content = fs.readFileSync(sidebarPath, "utf8");

  // Verify navigation items are absent
  assert.ok(!content.includes('href: "/attendance"'), "Sidebar must not contain href: '/attendance'");
  assert.ok(!content.includes('href: "/assignments"'), "Sidebar must not contain href: '/assignments'");
  assert.ok(!content.includes('"Attendance"'), "Sidebar must not contain 'Attendance' menu item");
  assert.ok(!content.includes('"Assignments"'), "Sidebar must not contain 'Assignments' menu item");

  // Verify unused imports are removed
  assert.ok(!content.includes("CalendarCheck"), "Sidebar must not import CalendarCheck");
  assert.ok(!content.includes("ClipboardList"), "Sidebar must not import ClipboardList");
});

test("Fix 7.2 — Mobile navigation drawer removes Attendance and Assignments", () => {
  const mobileNavPath = path.resolve("src/components/layout/mobile-nav.tsx");
  const content = fs.readFileSync(mobileNavPath, "utf8");

  // Verify navigation items are absent
  assert.ok(!content.includes('href: "/attendance"'), "Mobile nav must not contain href: '/attendance'");
  assert.ok(!content.includes('href: "/assignments"'), "Mobile nav must not contain href: '/assignments'");
  assert.ok(!content.includes('"Attendance"'), "Mobile nav must not contain 'Attendance' nav item");
  assert.ok(!content.includes('"Assignments"'), "Mobile nav must not contain 'Assignments' nav item");

  // Verify unused imports are removed
  assert.ok(!content.includes("CalendarCheck"), "Mobile nav must not import CalendarCheck");
  assert.ok(!content.includes("ClipboardList"), "Mobile nav must not import ClipboardList");
});

test("Fix 7.3 — Faculty directory removes Attendance Workspace action shortcut", () => {
  const facultyPath = path.resolve("src/app/faculty/page.tsx");
  const content = fs.readFileSync(facultyPath, "utf8");

  // Verify shortcut button and link are removed
  assert.ok(!content.includes('href="/attendance"'), "Faculty page must not link to /attendance");
  assert.ok(!content.includes("Attendance Workspace"), "Faculty page must not contain 'Attendance Workspace' button");

  // Verify unused imports are removed
  assert.ok(!content.includes("Calendar,"), "Faculty page must not import Calendar icon");
});

test("Fix 7.4 — Standalone pages redirect cleanly to '/'", async () => {
  // Test attendance page
  const attendancePagePath = path.resolve("src/app/attendance/page.tsx");
  const attendanceContent = fs.readFileSync(attendancePagePath, "utf8");
  assert.ok(attendanceContent.includes('redirect("/")'), "attendance/page.tsx must call redirect('/')");
  assert.ok(attendanceContent.includes('export default function AttendancePage'), "attendance/page.tsx must export AttendancePage");

  // Test assignments page
  const assignmentsPagePath = path.resolve("src/app/assignments/page.tsx");
  const assignmentsContent = fs.readFileSync(assignmentsPagePath, "utf8");
  assert.ok(assignmentsContent.includes('redirect("/")'), "assignments/page.tsx must call redirect('/')");
  assert.ok(assignmentsContent.includes('export default function AssignmentsPage'), "assignments/page.tsx must export AssignmentsPage");

  // Test assignments/[id] page
  const assignmentDetailPath = path.resolve("src/app/assignments/[id]/page.tsx");
  const detailContent = fs.readFileSync(assignmentDetailPath, "utf8");
  assert.ok(detailContent.includes('redirect("/")'), "assignments/[id]/page.tsx must call redirect('/')");
  assert.ok(detailContent.includes('export default function AssignmentDetailPage'), "assignments/[id]/page.tsx must export AssignmentDetailPage");
});

test("Fix 7.5 — Page components trigger NEXT_REDIRECT when invoked", async () => {
  const { default: AttendancePage } = await import("../src/app/attendance/page.tsx");
  const { default: AssignmentsPage } = await import("../src/app/assignments/page.tsx");
  const { default: AssignmentDetailPage } = await import("../src/app/assignments/[id]/page.tsx");

  // Calling AttendancePage must throw NEXT_REDIRECT to "/"
  try {
    AttendancePage();
    assert.fail("AttendancePage should have thrown a redirect");
  } catch (err) {
    assert.ok(
      err?.digest?.includes("NEXT_REDIRECT") || err?.message?.includes("NEXT_REDIRECT"),
      `Expected NEXT_REDIRECT error, got: ${err?.message || err?.digest}`
    );
  }

  // Calling AssignmentsPage must throw NEXT_REDIRECT to "/"
  try {
    AssignmentsPage();
    assert.fail("AssignmentsPage should have thrown a redirect");
  } catch (err) {
    assert.ok(
      err?.digest?.includes("NEXT_REDIRECT") || err?.message?.includes("NEXT_REDIRECT"),
      `Expected NEXT_REDIRECT error, got: ${err?.message || err?.digest}`
    );
  }

  // Calling AssignmentDetailPage must throw NEXT_REDIRECT to "/"
  try {
    AssignmentDetailPage();
    assert.fail("AssignmentDetailPage should have thrown a redirect");
  } catch (err) {
    assert.ok(
      err?.digest?.includes("NEXT_REDIRECT") || err?.message?.includes("NEXT_REDIRECT"),
      `Expected NEXT_REDIRECT error, got: ${err?.message || err?.digest}`
    );
  }
});

test("Fix 7.6 — All 11 Attendance and Assignments API routes remain intact", () => {
  const routes = [
    "src/app/api/attendance/summary/route.ts",
    "src/app/api/attendance/sessions/route.ts",
    "src/app/api/attendance/sessions/[id]/route.ts",
    "src/app/api/attendance/records/[id]/route.ts",
    "src/app/api/assignments/route.ts",
    "src/app/api/assignments/[id]/route.ts",
    "src/app/api/assignments/[id]/submissions/route.ts",
    "src/app/api/assignments/[id]/submissions/[subId]/route.ts",
    "src/app/api/assignments/[id]/submissions/[subId]/grade/route.ts",
    "src/app/api/assignments/analytics/route.ts",
    "src/app/api/assignments/storage/route.ts",
  ];

  for (const routePath of routes) {
    const fullPath = path.resolve(routePath);
    assert.ok(fs.existsSync(fullPath), `Expected API route to exist: ${routePath}`);
    const content = fs.readFileSync(fullPath, "utf8");
    assert.ok(
      content.includes("export async function GET") ||
      content.includes("export async function POST") ||
      content.includes("export async function PATCH"),
      `Expected API route handler export in: ${routePath}`
    );
  }
});

test("Fix 7.7 — Student Profile Attendance Tab and Domain Types are preserved", () => {
  const attendanceTabPath = path.resolve("src/components/students/profile/attendance-tab.tsx");
  assert.ok(fs.existsSync(attendanceTabPath), "attendance-tab.tsx must exist");
  const tabContent = fs.readFileSync(attendanceTabPath, "utf8");
  assert.ok(tabContent.includes("/api/attendance/summary"), "attendance-tab.tsx must query /api/attendance/summary");

  const attendanceDomainPath = path.resolve("src/types/domain/attendance.ts");
  assert.ok(fs.existsSync(attendanceDomainPath), "attendance.ts domain types must exist");

  const assignmentDomainPath = path.resolve("src/types/domain/assignment.ts");
  assert.ok(fs.existsSync(assignmentDomainPath), "assignment.ts domain types must exist");
});

test("Fix 7.8 — Deterministic Rule-v2.0 Risk Engine preserves attendance & coursework indicators", () => {
  const ruleEnginePath = path.resolve("src/lib/risk-engine/engine.ts");
  assert.ok(fs.existsSync(ruleEnginePath), "engine.ts must exist");
  const engineContent = fs.readFileSync(ruleEnginePath, "utf8");
  assert.ok(engineContent.includes("attendance"), "engine.ts must evaluate attendance");
  assert.ok(engineContent.includes("attendanceMaxPoints"), "engine.ts must check attendanceMaxPoints");
});

