/**
 * Safe local demo user setup script for freshly migrated development Supabase databases.
 * Refuses to run in production environments and never stores or prints shared passwords.
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;

export const ALLOWED_STAFF_ROLES = [
  "SUPER_ADMIN",
  "INSTITUTION_ADMIN",
  "DEPARTMENT_HEAD",
  "FACULTY_MEMBER",
  "FACULTY_MENTOR",
];

export function parseEnvContent(content) {
  const envObj = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    envObj[key] = val;
  }
  return envObj;
}

export function loadLocalDevEnv(rootDir = process.cwd(), targetEnv = process.env) {
  const prodEnvPath = path.join(rootDir, ".env.production.local");
  if (fs.existsSync(prodEnvPath)) {
    throw new Error(
      "Refusing to run: .env.production.local is present in this workspace. Remove or move production env files before running local demo setup."
    );
  }

  for (const fileName of [".env.local", ".env"]) {
    const fullPath = path.join(rootDir, fileName);
    if (!fs.existsSync(fullPath)) continue;
    const parsed = parseEnvContent(fs.readFileSync(fullPath, "utf8"));
    for (const [k, v] of Object.entries(parsed)) {
      if (targetEnv[k] === undefined || targetEnv[k] === "") {
        targetEnv[k] = v;
      }
    }
  }
  return targetEnv;
}

export function assertLocalDemoAllowed(env = process.env) {
  const nodeEnv = (env.NODE_ENV || "").trim().toLowerCase();
  if (nodeEnv === "production") {
    throw new Error(
      "Refusing to run: NODE_ENV is set to 'production'. This command is strictly for local development setup."
    );
  }

  const vercelEnv = (env.VERCEL_ENV || "").trim().toLowerCase();
  if (env.VERCEL === "1" || vercelEnv === "production" || vercelEnv === "preview") {
    throw new Error(
      "Refusing to run: Vercel deployment environment detected. Run this command only on a local development machine."
    );
  }

  const railwayEnv = (env.RAILWAY_ENVIRONMENT || "").trim().toLowerCase();
  if (railwayEnv === "production") {
    throw new Error(
      "Refusing to run: Railway production environment detected."
    );
  }

  if ((env.CI || "").trim().toLowerCase() === "true") {
    throw new Error(
      "Refusing to run in CI environment."
    );
  }

  const supabaseUrl = (env.SUPABASE_URL || "").trim();
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_KEY || "").trim();

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to .env.local and configure your personal Supabase database first."
    );
  }

  if (
    supabaseUrl.includes("[YOUR_PROJECT_REF]") ||
    supabaseUrl.includes("<") ||
    supabaseUrl.includes(">") ||
    serviceKey.includes("[YOUR_SUPABASE_SERVICE_ROLE_KEY]") ||
    serviceKey.includes("<") ||
    serviceKey.includes(">")
  ) {
    throw new Error(
      "Supabase environment variables still contain template placeholders. Replace them in .env.local with your local/development Supabase credentials."
    );
  }

  const isHttps = supabaseUrl.startsWith("https://");
  const isLocalHttp =
    supabaseUrl.startsWith("http://127.0.0.1") || supabaseUrl.startsWith("http://localhost");
  if (!isHttps && !isLocalHttp) {
    throw new Error("SUPABASE_URL must begin with https:// (or http://localhost for local Supabase CLI).");
  }

  return { supabaseUrl, serviceKey };
}

export function validateDemoUserInput({ name, email, role, institutionId, password, department }) {
  const cleanName = (name || "").trim();
  if (cleanName.length < 2 || cleanName.length > 120) {
    throw new Error("Name must be between 2 and 120 characters.");
  }

  const cleanEmail = (email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("A valid email address is required.");
  }

  const cleanRole = (role || "INSTITUTION_ADMIN").trim().toUpperCase();
  if (!ALLOWED_STAFF_ROLES.includes(cleanRole)) {
    throw new Error(`Role must be one of: ${ALLOWED_STAFF_ROLES.join(", ")}`);
  }

  const cleanInstitutionId = (institutionId || "inst-local-demo").trim();
  if (!cleanInstitutionId || cleanInstitutionId.length > 64) {
    throw new Error("Institution ID must be 1 to 64 characters.");
  }

  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }

  const cleanDept = department ? department.trim() : null;
  if (cleanRole === "DEPARTMENT_HEAD" && !cleanDept) {
    throw new Error("Department is required when creating a DEPARTMENT_HEAD demo user.");
  }

  return {
    name: cleanName,
    email: cleanEmail,
    role: cleanRole,
    institutionId: cleanInstitutionId,
    password,
    department: cleanDept,
  };
}

function askLine(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(
        new Error(
          "Interactive terminal required for password prompt. Alternatively set DEMO_USER_EMAIL and DEMO_USER_PASSWORD in your shell."
        )
      );
      return;
    }

    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";
    const cleanup = () => {
      stdin.removeListener("data", onData);
      if (stdin.isTTY) stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    };

    const onData = (ch) => {
      for (const char of ch) {
        if (char === "\r" || char === "\n" || char === "\u0004") {
          cleanup();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          cleanup();
          process.stdout.write("\n");
          reject(new Error("Setup canceled by user."));
          return;
        }
        if (char === "\u007f" || char === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
          }
          continue;
        }
        value += char;
      }
    };

    stdin.on("data", onData);
  });
}

export async function createDemoUser({
  supabase,
  name,
  email,
  role,
  institutionId,
  password,
  department,
}) {
  const validated = validateDemoUserInput({
    name,
    email,
    role,
    institutionId,
    password,
    department,
  });

  // Check across the email to match the login route's email lookup behavior
  const { data: existingUser, error: lookupError } = await supabase
    .from("users")
    .select("id, email, institution_id, role")
    .eq("email", validated.email)
    .maybeSingle();

  if (lookupError) {
    throw new Error(`Failed to query users table: ${lookupError.message}`);
  }

  if (existingUser) {
    throw new Error(
      `A user with email '${validated.email}' already exists (institution: '${existingUser.institution_id}'). Refusing to overwrite existing account credentials.`
    );
  }

  // Ensure baseline institution configuration exists without overwriting an existing config
  const { error: cfgError } = await supabase.from("institution_configs").upsert(
    {
      institution_id: validated.institutionId,
      active_academic_term: "AY2025_26_ODD",
      risk_thresholds: {
        minAttendanceRate: 75.0,
        criticalAttendanceRate: 70.0,
        attendanceWatchRate: 80.0,
        midtermPassMark: 50.0,
        minAssignmentCompletionRate: 75.0,
        criticalAssignmentCompletionRate: 60.0,
        assignmentWatchRate: 85.0,
        minCgpaWarning: 6.25,
        criticalCgpa: 5.0,
        cgpaWatch: 7.0,
      },
      updated_by: "local_demo_setup",
    },
    { onConflict: "institution_id", ignoreDuplicates: true }
  );

  if (cfgError) {
    throw new Error(`Failed to ensure institution config: ${cfgError.message}`);
  }

  const passwordHash = await bcrypt.hash(validated.password, SALT_ROUNDS);

  const { data: created, error: insertError } = await supabase
    .from("users")
    .insert({
      institution_id: validated.institutionId,
      name: validated.name,
      email: validated.email,
      role: validated.role,
      department: validated.department,
      password_hash: passwordHash,
      status: "ACTIVE",
    })
    .select("id, institution_id, name, email, role, department, status")
    .single();

  if (insertError) {
    throw new Error(`Failed to create demo user: ${insertError.message}`);
  }

  return created;
}

async function main() {
  console.log("============================================================");
  console.log("EDU-INSIGHT — Safe Local Demo User Setup");
  console.log("============================================================\n");

  loadLocalDevEnv(process.cwd(), process.env);
  const { supabaseUrl, serviceKey } = assertLocalDemoAllowed(process.env);

  let email = (process.env.DEMO_USER_EMAIL || "").trim();
  let name = (process.env.DEMO_USER_NAME || "").trim();
  let role = (process.env.DEMO_USER_ROLE || "").trim();
  let institutionId = (process.env.DEMO_INSTITUTION_ID || "").trim();
  let department = (process.env.DEMO_USER_DEPARTMENT || "").trim();
  let password = process.env.DEMO_USER_PASSWORD || "";

  if (!email) {
    email = (await askLine("Demo user email (e.g. demo.admin@example.edu): ")) || "";
  }
  if (!name) {
    name = (await askLine("Full name [Demo Administrator]: ")) || "Demo Administrator";
  }
  if (!role) {
    console.log(`Available staff roles: ${ALLOWED_STAFF_ROLES.join(", ")}`);
    role = (await askLine("Role [INSTITUTION_ADMIN]: ")) || "INSTITUTION_ADMIN";
  }
  if (role.trim().toUpperCase() === "DEPARTMENT_HEAD" && !department) {
    department = await askLine("Department name (required for DEPARTMENT_HEAD): ");
  }
  if (!institutionId) {
    institutionId = (await askLine("Institution ID [inst-local-demo]: ")) || "inst-local-demo";
  }
  if (!password) {
    const first = await askHidden(`Choose a local password (min ${MIN_PASSWORD_LENGTH} chars, hidden): `);
    const confirm = await askHidden("Confirm password (hidden): ");
    if (first !== confirm) {
      throw new Error("Passwords did not match. Aborting without changes.");
    }
    password = first;
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const created = await createDemoUser({
    supabase,
    name,
    email,
    role,
    institutionId,
    password,
    department: department || undefined,
  });

  // Clear local password reference immediately
  password = "";

  console.log("\nLocal demo user created successfully:");
  console.log(`  Email:          ${created.email}`);
  console.log(`  Role:           ${created.role}`);
  console.log(`  Institution ID: ${created.institution_id}`);
  console.log("\nNext steps:");
  console.log("  1. Start the local server: npm run dev");
  console.log("  2. Open http://localhost:3000/login");
  console.log("  3. Sign in with the email and password you just configured.\n");
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  main().catch((err) => {
    console.error(`\nSetup failed: ${err.message}`);
    process.exit(1);
  });
}
