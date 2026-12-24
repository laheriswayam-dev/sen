/**
 * EDU-INSIGHT — Authoritative Architecture & Phased Roadmap State
 *
 * Single source of truth for architectural subsystem and roadmap phases.
 * Strictly reflects governance closure in .gsd/ROADMAP.md and .gsd/STATE.md.
 */

export interface RoadmapSubsystem {
  phaseId: number;
  name: string;
  category: string;
  status: string;
  details: string;
  isComplete: boolean;
  accent: "success" | "purple" | "amber" | "neutral";
}

export const AUTHORITATIVE_ROADMAP_SUBSYSTEMS: RoadmapSubsystem[] = [
  {
    phaseId: 1,
    name: "Phase 1: MIT-ADT Executive Dashboard Workspace",
    category: "UI-First Architecture",
    status: "Completed & Closed",
    isComplete: true,
    details: "Official MIT-ADT visual identity, deep purple (#512A74) & amber marigold (#FF9100) tokens, early warning table.",
    accent: "success",
  },
  {
    phaseId: 2,
    name: "Phase 2: Application-Wide UI Consistency",
    category: "UI-First Architecture",
    status: "Completed & Closed",
    isComplete: true,
    details: "All 5 Modules (2.1 to 2.5) delivered and verified: Student Directory, Profile Orchestrator, Interventions, Analytics, Reports, Settings, Administration & ERP Governance.",
    accent: "success",
  },
  {
    phaseId: 3,
    name: "Phase 3: Academic Domain & CBCS Rules Engine",
    category: "Core Academic Engineering",
    status: "Pending (Pre-Flight Planning)",
    isComplete: false,
    details: "MIT-ADT 10-point CBCS grade scheme, SGPA/CGPA calculations, active backlog lifecycles, and lecture-ratio attendance. Pre-flight baseline inspection and verification planning authorized.",
    accent: "neutral",
  },
  {
    phaseId: 4,
    name: "Phase 4: Security, RBAC & CSV Export Defense",
    category: "Security & Tenancy",
    status: "Pending Verification",
    isComplete: false,
    details: "Fail-closed JWT session auth, mentor scoping, strict RFC 4180 CSV export with formula injection defense (=+-@|\\t\\r%).",
    accent: "neutral",
  },
  {
    phaseId: 5,
    name: "Phase 5: University Deployment Readiness",
    category: "Operational Readiness",
    status: "Pending Remote Migration",
    isComplete: false,
    details: "Supabase PostgreSQL data layer operational; local migration 20261104 authored and pending remote execution in Phase B.",
    accent: "neutral",
  },
  {
    phaseId: 6,
    name: "Phase 6: Grounded AI & Machine Learning Governance",
    category: "Decision Support Governance",
    status: "Deterministic Rule-v2.0 Active",
    isComplete: false,
    details: "Heuristic rule-v2.0 engine active. ML models marked non-operational. Outbound Google Gemini advisor decoupled with human authorization required.",
    accent: "amber",
  },
];
