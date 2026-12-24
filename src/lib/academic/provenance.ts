/**
 * EDU-INSIGHT — Academic Data Provenance Engine
 * 
 * Formal Provenance States:
 * 1. SYNTHETIC_DEMO: Artificially generated for algorithm validation, demo previews, and system tests.
 * 2. IMPORTED_UNVERIFIED: Ingested through CSV upload or external ERP webhook, awaiting formal institutional sign-off.
 * 3. VERIFIED_INSTITUTIONAL: Officially certified and verified by the University Controller of Examinations or Registrar.
 * 4. UNKNOWN: Legacy or untagged records with unverified pedigree (treated as unverified).
 */

export type ProvenanceState =
  | "SYNTHETIC_DEMO"
  | "IMPORTED_UNVERIFIED"
  | "VERIFIED_INSTITUTIONAL"
  | "UNKNOWN";

export interface ProvenanceMetadata {
  state: ProvenanceState;
  displayName: string;
  badgeClass: string;
  isOfficialExaminationRecord: boolean;
  requiresDisclaimers: boolean;
  auditDescription: string;
}

export function getProvenanceMetadata(state?: ProvenanceState | string | null): ProvenanceMetadata {
  const normState = (state || "UNKNOWN").toUpperCase() as ProvenanceState;

  switch (normState) {
    case "VERIFIED_INSTITUTIONAL":
      return {
        state: "VERIFIED_INSTITUTIONAL",
        displayName: "Verified Institutional Record",
        badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
        isOfficialExaminationRecord: true,
        requiresDisclaimers: false,
        auditDescription: "Formally certified university academic record.",
      };

    case "IMPORTED_UNVERIFIED":
      return {
        state: "IMPORTED_UNVERIFIED",
        displayName: "Imported (Unverified)",
        badgeClass: "bg-blue-100 text-blue-800 border-blue-300",
        isOfficialExaminationRecord: false,
        requiresDisclaimers: true,
        auditDescription: "Ingested via external CSV/ERP data connector; pending university verification.",
      };

    case "SYNTHETIC_DEMO":
      return {
        state: "SYNTHETIC_DEMO",
        displayName: "Synthetic Demonstration Record",
        badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
        isOfficialExaminationRecord: false,
        requiresDisclaimers: true,
        auditDescription: "Artificially generated demonstration metric for MIT-ADT University Pune prototype.",
      };

    case "UNKNOWN":
    default:
      return {
        state: "UNKNOWN",
        displayName: "Unverified / Unknown Provenance",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
        isOfficialExaminationRecord: false,
        requiresDisclaimers: true,
        auditDescription: "Pedigree not certified; treated as unverified.",
      };
  }
}

import { isDocumentedSeedRecordId } from "./seed-manifest.ts";

/**
 * Authoritative Provenance Resolver
 * 
 * Evaluation Order:
 * 1. Explicit verification flags (VERIFIED_INSTITUTIONAL / isVerified: true).
 * 2. Explicit synthetic markers (SYNTHETIC_DEMO / DEMO_SEED / migrationRunId).
 * 3. Explicit unverified imports (IMPORTED_UNVERIFIED / ERP_IMPORT / CSV_IMPORT).
 * 4. Documented synthetic seed manifest match (doc._id in MIT_ADT_SEED_ACADEMIC_RECORD_IDS).
 * 5. Unknown / Unverified fallback (strictly UNKNOWN, never guessed as verified).
 */
export function resolveRecordProvenance(doc: {
  _id?: string | { toString(): string } | null;
  provenanceState?: string;
  sourceSystem?: string;
  migrationRunId?: string;
  isVerified?: boolean;
  isDemo?: boolean;
  seedBatchId?: string;
  isDocumentedSeed?: boolean;
  datasetContext?: string;
}): ProvenanceState {
  // 1. Explicit Verification
  if (doc.provenanceState === "VERIFIED_INSTITUTIONAL" || doc.isVerified === true) {
    return "VERIFIED_INSTITUTIONAL";
  }

  // 2. Explicit Synthetic Markers
  if (
    doc.provenanceState === "SYNTHETIC_DEMO" ||
    doc.sourceSystem === "DEMO_SEED" ||
    doc.isDemo === true ||
    Boolean(doc.migrationRunId)
  ) {
    return "SYNTHETIC_DEMO";
  }

  // 3. Explicit Imported Unverified
  if (
    doc.provenanceState === "IMPORTED_UNVERIFIED" ||
    doc.sourceSystem === "ERP_IMPORT" ||
    doc.sourceSystem === "CSV_IMPORT"
  ) {
    return "IMPORTED_UNVERIFIED";
  }

  // 4. Documented Seed Manifest Match (1,141 Pre-Migration Seed Records)
  if (
    isDocumentedSeedRecordId(doc._id) ||
    doc.isDocumentedSeed === true ||
    doc.seedBatchId === "MIT_ADT_2026_SEED_V1" ||
    doc.datasetContext === "MIT_ADT_SYNTHETIC_PROTOTYPE"
  ) {
    return "SYNTHETIC_DEMO";
  }

  // 5. Unknown Fallback (Untagged and outside documented seed manifest)
  return "UNKNOWN";
}
