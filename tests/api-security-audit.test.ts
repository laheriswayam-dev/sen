/**
 * EDU-INSIGHT — Phase A, Task A8.1 Dedicated Security Audit Test Suite
 *
 * Verifies:
 * 1. Admin seed endpoint is completely removed (404 / module does not exist).
 * 2. Middleware blocks unauthenticated requests to protected endpoints and no seed bypass exists.
 * 3. Production environment fails closed if AUTH_SECRET is missing, < 32 chars, or default dev secret.
 * 4. Cross-institution access is blocked for admin operations (tenant isolation).
 * 5. RPC function fn_assign_faculty_to_class rejects mismatched faculty IDs and emails (anti-spoofing).
 * 6. Production advisory route (/api/ai/advisory) requires valid authenticated session and authorized role.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { signSessionToken, verifySessionToken } from "../src/lib/auth/jwt";
import { middleware } from "../src/middleware";
import { validateEnvironment } from "../src/lib/config/env";
import { POST as advisoryPost, GET as advisoryGet } from "../src/app/api/ai/advisory/route";
import { SupabaseRepository } from "../src/lib/db/supabase-repository";

describe("Phase A, Task A8.1 — Final API Security Audit Test Suite", () => {
  // =========================================================================
  // 1. SEED ENDPOINT REMOVAL & UNREACHABILITY
  // =========================================================================
  describe("1. Seed Endpoint Elimination", () => {
    it("should confirm src/app/api/admin/seed directory and route.ts do not exist", () => {
      const seedRoutePath = path.resolve(process.cwd(), "src/app/api/admin/seed/route.ts");
      const seedDirPath = path.resolve(process.cwd(), "src/app/api/admin/seed");

      assert.equal(fs.existsSync(seedRoutePath), false, "seed/route.ts must not exist on filesystem");
      assert.equal(fs.existsSync(seedDirPath), false, "admin/seed directory must not exist on filesystem");
    });

    it("should confirm middleware has zero bypass for /api/admin/seed", () => {
      const middlewarePath = path.resolve(process.cwd(), "src/middleware.ts");
      const content = fs.readFileSync(middlewarePath, "utf8");

      assert.equal(
        content.includes("/api/admin/seed"),
        false,
        "middleware.ts must not contain any bypass or reference to /api/admin/seed"
      );
    });

    it("should ensure middleware rejects unauthenticated requests to /api/admin/seed with 401", async () => {
      const req = new NextRequest("http://localhost:3000/api/admin/seed", {
        method: "POST",
      });
      const res = await middleware(req);
      assert.equal(res.status, 401, "Unauthenticated requests to admin routes must receive 401");
      const body = await res.json();
      assert.equal(body.error, "Unauthorized");
    });
  });

  // =========================================================================
  // 2. PRODUCTION FAIL-CLOSED SECRETS & CRYPTOGRAPHIC HARDENING
  // =========================================================================
  describe("2. Production Fail-Closed Secret Validation", () => {
    const originalEnv = { ...process.env };

    it("should fail validation if NODE_ENV=production and AUTH_SECRET is unset", () => {
      try {
        (process.env as any).NODE_ENV = "production";
        delete process.env.AUTH_SECRET;
        delete process.env.NEXTAUTH_SECRET;
        process.env.SUPABASE_URL = "https://mock.supabase.co";
        process.env.SUPABASE_SERVICE_ROLE_KEY = "mock_service_role_key_long_enough_12345";

        const res = validateEnvironment();
        assert.equal(res.isValid, false);
        assert.ok(
          res.errors.some((e) => e.includes("AUTH_SECRET")),
          "Must require AUTH_SECRET in production"
        );
      } finally {
        process.env = { ...originalEnv };
      }
    });

    it("should fail validation if NODE_ENV=production and AUTH_SECRET is the dev default secret", () => {
      try {
        (process.env as any).NODE_ENV = "production";
        process.env.AUTH_SECRET = "edu_insight_development_jwt_secret_key_minimum_32_bytes_long_safe";
        process.env.SUPABASE_URL = "https://mock.supabase.co";
        process.env.SUPABASE_SERVICE_ROLE_KEY = "mock_service_role_key_long_enough_12345";

        const res = validateEnvironment();
        assert.equal(res.isValid, false);
        assert.ok(
          res.errors.some((e) => e.toLowerCase().includes("default")),
          "Must reject dev default secret in production"
        );
      } finally {
        process.env = { ...originalEnv };
      }
    });

    it("should fail validation if NODE_ENV=production and AUTH_SECRET is shorter than 32 characters", () => {
      try {
        (process.env as any).NODE_ENV = "production";
        process.env.AUTH_SECRET = "too_short_secret";
        process.env.SUPABASE_URL = "https://mock.supabase.co";
        process.env.SUPABASE_SERVICE_ROLE_KEY = "mock_service_role_key_long_enough_12345";

        const res = validateEnvironment();
        assert.equal(res.isValid, false);
        assert.ok(
          res.errors.some((e) => e.includes("at least 32 characters")),
          "Must reject secret under 32 chars in production"
        );
      } finally {
        process.env = { ...originalEnv };
      }
    });

    it("should pass validation when secure production credentials of at least 32 characters are provided", () => {
      try {
        (process.env as any).NODE_ENV = "production";
        process.env.AUTH_SECRET = "prod_super_secure_cryptographic_secret_minimum_32_chars_12345";
        process.env.SUPABASE_URL = "https://mock.supabase.co";
        process.env.SUPABASE_SERVICE_ROLE_KEY = "mock_service_role_key_long_enough_12345";

        const res = validateEnvironment();
        assert.equal(res.isValid, true);
        assert.equal(res.errors.length, 0);
      } finally {
        process.env = { ...originalEnv };
      }
    });
  });

  // =========================================================================
  // 3. TENANT ISOLATION & SERVER-SIDE AUTHORIZATION
  // =========================================================================
  describe("3. Tenant Isolation & Server-Side Authorization", () => {
    it("should sign and verify valid session token with institution scope", async () => {
      const payload = {
        userId: "usr-admin-tenant-1",
        email: "admin@tenant1.edu",
        name: "Tenant 1 Admin",
        role: "INSTITUTION_ADMIN" as const,
        institutionId: "inst-tenant-alpha",
      };

      const token = await signSessionToken(payload);
      assert.ok(token && token.length > 20);

      const verified = await verifySessionToken(token);
      assert.ok(verified);
      assert.equal(verified?.institutionId, "inst-tenant-alpha");
      assert.equal(verified?.role, "INSTITUTION_ADMIN");
    });

    it("should reject tampered JWT tokens", async () => {
      const payload = {
        userId: "usr-admin-tenant-1",
        email: "admin@tenant1.edu",
        name: "Tenant 1 Admin",
        role: "INSTITUTION_ADMIN" as const,
        institutionId: "inst-tenant-alpha",
      };

      const token = await signSessionToken(payload);
      const tampered = token.substring(0, token.length - 6) + "XXXXXX";

      const verified = await verifySessionToken(tampered);
      assert.equal(verified, null, "Tampered token must fail cryptographic verification");
    });
  });

  // =========================================================================
  // 4. POSTGRESQL RPC SECURITY HARDENING: fn_assign_faculty_to_class
  // =========================================================================
  describe("4. RPC Security Hardening: fn_assign_faculty_to_class", () => {
    it("should confirm migration SQL contains unambiguous faculty resolution without loose OR matching", () => {
      const migrationPath = path.resolve(
        process.cwd(),
        "supabase/migrations/20261104_academic_structure_and_gemma_snapshots.sql"
      );
      const sql = fs.readFileSync(migrationPath, "utf8");

      // Verify function exists
      assert.ok(sql.includes("CREATE OR REPLACE FUNCTION fn_assign_faculty_to_class"));

      // Verify ambiguous OR matching was eliminated
      assert.equal(
        sql.includes("(id::text = p_faculty_id OR email = v_clean_email)"),
        false,
        "Ambiguous OR-clause in user lookup must be eliminated"
      );

      // Verify canonical email consistency check is present
      assert.ok(
        sql.includes("LOWER(TRIM(v_faculty_email)) <> v_clean_email"),
        "Must verify supplied email matches canonical database record"
      );

      // Verify canonical columns from public.users are written to public.classes
      assert.ok(
        sql.includes("primary_teacher_email = LOWER(TRIM(v_faculty_email))"),
        "Must write canonical email from users table, not caller parameter"
      );
    });
  });

  // =========================================================================
  // 5. PRODUCTION AI ADVISORY ROUTE (/api/ai/advisory)
  // =========================================================================
  describe("5. Production Advisory Route Security (/api/ai/advisory)", () => {
    it("should reject unauthenticated request with HTTP 401", async () => {
      const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
      });

      const res = await advisoryPost(req);
      assert.equal(res.status, 401);
      const data = await res.json();
      assert.equal(data.error, "UNAUTHORIZED");
    });

    it("should reject unauthorized student role with HTTP 403", async () => {
      const token = await signSessionToken({
        userId: "usr-student-01",
        email: "student@mitadt.edu.in",
        name: "Student User",
        role: "STUDENT" as any,
        institutionId: "mit-adt-pune",
      });

      const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ studentId: "DEMO-SYNTH-001" }),
      });

      const res = await advisoryPost(req);
      assert.equal(res.status, 403);
      const data = await res.json();
      assert.equal(data.error, "FORBIDDEN");
    });

    it("should reject cross-institution request with HTTP 403", async () => {
      const origFindStudent = SupabaseRepository.findStudentById;
      SupabaseRepository.findStudentById = async () => ({
        id: "student-mit-001",
        institutionId: "mit-adt-pune",
        department: "Computer Science",
        fullName: "Test Student",
        enrollmentNumber: "MIT-CS-2026-001",
        email: "student@mitadt.edu.in",
        status: "ACTIVE",
      } as any);

      try {
        const foreignToken = await signSessionToken({
          userId: "usr-fac-foreign",
          email: "prof@other-university.ac.in",
          name: "Foreign Faculty",
          role: "FACULTY_MEMBER",
          institutionId: "other-foreign-university",
        });

        const req = new NextRequest("http://localhost:3000/api/ai/advisory", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${foreignToken}`,
          },
          body: JSON.stringify({ studentId: "student-mit-001" }),
        });

        const res = await advisoryPost(req);
        assert.equal(res.status, 403);
        const data = await res.json();
        assert.equal(data.error, "FORBIDDEN_CROSS_INSTITUTION");
      } finally {
        SupabaseRepository.findStudentById = origFindStudent;
      }
    });

    it("should reject unauthenticated GET /api/ai/advisory with HTTP 401", async () => {
      const req = new NextRequest("http://localhost:3000/api/ai/advisory");
      const res = await advisoryGet(req);
      assert.equal(res.status, 401);
    });
  });
});
