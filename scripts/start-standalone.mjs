/**
 * EDU-INSIGHT — Safe Standalone Server Startup Script
 * File: scripts/start-standalone.mjs
 * 
 * Safely loads required environment variables (AUTH_SECRET, database URLs, etc.)
 * into process.env prior to invoking Next.js standalone server.js.
 * Ensures standalone static assets (.next/static and public) are properly synchronized.
 * 
 * Security Guarantees:
 * 1. Never prints secret values or exposes credentials in stdout/stderr.
 * 2. Validates that AUTH_SECRET is present and >= 32 characters long.
 * 3. Runs in-process without spawning uncontrolled child processes.
 * 4. Priority loads from .env.production.local, .env.local, .env without altering disk files.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// Priority order: .env.production.local -> .env.local -> .env
const envFiles = [".env.production.local", ".env.local", ".env"];
let loadedEnvFile = null;

for (const envFile of envFiles) {
  const fullPath = path.join(rootDir, envFile);
  if (fs.existsSync(fullPath)) {
    const content = fs.readFileSync(fullPath, "utf8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) {
        const idx = trimmed.indexOf("=");
        if (idx > 0) {
          const key = trimmed.slice(0, idx).trim();
          let val = trimmed.slice(idx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
          }
          if (process.env[key] === undefined) {
            process.env[key] = val;
          }
        }
      }
    }
    if (!loadedEnvFile) loadedEnvFile = envFile;
  }
}

// Server configuration
process.env.PORT = process.env.PORT || "3000";
process.env.NODE_ENV = "production";

const authSecret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
if (!authSecret) {
  console.error("❌ FATAL: Neither AUTH_SECRET nor NEXTAUTH_SECRET is configured.");
  process.exit(1);
}

if (authSecret.length < 32) {
  console.error("❌ FATAL: AUTH_SECRET must be at least 32 characters long.");
  process.exit(1);
}

console.log("================================================================================");
console.log("EDU-INSIGHT — SECURE STANDALONE SERVER INITIALIZATION");
console.log("Timestamp:", new Date().toISOString());
console.log(`Environment source: ${loadedEnvFile || 'system environment'}`);
console.log(`Security validation: AUTH_SECRET verified (${authSecret.length} chars, non-empty)`);
console.log(`Target port: ${process.env.PORT}`);
console.log("================================================================================");

const standaloneServerPath = path.join(rootDir, ".next", "standalone", "server.js");
if (!fs.existsSync(standaloneServerPath)) {
  console.error(`❌ FATAL: Standalone server build not found at: ${standaloneServerPath}`);
  console.error("Please run 'npm run build' before starting the standalone server.");
  process.exit(1);
}

// Synchronize static files and public folder for Next.js standalone server
const srcStatic = path.join(rootDir, ".next", "static");
const destStatic = path.join(rootDir, ".next", "standalone", ".next", "static");
if (fs.existsSync(srcStatic)) {
  fs.cpSync(srcStatic, destStatic, { recursive: true });
}

const srcPublic = path.join(rootDir, "public");
const destPublic = path.join(rootDir, ".next", "standalone", "public");
if (fs.existsSync(srcPublic)) {
  fs.cpSync(srcPublic, destPublic, { recursive: true });
}

const require = createRequire(import.meta.url);
require(standaloneServerPath);
