// src/app/api/assignments/route.ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { SupabaseRepository } from "@/lib/db/supabase-repository";

export const dynamic = "force-dynamic";

const createAssignmentSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters"),
  description: z.string().trim().min(5, "Description must be at least 5 characters"),
  instructions: z.string().trim().optional(),
  department: z.string().trim().optional(),
  departmentCode: z.string().trim().optional(),
  classId: z.string().trim().optional(),
  classCode: z.string().trim().min(1, "Class code is required"),
  courseCode: z.string().trim().min(1, "Course code is required"),
  courseName: z.string().trim().min(1, "Course name is required"),
  maxMarks: z.number().positive().max(100),
  assignmentType: z.enum(["HOMEWORK", "PROJECT", "LAB", "CASE_STUDY", "ESSAY", "QUIZ"]).default("HOMEWORK"),
  dueDate: z.string().min(1, "Due date is required"),
  submissionDeadline: z.string().optional(),
  allowLateSubmissions: z.boolean().default(true),
  latePenaltyPercentage: z.number().min(0).max(100).default(10),
  status: z.enum(["DRAFT", "PUBLISHED", "CLOSED", "ARCHIVED"]).default("PUBLISHED"),
  attachments: z.array(z.any()).optional().default([]),
});

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const classId = searchParams.get("classId") || undefined;
    const courseCode = searchParams.get("courseCode") || undefined;
    const departmentCode = searchParams.get("departmentCode") || undefined;
    const status = searchParams.get("status") || undefined;
    const facultyEmail = searchParams.get("facultyEmail") || undefined;

    const assignments = await SupabaseRepository.listAssignments(
      { classId, courseCode, departmentCode, status, facultyEmail },
      session
    );

    return NextResponse.json({
      success: true,
      count: assignments.length,
      assignments,
    });
  } catch (err: any) {
    console.error("[GET /api/assignments] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to list assignments" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allowedRoles = ["FACULTY_MEMBER", "DEPARTMENT_HEAD", "INSTITUTION_ADMIN", "SUPER_ADMIN"];
  if (!allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { error: "Forbidden: You lack permission to create assignments" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parseResult = createAssignmentSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const assignmentData = parseResult.data;

    // Faculty department scoping check
    if (session.role === "FACULTY_MEMBER" || session.role === "DEPARTMENT_HEAD") {
      if (session.department && session.department !== "Administration") {
        const userDept = session.department.toUpperCase();
        const targetDept = (assignmentData.departmentCode || "").toUpperCase();
        if (targetDept) {
          const isUserBba = userDept.includes("BBA") || userDept.includes("BUSINESS");
          const isTargetBba = targetDept.includes("BBA");
          const isUserIt = userDept.includes("IT") || userDept.includes("INFORMATION");
          const isTargetIt = targetDept.includes("IT");
          const isUserCs = userDept.includes("CS") || userDept.includes("COMPUTER");
          const isTargetCs = targetDept.includes("CS");

          if ((isUserBba && !isTargetBba) || (isUserIt && !isTargetIt) || (isUserCs && !isTargetCs)) {
            return NextResponse.json(
              { error: "Forbidden: You cannot create assignments outside your department." },
              { status: 403 }
            );
          }
        }
      }
    }

    const facultyIdentifier = session.userId || session.id || "MITADT-FAC-GEN";

    const created = await SupabaseRepository.createAssignment(
      {
        ...assignmentData,
        institutionId: session.institutionId,
        createdByFacultyId: facultyIdentifier,
        assignedFacultyId: facultyIdentifier,
        assignedFacultyName: session.name,
        assignedFacultyEmail: session.email,
      },
      session
    );

    return NextResponse.json(
      { success: true, message: "Assignment created successfully", assignment: created },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("[POST /api/assignments] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create assignment" },
      { status: 500 }
    );
  }
}
