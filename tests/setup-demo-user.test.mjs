import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import bcrypt from "bcryptjs";
import {
  assertLocalDemoAllowed,
  createDemoUser,
  loadLocalDevEnv,
  validateDemoUserInput,
} from "../scripts/setup-demo-user.mjs";

const validDevEnv = {
  NODE_ENV: "development",
  SUPABASE_URL: "https://example-dev-project.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "example_dev_service_role_key_placeholder_12345",
};

test("assertLocalDemoAllowed refuses production NODE_ENV", () => {
  assert.throws(
    () => assertLocalDemoAllowed({ ...validDevEnv, NODE_ENV: "production" }),
    /NODE_ENV is set to 'production'/
  );
});

test("assertLocalDemoAllowed refuses Vercel, Railway, and CI environments", () => {
  assert.throws(
    () => assertLocalDemoAllowed({ ...validDevEnv, VERCEL: "1" }),
    /Vercel deployment environment/
  );
  assert.throws(
    () => assertLocalDemoAllowed({ ...validDevEnv, VERCEL_ENV: "production" }),
    /Vercel deployment environment/
  );
  assert.throws(
    () => assertLocalDemoAllowed({ ...validDevEnv, RAILWAY_ENVIRONMENT: "production" }),
    /Railway production environment/
  );
  assert.throws(
    () => assertLocalDemoAllowed({ ...validDevEnv, CI: "true" }),
    /CI environment/
  );
});

test("assertLocalDemoAllowed refuses missing or placeholder Supabase config", () => {
  assert.throws(
    () => assertLocalDemoAllowed({ NODE_ENV: "development" }),
    /Missing SUPABASE_URL/
  );
  assert.throws(
    () =>
      assertLocalDemoAllowed({
        NODE_ENV: "development",
        SUPABASE_URL: "https://[YOUR_PROJECT_REF].supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "valid_length_key_1234567890",
      }),
    /template placeholders/
  );
});

test("loadLocalDevEnv refuses execution if .env.production.local exists", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "edu-demo-test-"));
  try {
    fs.writeFileSync(path.join(tmpDir, ".env.production.local"), 'NODE_ENV="production"\n');
    assert.throws(
      () => loadLocalDevEnv(tmpDir, {}),
      /\.env\.production\.local is present/
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("validateDemoUserInput enforces strong passwords and staff-only roles", () => {
  assert.throws(
    () =>
      validateDemoUserInput({
        name: "Demo Admin",
        email: "demo@example.edu",
        role: "INSTITUTION_ADMIN",
        institutionId: "inst-local-demo",
        password: "short",
      }),
    /at least 8 characters/
  );

  assert.throws(
    () =>
      validateDemoUserInput({
        name: "Demo Student",
        email: "student@example.edu",
        role: "STUDENT",
        institutionId: "inst-local-demo",
        password: "chosen-local-passphrase",
      }),
    /Role must be one of/
  );

  assert.throws(
    () =>
      validateDemoUserInput({
        name: "Demo HOD",
        email: "hod@example.edu",
        role: "DEPARTMENT_HEAD",
        institutionId: "inst-local-demo",
        password: "chosen-local-passphrase",
      }),
    /Department is required/
  );
});

test("createDemoUser hashes password with bcrypt and refuses duplicate emails", async () => {
  const insertedUsers = [];
  const upsertedConfigs = [];

  function makeMockSupabase(existingRow = null) {
    return {
      from(table) {
        if (table === "users") {
          return {
            select() {
              return {
                eq() {
                  return {
                    async maybeSingle() {
                      return { data: existingRow, error: null };
                    },
                  };
                },
              };
            },
            insert(row) {
              insertedUsers.push(row);
              return {
                select() {
                  return {
                    async single() {
                      return { data: { id: "usr-demo-1", ...row }, error: null };
                    },
                  };
                },
              };
            },
          };
        }
        if (table === "institution_configs") {
          return {
            async upsert(row, opts) {
              upsertedConfigs.push({ row, opts });
              return { data: row, error: null };
            },
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      },
    };
  }

  const chosenPassword = `LocalOnly-${Date.now()}-Secret`;
  const created = await createDemoUser({
    supabase: makeMockSupabase(null),
    name: "Local Demo Admin",
    email: "Demo.Admin@Example.Edu",
    role: "INSTITUTION_ADMIN",
    institutionId: "inst-local-demo",
    password: chosenPassword,
  });

  assert.equal(created.email, "demo.admin@example.edu");
  assert.equal(created.role, "INSTITUTION_ADMIN");
  assert.equal(insertedUsers.length, 1);
  assert.notEqual(insertedUsers[0].password_hash, chosenPassword);
  assert.equal(await bcrypt.compare(chosenPassword, insertedUsers[0].password_hash), true);
  assert.equal(upsertedConfigs[0].opts.ignoreDuplicates, true);

  await assert.rejects(
    () =>
      createDemoUser({
        supabase: makeMockSupabase({
          id: "usr-existing",
          email: "demo.admin@example.edu",
          institution_id: "inst-local-demo",
          role: "INSTITUTION_ADMIN",
        }),
        name: "Duplicate User",
        email: "demo.admin@example.edu",
        role: "INSTITUTION_ADMIN",
        institutionId: "inst-local-demo",
        password: chosenPassword,
      }),
    /already exists/
  );
});
