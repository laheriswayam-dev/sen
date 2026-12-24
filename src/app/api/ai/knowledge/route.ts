/**
 * EDU-INSIGHT 2.0 — Academic Knowledge Library API
 *
 * Route: GET /api/ai/knowledge
 * Classification: Document-Grounded Academic Knowledge Inspection & Lexical Search
 * Mode: Synthetic-Data Cloud Demonstration
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { AUTHORIZED_ADVISOR_ROLES } from "@/lib/ai/cloudflare-advisor-client";
import { KnowledgeService } from "@/lib/ai/knowledge/knowledge-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session || !session.institutionId || session.institutionId.trim().length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: "Valid authenticated user session with active institution scope required to access the Academic Knowledge Library.",
        },
        { status: 401 }
      );
    }

    if (!AUTHORIZED_ADVISOR_ROLES.has(session.role)) {
      return NextResponse.json(
        {
          success: false,
          error: "FORBIDDEN",
          message: `Role "${session.role}" is not authorized to access the Academic Knowledge Library.`,
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const queryText = searchParams.get("q") || "";
    const subjectCode = searchParams.get("subjectCode") || undefined;
    const department = searchParams.get("department") || undefined;
    const docId = searchParams.get("docId") || undefined;
    const includeSuperseded = searchParams.get("includeSuperseded") === "true";

    // Direct document chunk inspection
    if (docId) {
      const doc = KnowledgeService.getAllDocuments().find((d) => d.documentId === docId);
      if (doc) {
        return NextResponse.json({
          success: true,
          mode: "DOCUMENT_CHUNKS",
          documentId: doc.documentId,
          documentTitle: doc.documentTitle,
          sourceStatus: doc.sourceStatus,
          department: doc.department,
          effectiveDate: doc.effectiveDate,
          disclaimer: doc.disclaimer,
          chunks: doc.chunks.map((c) => ({
            id: c.chunkId,
            sectionHeading: c.sectionHeading,
            characterCount: c.content.length,
            tokenEstimate: c.tokenCountEstimate,
            disclaimer: c.disclaimer,
            content: c.content,
          })),
        });
      }
    }

    if (queryText.trim().length > 0 || subjectCode) {
      // Execute Lexical Retrieval
      const allowedStatuses = includeSuperseded
        ? (["VERIFIED_OFFICIAL", "SIMULATED_DEMO", "UNVERIFIED_EXTERNAL", "SUPERSEDED"] as any)
        : (["VERIFIED_OFFICIAL", "SIMULATED_DEMO", "UNVERIFIED_EXTERNAL"] as any);

      const retrieval = KnowledgeService.searchKnowledge({
        text: queryText,
        subjectCode,
        department,
        allowedStatuses,
        maxChunks: 6,
      });

      return NextResponse.json({
        success: true,
        mode: "SEARCH_RESULTS",
        query: queryText,
        includeSuperseded,
        retrieval,
      });
    }

    // Return all document catalog summaries
    const docs = KnowledgeService.getAllDocuments().map((d) => ({
      id: d.documentId,
      documentId: d.documentId,
      title: d.documentTitle,
      documentTitle: d.documentTitle,
      sourceType: d.sourceType,
      sourceStatus: d.sourceStatus,
      department: d.department,
      subjectCode: d.subjectCode,
      version: d.version,
      effectiveDate: d.effectiveDate,
      description: d.description,
      contentHash: d.contentHash,
      sha256Hash: d.contentHash,
      characterCount: d.rawContent ? d.rawContent.length : 0,
      isOfficial: d.isOfficial,
      disclaimer: d.disclaimer,
      chunkCount: d.chunks.length,
    }));

    return NextResponse.json({
      success: true,
      mode: "CATALOG_SUMMARY",
      totalDocuments: docs.length,
      documents: docs,
      message: docs.length === 0 ? "No verified academic knowledge sources currently indexed." : undefined,
    });
  } catch (err: any) {
    console.error("Knowledge API error:", err);
    return NextResponse.json(
      {
        success: false,
        error: "SERVER_ERROR",
        message: err.message || "An unexpected error occurred while accessing the knowledge library.",
      },
      { status: 500 }
    );
  }
}

