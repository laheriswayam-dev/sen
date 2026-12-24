/**
 * EDU-INSIGHT — FIX 6.2: ISOLATED POSTGRESQL MIGRATION EXECUTION TEST
 * Validates supabase/migrations/20261118_risk_predictions_persistence.sql
 * against a disposable local PostgreSQL 16 WASM database (PGlite).
 *
 * STRICT GUARANTEE: Never connects to remote production Supabase.
 */

import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";

async function runIsolatedMigrationTest() {
  console.log("================================================================================");
  console.log("EDU-INSIGHT — FIX 6.2: ISOLATED POSTGRESQL MIGRATION EXECUTION TEST");
  console.log("Timestamp:", new Date().toISOString());
  console.log("================================================================================\n");

  // Initialize disposable in-memory PostgreSQL instance
  const db = new PGlite();
  
  const versionRes = await db.query("SELECT version();");
  console.log("[Setup] Disposable PostgreSQL Engine:", versionRes.rows[0].version);

  // ---------------------------------------------------------------------------
  // Step 1: Create minimal public.students table with UUID primary key
  // ---------------------------------------------------------------------------
  console.log("\n[Step 1] Creating isolated prerequisite schema (public.students)...");
  await db.exec(`
    CREATE TABLE IF NOT EXISTS public.students (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      institution_id VARCHAR(64) NOT NULL,
      student_id VARCHAR(32) NOT NULL,
      first_name VARCHAR(60) NOT NULL,
      last_name VARCHAR(60) NOT NULL,
      email VARCHAR(255) NOT NULL,
      department VARCHAR(100) NOT NULL,
      cohort VARCHAR(64) NOT NULL,
      semester INT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'ENROLLED'
    );

    INSERT INTO public.students (
      id, institution_id, student_id, first_name, last_name, email, department, cohort, semester, status
    ) VALUES (
      'e7b1e84a-251c-4b62-b9e7-578f7734bb61',
      'inst-mitadt-pune',
      'ADT25SOCB0072',
      'Aditya',
      'Sharma',
      'aditya.sharma@mitadt.edu.in',
      'Computer Science and Engineering',
      '2024-2028',
      3,
      'ENROLLED'
    );
  `);
  console.log("✓ Created public.students and inserted test student row: ADT25SOCB0072 (UUID: e7b1e84a-251c-4b62-b9e7-578f7734bb61)");

  // ---------------------------------------------------------------------------
  // Step 2: Create required Supabase roles: anon, authenticated, service_role
  // ---------------------------------------------------------------------------
  console.log("\n[Step 2] Provisioning Supabase roles: anon, authenticated, service_role...");
  await db.exec(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN;
      END IF;
    END;
    $$;
  `);
  const roles = await db.query("SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') ORDER BY rolname;");
  console.log("✓ Provisioned roles:", roles.rows.map(r => r.rolname).join(", "));
  assert.equal(roles.rows.length, 3);

  // ---------------------------------------------------------------------------
  // Step 3: Execute complete migration against disposable database
  // ---------------------------------------------------------------------------
  const migrationPath = path.resolve("supabase/migrations/20261118_risk_predictions_persistence.sql");
  console.log(`\n[Step 3] Reading and executing migration from: ${migrationPath}...`);
  const migrationSql = fs.readFileSync(migrationPath, "utf8");

  await db.exec(migrationSql);
  console.log("✓ Migration executed successfully without errors!");

  // ---------------------------------------------------------------------------
  // Step 4: Verify columns, data types, constraints, indexes, RLS, grants, trigger
  // ---------------------------------------------------------------------------
  console.log("\n[Step 4] Verifying table structure, columns, types, indexes, and triggers...");
  
  // 4a. Columns & types
  const colRes = await db.query(`
    SELECT column_name, data_type, is_nullable, character_maximum_length, numeric_precision, numeric_scale
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'risk_predictions'
    ORDER BY ordinal_position;
  `);

  console.log(`Found ${colRes.rows.length} columns in public.risk_predictions:`);
  for (const c of colRes.rows) {
    const details = c.character_maximum_length 
      ? `(${c.character_maximum_length})` 
      : (c.numeric_precision ? `(${c.numeric_precision},${c.numeric_scale})` : "");
    console.log(`  • ${c.column_name.padEnd(30)} ${c.data_type}${details} (nullable: ${c.is_nullable})`);
  }

  assert.equal(colRes.rows.length, 26, "Expected exactly 26 columns in public.risk_predictions");
  
  const colMap = Object.fromEntries(colRes.rows.map(r => [r.column_name, r]));
  assert.equal(colMap.predicted_risk_score.data_type, "numeric");
  assert.equal(colMap.predicted_risk_score.numeric_precision, 5);
  assert.equal(colMap.predicted_risk_score.numeric_scale, 2);
  assert.equal(colMap.predicted_failure_probability.data_type, "numeric");
  assert.equal(colMap.predicted_failure_probability.numeric_precision, 4);
  assert.equal(colMap.predicted_failure_probability.numeric_scale, 3);
  assert.equal(colMap.student_ref.is_nullable, "YES", "student_ref must be nullable");
  assert.equal(colMap.feature_snapshot_id.is_nullable, "YES", "feature_snapshot_id must be nullable");

  // 4b. Constraints
  const constrRes = await db.query(`
    SELECT conname, contype, pg_get_constraintdef(c.oid) as def, c.confrelid::regclass::text as foreign_table
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public' AND t.relname = 'risk_predictions';
  `);
  console.log(`\nVerified ${constrRes.rows.length} constraints on public.risk_predictions:`);
  for (const c of constrRes.rows) {
    console.log(`  • [${c.contype}] ${c.conname}: ${c.def}`);
  }
  const hasStudentFk = constrRes.rows.some(c => c.contype === 'f' && (c.foreign_table === 'students' || c.foreign_table === 'public.students'));
  assert.ok(hasStudentFk, "Foreign key constraint referencing public.students(id) must exist");

  // 4c. Indexes
  const idxRes = await db.query(`
    SELECT indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'risk_predictions'
    ORDER BY indexname;
  `);
  console.log(`\nVerified ${idxRes.rows.length} indexes on public.risk_predictions:`);
  for (const i of idxRes.rows) {
    console.log(`  • ${i.indexname}: ${i.indexdef}`);
  }
  const idxNames = idxRes.rows.map(i => i.indexname);
  assert.ok(idxNames.includes("idx_risk_predictions_inst_stu"));
  assert.ok(idxNames.includes("idx_risk_predictions_inst_level"));
  assert.ok(idxNames.includes("idx_risk_predictions_student_ref"));
  assert.ok(idxNames.includes("idx_risk_predictions_snapshot"));

  // 4d. Trigger
  const trgRes = await db.query(`
    SELECT trigger_name, action_timing, event_manipulation, action_statement
    FROM information_schema.triggers
    WHERE event_object_schema = 'public' AND event_object_table = 'risk_predictions';
  `);
  console.log(`\nVerified triggers on public.risk_predictions:`);
  for (const t of trgRes.rows) {
    console.log(`  • ${t.trigger_name} [${t.action_timing} ${t.event_manipulation}]: ${t.action_statement}`);
  }
  assert.ok(trgRes.rows.some(t => t.trigger_name === 'trg_prevent_risk_prediction_mutation'));

  // 4e. RLS Policy
  const rlsRes = await db.query(`
    SELECT policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'risk_predictions';
  `);
  console.log(`\nVerified RLS policies:`);
  for (const p of rlsRes.rows) {
    console.log(`  • ${p.policyname} (roles: ${p.roles}, cmd: ${p.cmd})`);
  }
  assert.ok(rlsRes.rows.some(p => p.policyname === 'service_role_all_risk_predictions'));

  // ---------------------------------------------------------------------------
  // Step 5: Insert test risk prediction with score 82.80 and verify exact retrieval
  // ---------------------------------------------------------------------------
  console.log("\n[Step 5] Inserting test risk prediction with decimal score 82.80...");
  const insertRes = await db.query(`
    INSERT INTO public.risk_predictions (
      institution_id,
      student_id,
      student_ref,
      class_id,
      target_type,
      target_semester,
      predicted_risk_score,
      predicted_failure_probability,
      risk_level,
      confidence_score,
      model_provider,
      model_name,
      model_version,
      explanation,
      contributing_factors,
      recommended_interventions,
      assessed_by_role,
      assessed_by_user_id
    ) VALUES (
      'inst-mitadt-pune',
      'ADT25SOCB0072',
      'e7b1e84a-251c-4b62-b9e7-578f7734bb61',
      'CLASS-CSE-2024-SEM3-A',
      'SEMESTER_FAILURE',
      3,
      82.80,
      0.828,
      'CRITICAL',
      0.950,
      'DETERMINISTIC_RULE_ENGINE',
      'CanonicalRiskService',
      'rule-v2.0',
      'Attendance 50% below 75% target and 4 backlogs.',
      '[{"category": "ATTENDANCE", "factor": "Attendance 50%", "impact": "HIGH", "pointsContributed": 35}]'::jsonb,
      '[{"title": "Academic Tutoring", "priority": "HIGH"}]'::jsonb,
      'INSTITUTION_ADMIN',
      'usr-admin-1'
    ) RETURNING id, student_id, predicted_risk_score, predicted_failure_probability, risk_level, model_provider, model_name, model_version;
  `);

  console.log("✓ Inserted record:", insertRes.rows[0]);
  const insertedId = insertRes.rows[0].id;
  
  // Exact Decimal Verification
  const selectRes = await db.query(`
    SELECT id, student_id, predicted_risk_score, predicted_failure_probability, risk_level, model_provider
    FROM public.risk_predictions
    WHERE id = $1;
  `, [insertedId]);

  const row = selectRes.rows[0];
  console.log("✓ Retrieved record:", row);
  assert.equal(Number(row.predicted_risk_score), 82.80, "Score must be exactly 82.80");
  assert.equal(Number(row.predicted_failure_probability), 0.828, "Failure probability must be exactly 0.828");
  assert.equal(row.risk_level, "CRITICAL");
  assert.equal(row.model_provider, "DETERMINISTIC_RULE_ENGINE");

  // ---------------------------------------------------------------------------
  // Step 6: Verify UPDATE and DELETE are rejected by the append-only trigger
  // ---------------------------------------------------------------------------
  console.log("\n[Step 6] Testing append-only mutation protection (UPDATE and DELETE)...");

  // 6a. Test UPDATE rejection
  let updateBlocked = false;
  try {
    await db.query(`UPDATE public.risk_predictions SET risk_level = 'LOW' WHERE id = $1;`, [insertedId]);
  } catch (err) {
    updateBlocked = true;
    console.log("✓ UPDATE was correctly rejected with exception:", err.message);
    assert.match(err.message, /Risk predictions are immutable historical audit records and cannot be updated/);
  }
  assert.ok(updateBlocked, "Trigger MUST reject UPDATE operations");

  // 6b. Test DELETE rejection
  let deleteBlocked = false;
  try {
    await db.query(`DELETE FROM public.risk_predictions WHERE id = $1;`, [insertedId]);
  } catch (err) {
    deleteBlocked = true;
    console.log("✓ DELETE was correctly rejected with exception:", err.message);
    assert.match(err.message, /Risk predictions are immutable historical audit records and cannot be deleted/);
  }
  assert.ok(deleteBlocked, "Trigger MUST reject DELETE operations");

  // Verify record remains unaltered
  const countRes = await db.query("SELECT COUNT(*) as count, predicted_risk_score FROM public.risk_predictions GROUP BY predicted_risk_score;");
  assert.equal(Number(countRes.rows[0].count), 1);
  assert.equal(Number(countRes.rows[0].predicted_risk_score), 82.80);
  console.log("✓ Database state intact: Record was not mutated or deleted.");

  // ---------------------------------------------------------------------------
  // Step 7: Verify table privileges: service_role vs anon vs authenticated
  // ---------------------------------------------------------------------------
  console.log("\n[Step 7] Checking table privileges for service_role, anon, authenticated...");
  
  const privRes = await db.query(`
    SELECT 
      has_table_privilege('service_role', 'public.risk_predictions', 'SELECT') as sr_select,
      has_table_privilege('service_role', 'public.risk_predictions', 'INSERT') as sr_insert,
      has_table_privilege('service_role', 'public.risk_predictions', 'UPDATE') as sr_update,
      has_table_privilege('service_role', 'public.risk_predictions', 'DELETE') as sr_delete,
      has_table_privilege('anon', 'public.risk_predictions', 'SELECT') as anon_select,
      has_table_privilege('anon', 'public.risk_predictions', 'INSERT') as anon_insert,
      has_table_privilege('authenticated', 'public.risk_predictions', 'SELECT') as auth_select,
      has_table_privilege('authenticated', 'public.risk_predictions', 'INSERT') as auth_insert;
  `);

  const p = privRes.rows[0];
  console.log("Table privileges result:");
  console.log("  • service_role:  SELECT:", p.sr_select, "| INSERT:", p.sr_insert, "| UPDATE:", p.sr_update, "| DELETE:", p.sr_delete);
  console.log("  • anon:          SELECT:", p.anon_select, "| INSERT:", p.anon_insert);
  console.log("  • authenticated: SELECT:", p.auth_select, "| INSERT:", p.auth_insert);

  assert.equal(p.sr_select, true, "service_role must have SELECT privilege");
  assert.equal(p.sr_insert, true, "service_role must have INSERT privilege");
  assert.equal(p.anon_select, false, "anon must NOT have SELECT privilege");
  assert.equal(p.anon_insert, false, "anon must NOT have INSERT privilege");
  assert.equal(p.auth_select, false, "authenticated must NOT have SELECT privilege");
  assert.equal(p.auth_insert, false, "authenticated must NOT have INSERT privilege");

  // ---------------------------------------------------------------------------
  // Step 8: Execute migration a second time and verify idempotency
  // ---------------------------------------------------------------------------
  console.log("\n[Step 8] Testing migration idempotency (re-executing complete migration script)...");
  await db.exec(migrationSql);
  console.log("✓ Second execution completed without error (100% idempotent).");

  // Verify record and table still healthy
  const finalCount = await db.query("SELECT COUNT(*) as count FROM public.risk_predictions;");
  assert.equal(Number(finalCount.rows[0].count), 1);
  console.log("✓ Existing data preserved after second migration run: 1 record present.");

  await db.close();
  console.log("\n================================================================================");
  console.log("ALL 8 VERIFICATION CHECKS PASSED PERFECTLY IN DISPOSABLE POSTGRESQL 16");
  console.log("ZERO REMOTE PRODUCTION CALLS MADE");
  console.log("================================================================================\n");
}

runIsolatedMigrationTest().catch((err) => {
  console.error("FATAL ERROR IN ISOLATED MIGRATION TEST:", err);
  process.exit(1);
});
