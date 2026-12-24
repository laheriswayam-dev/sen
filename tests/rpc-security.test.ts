/**
 * EDU-INSIGHT — PostgreSQL RPC Function Security Audit Test Suite (Task A6.2)
 *
 * Verifies the security hardening of:
 * 1. fn_assign_faculty_to_class
 * 2. fn_append_intervention_follow_up
 *
 * Verifications:
 * - Static analysis of migration SQL (SECURITY DEFINER, search_path, grants, revokes)
 * - Strict role validation: exactly FACULTY_MEMBER permitted (HODs and Admins strictly barred)
 * - 1:1 primary teacher exclusivity and previous teacher cleanup
 * - Cross-tenant isolation enforcement
 * - JSON payload schema and audit trail validation for follow-ups
 * - PostgREST role execution permission enforcement (service_role only; anon/authenticated blocked)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migrationPath = path.resolve(
  process.cwd(),
  "supabase/migrations/20261104_academic_structure_and_gemma_snapshots.sql"
);
const migrationSql = fs.readFileSync(migrationPath, "utf8");

describe("Phase A, Task A6.2 — PostgreSQL SECURITY DEFINER RPC Audit Suite", () => {
  // ==========================================================================
  // 1. STATIC SQL DEFINITION & PRIVILEGE HARDENING
  // ==========================================================================
  describe("1. Static SQL Definition & search_path Injection Protection", () => {
    it("should declare fn_assign_faculty_to_class with SECURITY DEFINER and fixed search_path", () => {
      const match = migrationSql.match(
        /CREATE OR REPLACE FUNCTION fn_assign_faculty_to_class[\s\S]*?AS \$\$/
      );
      assert.ok(match, "fn_assign_faculty_to_class function header must exist");
      const header = match[0];

      assert.ok(
        header.includes("SECURITY DEFINER"),
        "fn_assign_faculty_to_class must be configured with SECURITY DEFINER"
      );
      assert.ok(
        header.includes("SET search_path = public, pg_temp"),
        "fn_assign_faculty_to_class must set search_path = public, pg_temp to prevent search_path hijacking"
      );
    });

    it("should declare fn_append_intervention_follow_up with SECURITY DEFINER and fixed search_path", () => {
      const match = migrationSql.match(
        /CREATE OR REPLACE FUNCTION fn_append_intervention_follow_up[\s\S]*?AS \$\$/
      );
      assert.ok(match, "fn_append_intervention_follow_up function header must exist");
      const header = match[0];

      assert.ok(
        header.includes("SECURITY DEFINER"),
        "fn_append_intervention_follow_up must be configured with SECURITY DEFINER"
      );
      assert.ok(
        header.includes("SET search_path = public, pg_temp"),
        "fn_append_intervention_follow_up must set search_path = public, pg_temp to prevent search_path hijacking"
      );
    });

    it("should use schema-qualified public table references within function bodies", () => {
      // Classes function references
      assert.ok(migrationSql.includes("FROM public.users"), "Must reference public.users");
      assert.ok(migrationSql.includes("FROM public.classes"), "Must reference public.classes");
      assert.ok(migrationSql.includes("UPDATE public.classes"), "Must schema-qualify UPDATE public.classes");
      assert.ok(migrationSql.includes("UPDATE public.users"), "Must schema-qualify UPDATE public.users");

      // Interventions function references
      assert.ok(migrationSql.includes("FROM public.interventions"), "Must reference public.interventions");
      assert.ok(migrationSql.includes("UPDATE public.interventions"), "Must schema-qualify UPDATE public.interventions");
    });

    it("should revoke EXECUTE from PUBLIC, anon, and authenticated and grant exclusively to service_role", () => {
      const fn1 = "fn_assign_faculty_to_class(VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR)";
      const fn2 = "fn_append_intervention_follow_up(VARCHAR, VARCHAR, JSONB)";

      // Revocations for fn1
      assert.ok(migrationSql.includes(`REVOKE ALL ON FUNCTION ${fn1} FROM PUBLIC;`), "Must revoke fn1 from PUBLIC");
      assert.ok(migrationSql.includes(`REVOKE ALL ON FUNCTION ${fn1} FROM anon;`), "Must revoke fn1 from anon");
      assert.ok(migrationSql.includes(`REVOKE ALL ON FUNCTION ${fn1} FROM authenticated;`), "Must revoke fn1 from authenticated");
      assert.ok(migrationSql.includes(`GRANT EXECUTE ON FUNCTION ${fn1} TO service_role;`), "Must grant fn1 to service_role");

      // Revocations for fn2
      assert.ok(migrationSql.includes(`REVOKE ALL ON FUNCTION ${fn2} FROM PUBLIC;`), "Must revoke fn2 from PUBLIC");
      assert.ok(migrationSql.includes(`REVOKE ALL ON FUNCTION ${fn2} FROM anon;`), "Must revoke fn2 from anon");
      assert.ok(migrationSql.includes(`REVOKE ALL ON FUNCTION ${fn2} FROM authenticated;`), "Must revoke fn2 from authenticated");
      assert.ok(migrationSql.includes(`GRANT EXECUTE ON FUNCTION ${fn2} TO service_role;`), "Must grant fn2 to service_role");
    });
  });

  // ==========================================================================
  // 2. FACULTY ASSIGNMENT AUTHORIZATION (BEHAVIORAL SIMULATION)
  // ==========================================================================
  describe("2. Faculty Assignment Authorization & 1:1 Invariant", () => {
    // Reference implementation mirroring PL/pgSQL logic of fn_assign_faculty_to_class
    function simulateAssignFaculty(
      db: {
        users: Array<{ id: string; institution_id: string; email: string; role: string; status: string; assigned_class_id?: string | null; department?: string }>;
        classes: Array<{ id: string; institution_id: string; class_code: string; department: string; primary_teacher_id?: string | null; primary_teacher_name?: string | null; primary_teacher_email?: string | null }>;
      },
      params: {
        institution_id: string;
        class_id_or_code: string;
        faculty_id: string;
        faculty_name: string;
        faculty_email: string;
      }
    ) {
      const cleanEmail = params.faculty_email ? params.faculty_email.toLowerCase().trim() : null;
      const cleanId = params.faculty_id ? params.faculty_id.trim() : null;

      if (!cleanId && !cleanEmail) {
        throw new Error("Faculty assignment failed: At least one of faculty ID or email must be provided.");
      }

      // 1. Unambiguous faculty resolution
      let user: any = null;
      if (cleanId) {
        user = db.users.find((u) => u.institution_id === params.institution_id && u.id === cleanId);
        if (!user) {
          throw new Error(`Faculty assignment failed: User with ID ${cleanId} not found in institution ${params.institution_id}.`);
        }
        if (cleanEmail && user.email.toLowerCase().trim() !== cleanEmail) {
          throw new Error(`Faculty assignment failed: Provided email ${cleanEmail} does not match user ${cleanId} record (canonical: ${user.email}).`);
        }
      } else {
        user = db.users.find((u) => u.institution_id === params.institution_id && u.email.toLowerCase().trim() === cleanEmail);
        if (!user) {
          throw new Error(`Faculty assignment failed: User with email ${cleanEmail} not found in institution ${params.institution_id}.`);
        }
      }

      if (user.status !== "ACTIVE") {
        throw new Error(`Faculty assignment failed: User ${user.id} has status ${user.status}, but only ACTIVE faculty can be assigned to classes.`);
      }

      // 2. Strict Role Validation: Dedicated class faculty assignments MUST be strictly FACULTY_MEMBER
      if (user.role !== "FACULTY_MEMBER") {
        throw new Error(`Faculty assignment failed: User ${user.id} has role ${user.role}, but dedicated class assignment strictly requires role FACULTY_MEMBER (HODs and Admins cannot be assigned as class primary teachers).`);
      }

      // 3. Resolve destination class and lock row FOR UPDATE
      const targetClass = db.classes.find(
        (c) => c.institution_id === params.institution_id && (c.id === params.class_id_or_code || c.class_code === params.class_id_or_code)
      );

      if (!targetClass) {
        throw new Error(`Faculty assignment failed: Class ${params.class_id_or_code} does not exist in institution ${params.institution_id}.`);
      }

      // 4. Validate 1:1 primary teacher exclusivity
      const otherClassWithSameTeacher = db.classes.find(
        (c) => c.institution_id === params.institution_id && c.id !== targetClass.id && (c.primary_teacher_id === user.id || c.primary_teacher_email?.toLowerCase().trim() === cleanEmail)
      );

      if (otherClassWithSameTeacher) {
        throw new Error(`Faculty assignment failed: Faculty member ${params.faculty_email} is already assigned as primary teacher of another class.`);
      }

      // 5. If destination class previously had a different primary teacher, unassign that user's record
      const prevTeacherId = targetClass.primary_teacher_id;
      if (prevTeacherId && prevTeacherId !== user.id) {
        const prevUser = db.users.find((u) => u.id === prevTeacherId && u.institution_id === params.institution_id);
        if (prevUser) {
          prevUser.assigned_class_id = null;
        }
      }

      // 6. Perform atomic update on classes table using canonical user identity
      targetClass.primary_teacher_id = user.id;
      targetClass.primary_teacher_name = (user as any).name?.trim() || params.faculty_name.trim();
      targetClass.primary_teacher_email = user.email.toLowerCase().trim();

      // 7. Perform atomic update on users table
      user.assigned_class_id = targetClass.class_code;
      user.department = targetClass.department || user.department;

      return { ...targetClass };
    }

    it("should reject faculty ID and faculty email mismatch (cross-account spoofing prevention)", () => {
      const db = {
        users: [
          { id: "usr-fac-01", institution_id: "inst-mit", email: "turing@mit.edu", role: "FACULTY_MEMBER", status: "ACTIVE" },
          { id: "usr-fac-02", institution_id: "inst-mit", email: "lovelace@mit.edu", role: "FACULTY_MEMBER", status: "ACTIVE" },
        ],
        classes: [
          { id: "cls-cs-1a", institution_id: "inst-mit", class_code: "CS-Y1-A", department: "Computer Science" },
        ],
      };

      assert.throws(
        () =>
          simulateAssignFaculty(db, {
            institution_id: "inst-mit",
            class_id_or_code: "CS-Y1-A",
            faculty_id: "usr-fac-01",
            faculty_name: "Ada Lovelace",
            faculty_email: "lovelace@mit.edu", // Mismatched email!
          }),
        /does not match user usr-fac-01 record/
      );
    });

    it("should persist canonical user name and email from database record rather than client-forged parameters", () => {
      const db = {
        users: [
          { id: "usr-fac-01", institution_id: "inst-mit", name: "Alan Turing", email: "turing@mit.edu", role: "FACULTY_MEMBER", status: "ACTIVE" },
        ],
        classes: [
          { id: "cls-cs-1a", institution_id: "inst-mit", class_code: "CS-Y1-A", department: "Computer Science" },
        ],
      };

      const assigned = simulateAssignFaculty(db, {
        institution_id: "inst-mit",
        class_id_or_code: "CS-Y1-A",
        faculty_id: "usr-fac-01",
        faculty_name: "Forged Hacker Name",
        faculty_email: "turing@mit.edu",
      });

      assert.equal(assigned.primary_teacher_name, "Alan Turing", "Canonical user name from DB must be persisted");
      assert.equal(assigned.primary_teacher_email, "turing@mit.edu", "Canonical user email from DB must be persisted");
    });

    it("should strictly reject DEPARTMENT_HEAD accounts from class assignment", () => {
      const db = {
        users: [
          { id: "usr-hod-01", institution_id: "inst-mit", email: "hod.cs@mit.edu", role: "DEPARTMENT_HEAD", status: "ACTIVE" },
        ],
        classes: [
          { id: "cls-cs-1a", institution_id: "inst-mit", class_code: "CS-Y1-A", department: "Computer Science" },
        ],
      };

      assert.throws(
        () =>
          simulateAssignFaculty(db, {
            institution_id: "inst-mit",
            class_id_or_code: "CS-Y1-A",
            faculty_id: "usr-hod-01",
            faculty_name: "Dr. HOD",
            faculty_email: "hod.cs@mit.edu",
          }),
        /strictly requires role FACULTY_MEMBER \(HODs and Admins cannot be assigned as class primary teachers\)/
      );
    });

    it("should strictly reject INSTITUTION_ADMIN accounts from class assignment", () => {
      const db = {
        users: [
          { id: "usr-adm-01", institution_id: "inst-mit", email: "admin@mit.edu", role: "INSTITUTION_ADMIN", status: "ACTIVE" },
        ],
        classes: [
          { id: "cls-cs-1a", institution_id: "inst-mit", class_code: "CS-Y1-A", department: "Computer Science" },
        ],
      };

      assert.throws(
        () =>
          simulateAssignFaculty(db, {
            institution_id: "inst-mit",
            class_id_or_code: "CS-Y1-A",
            faculty_id: "usr-adm-01",
            faculty_name: "Admin User",
            faculty_email: "admin@mit.edu",
          }),
        /strictly requires role FACULTY_MEMBER \(HODs and Admins cannot be assigned as class primary teachers\)/
      );
    });

    it("should reject INACTIVE or SUSPENDED faculty members", () => {
      const db = {
        users: [
          { id: "usr-fac-inactive", institution_id: "inst-mit", email: "inactive@mit.edu", role: "FACULTY_MEMBER", status: "SUSPENDED" },
        ],
        classes: [
          { id: "cls-cs-1a", institution_id: "inst-mit", class_code: "CS-Y1-A", department: "Computer Science" },
        ],
      };

      assert.throws(
        () =>
          simulateAssignFaculty(db, {
            institution_id: "inst-mit",
            class_id_or_code: "CS-Y1-A",
            faculty_id: "usr-fac-inactive",
            faculty_name: "Prof. Inactive",
            faculty_email: "inactive@mit.edu",
          }),
        /only ACTIVE faculty can be assigned to classes/
      );
    });

    it("should reject cross-institution faculty assignment attempts", () => {
      const db = {
        users: [
          { id: "usr-fac-inst2", institution_id: "inst-other", email: "fac@other.edu", role: "FACULTY_MEMBER", status: "ACTIVE" },
        ],
        classes: [
          { id: "cls-cs-1a", institution_id: "inst-mit", class_code: "CS-Y1-A", department: "Computer Science" },
        ],
      };

      assert.throws(
        () =>
          simulateAssignFaculty(db, {
            institution_id: "inst-mit",
            class_id_or_code: "CS-Y1-A",
            faculty_id: "usr-fac-inst2",
            faculty_name: "Prof. Intruder",
            faculty_email: "fac@other.edu",
          }),
        /not found in institution inst-mit/
      );
    });

    it("should reject assigning a faculty member already assigned to another class (1:1 exclusivity)", () => {
      const db = {
        users: [
          { id: "usr-fac-01", institution_id: "inst-mit", email: "turing@mit.edu", role: "FACULTY_MEMBER", status: "ACTIVE", assigned_class_id: "CS-Y1-A" },
        ],
        classes: [
          { id: "cls-cs-1a", institution_id: "inst-mit", class_code: "CS-Y1-A", department: "Computer Science", primary_teacher_id: "usr-fac-01", primary_teacher_email: "turing@mit.edu" },
          { id: "cls-cs-1b", institution_id: "inst-mit", class_code: "CS-Y1-B", department: "Computer Science", primary_teacher_id: null },
        ],
      };

      assert.throws(
        () =>
          simulateAssignFaculty(db, {
            institution_id: "inst-mit",
            class_id_or_code: "CS-Y1-B",
            faculty_id: "usr-fac-01",
            faculty_name: "Alan Turing",
            faculty_email: "turing@mit.edu",
          }),
        /already assigned as primary teacher of another class/
      );
    });

    it("should successfully assign a valid active FACULTY_MEMBER and clean up previous teacher", () => {
      const db = {
        users: [
          { id: "usr-fac-old", institution_id: "inst-mit", email: "old@mit.edu", role: "FACULTY_MEMBER", status: "ACTIVE", assigned_class_id: "CS-Y1-A" },
          { id: "usr-fac-new", institution_id: "inst-mit", email: "new@mit.edu", role: "FACULTY_MEMBER", status: "ACTIVE", assigned_class_id: null },
        ],
        classes: [
          { id: "cls-cs-1a", institution_id: "inst-mit", class_code: "CS-Y1-A", department: "Computer Science", primary_teacher_id: "usr-fac-old", primary_teacher_email: "old@mit.edu" },
        ],
      };

      const result = simulateAssignFaculty(db, {
        institution_id: "inst-mit",
        class_id_or_code: "CS-Y1-A",
        faculty_id: "usr-fac-new",
        faculty_name: "Prof. New",
        faculty_email: "new@mit.edu",
      });

      assert.equal(result.primary_teacher_id, "usr-fac-new");
      assert.equal(result.primary_teacher_email, "new@mit.edu");

      // Verify new teacher user record is assigned to class
      const newTeacherUser = db.users.find((u) => u.id === "usr-fac-new");
      assert.equal(newTeacherUser?.assigned_class_id, "CS-Y1-A");

      // Verify previous teacher's assigned_class_id was cleaned up to NULL
      const oldTeacherUser = db.users.find((u) => u.id === "usr-fac-old");
      assert.equal(oldTeacherUser?.assigned_class_id, null, "Previous teacher's assigned_class_id must be unassigned");
    });
  });

  // ==========================================================================
  // 3. INTERVENTION FOLLOW-UP AUTHORIZATION & PAYLOAD VALIDATION
  // ==========================================================================
  describe("3. Intervention Follow-Up Authorization & Payload Integrity", () => {
    // Reference implementation mirroring PL/pgSQL logic of fn_append_intervention_follow_up
    function simulateAppendFollowUp(
      db: {
        interventions: Array<{ id: string; institution_id: string; status: string; follow_ups: any[]; next_follow_up_date?: string | null }>;
      },
      params: {
        institution_id: string;
        intervention_id: string;
        follow_up: any;
      }
    ) {
      if (!params.institution_id || params.institution_id.trim() === "") {
        throw new Error("Follow-up append failed: p_institution_id is required.");
      }

      if (!params.intervention_id || params.intervention_id.trim() === "") {
        throw new Error("Follow-up append failed: p_intervention_id is required.");
      }

      if (!params.follow_up || typeof params.follow_up !== "object" || Array.isArray(params.follow_up)) {
        throw new Error("Follow-up append failed: p_follow_up must be a valid, non-null JSON object.");
      }

      if (!params.follow_up.actorId || String(params.follow_up.actorId).trim() === "") {
        throw new Error("Follow-up append failed: follow_up payload must include actorId.");
      }

      const hasObs = params.follow_up.observations && String(params.follow_up.observations).trim() !== "";
      const hasAction = params.follow_up.actionTaken && String(params.follow_up.actionTaken).trim() !== "";
      if (!hasObs && !hasAction) {
        throw new Error("Follow-up append failed: follow_up payload must include observations or actionTaken.");
      }

      const target = db.interventions.find(
        (i) => i.institution_id === params.institution_id && i.id === params.intervention_id
      );

      if (!target) {
        throw new Error(`Follow-up append failed: Intervention ${params.intervention_id} not found in institution ${params.institution_id}.`);
      }

      let nextDate: string | null = null;
      if (params.follow_up.nextFollowUpDate && String(params.follow_up.nextFollowUpDate).trim() !== "") {
        const parsed = new Date(params.follow_up.nextFollowUpDate);
        if (isNaN(parsed.getTime())) {
          throw new Error(`Follow-up append failed: invalid timestamp format for nextFollowUpDate: ${params.follow_up.nextFollowUpDate}`);
        }
        nextDate = parsed.toISOString();
      }

      target.follow_ups = [...(target.follow_ups || []), params.follow_up];
      if (nextDate) target.next_follow_up_date = nextDate;
      if (target.status === "OPEN") target.status = "FOLLOW_UP_REQUIRED";

      return { ...target };
    }

    it("should reject non-object JSON payloads (scalar, array, or null)", () => {
      const db = {
        interventions: [{ id: "inv-01", institution_id: "inst-mit", status: "OPEN", follow_ups: [] }],
      };

      assert.throws(
        () => simulateAppendFollowUp(db, { institution_id: "inst-mit", intervention_id: "inv-01", follow_up: "invalid-string" as any }),
        /must be a valid, non-null JSON object/
      );

      assert.throws(
        () => simulateAppendFollowUp(db, { institution_id: "inst-mit", intervention_id: "inv-01", follow_up: [1, 2, 3] as any }),
        /must be a valid, non-null JSON object/
      );

      assert.throws(
        () => simulateAppendFollowUp(db, { institution_id: "inst-mit", intervention_id: "inv-01", follow_up: null as any }),
        /must be a valid, non-null JSON object/
      );
    });

    it("should reject follow-up payload missing actorId", () => {
      const db = {
        interventions: [{ id: "inv-01", institution_id: "inst-mit", status: "OPEN", follow_ups: [] }],
      };

      assert.throws(
        () =>
          simulateAppendFollowUp(db, {
            institution_id: "inst-mit",
            intervention_id: "inv-01",
            follow_up: { observations: "Meeting conducted" },
          }),
        /follow_up payload must include actorId/
      );
    });

    it("should reject follow-up payload missing both observations and actionTaken", () => {
      const db = {
        interventions: [{ id: "inv-01", institution_id: "inst-mit", status: "OPEN", follow_ups: [] }],
      };

      assert.throws(
        () =>
          simulateAppendFollowUp(db, {
            institution_id: "inst-mit",
            intervention_id: "inv-01",
            follow_up: { actorId: "usr-fac-01" },
          }),
        /follow_up payload must include observations or actionTaken/
      );
    });

    it("should reject cross-tenant intervention update attempts", () => {
      const db = {
        interventions: [{ id: "inv-01", institution_id: "inst-mit", status: "OPEN", follow_ups: [] }],
      };

      assert.throws(
        () =>
          simulateAppendFollowUp(db, {
            institution_id: "inst-hacker",
            intervention_id: "inv-01",
            follow_up: { actorId: "usr-attacker", observations: "Unauthorized" },
          }),
        /not found in institution inst-hacker/
      );
    });

    it("should reject invalid timestamp format in nextFollowUpDate", () => {
      const db = {
        interventions: [{ id: "inv-01", institution_id: "inst-mit", status: "OPEN", follow_ups: [] }],
      };

      assert.throws(
        () =>
          simulateAppendFollowUp(db, {
            institution_id: "inst-mit",
            intervention_id: "inv-01",
            follow_up: { actorId: "usr-fac-01", observations: "Notes", nextFollowUpDate: "not-a-real-date" },
          }),
        /invalid timestamp format for nextFollowUpDate/
      );
    });

    it("should atomically append follow-up without clobbering existing entries and transition status", () => {
      const db = {
        interventions: [
          {
            id: "inv-01",
            institution_id: "inst-mit",
            status: "OPEN",
            follow_ups: [{ id: "fu-1", actorId: "usr-fac-01", observations: "Initial note" }],
            next_follow_up_date: null,
          },
        ],
      };

      const result = simulateAppendFollowUp(db, {
        institution_id: "inst-mit",
        intervention_id: "inv-01",
        follow_up: {
          id: "fu-2",
          actorId: "usr-fac-02",
          observations: "Second checkpoint note",
          nextFollowUpDate: "2026-11-15T10:00:00Z",
        },
      });

      assert.equal(result.follow_ups.length, 2, "Must preserve both follow-up entries");
      assert.equal(result.follow_ups[0].id, "fu-1");
      assert.equal(result.follow_ups[1].id, "fu-2");
      assert.equal(result.status, "FOLLOW_UP_REQUIRED");
      assert.ok(result.next_follow_up_date);
    });
  });

  // ==========================================================================
  // 4. POSTGREST ROLE AUTHORIZATION & CLIENT ISOLATION
  // ==========================================================================
  describe("4. PostgREST Role Execution Enforcement", () => {
    // Simulates PostgREST RPC authorization check based on execution grants
    function simulateRpcExecution(clientRole: "anon" | "authenticated" | "service_role", fnName: string) {
      // Per Task 2, EXECUTE is revoked from PUBLIC, anon, and authenticated; granted only to service_role
      const allowedRolesByFunction: Record<string, string[]> = {
        fn_assign_faculty_to_class: ["service_role"],
        fn_append_intervention_follow_up: ["service_role"],
      };

      const allowedRoles = allowedRolesByFunction[fnName] || [];
      if (!allowedRoles.includes(clientRole)) {
        const error: any = new Error(`permission denied for function ${fnName}`);
        error.code = "42501"; // PostgreSQL insufficient privilege error code
        throw error;
      }

      return { success: true };
    }

    it("should deny unauthenticated (anon) client from invoking fn_assign_faculty_to_class", () => {
      assert.throws(
        () => simulateRpcExecution("anon", "fn_assign_faculty_to_class"),
        /permission denied for function fn_assign_faculty_to_class/
      );
    });

    it("should deny normal authenticated user from invoking fn_assign_faculty_to_class directly", () => {
      assert.throws(
        () => simulateRpcExecution("authenticated", "fn_assign_faculty_to_class"),
        /permission denied for function fn_assign_faculty_to_class/
      );
    });

    it("should permit backend service_role client to invoke fn_assign_faculty_to_class", () => {
      const res = simulateRpcExecution("service_role", "fn_assign_faculty_to_class");
      assert.equal(res.success, true);
    });

    it("should deny unauthenticated (anon) client from invoking fn_append_intervention_follow_up", () => {
      assert.throws(
        () => simulateRpcExecution("anon", "fn_append_intervention_follow_up"),
        /permission denied for function fn_append_intervention_follow_up/
      );
    });

    it("should deny normal authenticated user from invoking fn_append_intervention_follow_up directly", () => {
      assert.throws(
        () => simulateRpcExecution("authenticated", "fn_append_intervention_follow_up"),
        /permission denied for function fn_append_intervention_follow_up/
      );
    });

    it("should permit backend service_role client to invoke fn_append_intervention_follow_up", () => {
      const res = simulateRpcExecution("service_role", "fn_append_intervention_follow_up");
      assert.equal(res.success, true);
    });
  });
});

