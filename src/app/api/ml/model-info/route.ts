import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getActiveMLModel } from "@/lib/ml-engine/model-registry";

/**
 * GET /api/ml/model-info
 * Returns metadata, feature weights, confusion matrix, and validation metrics for the active ML model.
 * Strictly enforces authentication and declares non-operational status.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(req);
    if (!session) {
      return NextResponse.json(
        { message: "Authentication required to view ML model diagnostics." },
        { status: 401 }
      );
    }

    const model = getActiveMLModel();

    return NextResponse.json({
      model,
      isOperational: false,
      datasetProvenance: "SYNTHETIC_ONLY_UNVERIFIED",
      realWorldValidationStatus: "NOT_VERIFIED",
      notice:
        "Phase 6 / Phase 7 scikit-learn Evaluation: Calibrated L2-regularized logistic regression prototype trained on synthetic longitudinal cohorts. NOT VALIDATED for live academic decisions. The deterministic rule-v2.0 engine remains the sole authoritative source of official university risk scores.",
      timestamp: new Date().toISOString(),
      requestedBy: session.email,
    });
  } catch (err: any) {
    return NextResponse.json(
      { message: "Failed to retrieve ML model metadata.", error: err?.message },
      { status: 500 }
    );
  }
}
