// src/app/api/assignments/storage/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getSupabaseClient } from "@/lib/db/supabase";
import crypto from "crypto";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/zip",
  "application/x-zip-compressed",
  "text/plain",
  "image/jpeg",
  "image/png",
]);

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

/**
 * Checks if a string contains path traversal or null byte injection.
 */
function isPathManipulation(str: string): boolean {
  if (!str) return false;
  if (str.includes("\0")) return true;
  if (str.includes("..") || str.includes("\\")) return true;
  if (/%2e/i.test(str) || /%2f/i.test(str) || /%5c/i.test(str)) return true;
  return false;
}

/**
 * GET /api/assignments/storage?path=<storagePath>
 * Generates an authenticated signed download URL (valid 1 hour) for private storage objects.
 * Strictly verifies role-based and ownership-based permissions before signing.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const rawStoragePath = searchParams.get("path");

    if (!rawStoragePath) {
      return NextResponse.json({ error: "Storage path parameter 'path' is required" }, { status: 400 });
    }

    // Security Check: Path manipulation / traversal
    if (isPathManipulation(rawStoragePath)) {
      return NextResponse.json(
        { error: "Access denied: Path manipulation attempt detected." },
        { status: 403 }
      );
    }

    let decodedPath = rawStoragePath;
    try {
      decodedPath = decodeURIComponent(rawStoragePath);
    } catch {
      return NextResponse.json({ error: "Invalid path encoding" }, { status: 400 });
    }

    if (isPathManipulation(decodedPath)) {
      return NextResponse.json(
        { error: "Access denied: Path manipulation attempt detected." },
        { status: 403 }
      );
    }

    // Clean leading slash or bucket name if present
    const cleanPath = decodedPath.replace(/^assignments\//, "").replace(/^\//, "");
    const pathParts = cleanPath.split("/").filter(Boolean);

    if (pathParts.length < 2) {
      return NextResponse.json({ error: "Invalid storage path structure." }, { status: 400 });
    }

    const assignmentId = pathParts[0];
    const fileName = pathParts.slice(1).join("/");

    const supabase = getSupabaseClient();

    // 1. Verify Assignment exists
    const { data: assignment, error: aErr } = await supabase
      .from("assignments")
      .select("id, class_id, department_code, assigned_faculty_id, attachments")
      .eq("id", assignmentId)
      .maybeSingle();

    if (aErr || !assignment) {
      return NextResponse.json({ error: "Assignment not found." }, { status: 404 });
    }

    // 2. Identify if target resource is an Assignment Brief or a Student Submission Attachment
    const isBrief =
      (Array.isArray(assignment.attachments) &&
        assignment.attachments.some(
          (att: any) =>
            att.storagePath === "assignments/" + cleanPath ||
            att.storagePath === cleanPath ||
            att.name === fileName ||
            cleanPath.endsWith(att.name)
        )) ||
      fileName.toLowerCase().includes("brief") ||
      fileName.startsWith("briefs/");

    if (isBrief) {
      // Access Control for Briefs
      if (session.role === "SUPER_ADMIN" || session.role === "INSTITUTION_ADMIN") {
        // Allowed: Campus-wide administration
      } else if (session.role === "DEPARTMENT_HEAD") {
        if (session.department && session.department !== assignment.department_code) {
          return NextResponse.json(
            { error: "Access denied: Department heads may only access briefs within their department." },
            { status: 403 }
          );
        }
      } else if (session.role === "FACULTY_MEMBER") {
        const { data: facultyProf } = await supabase
          .from("faculty_profiles")
          .select("assigned_class_id, assigned_class_ref, department_code")
          .or(`user_id.eq.${session.userId},email.eq.${session.email}`)
          .maybeSingle();

        const isAssigned =
          assignment.assigned_faculty_id === session.userId ||
          (facultyProf &&
            (facultyProf.assigned_class_id === assignment.class_id ||
              facultyProf.assigned_class_ref === assignment.class_id ||
              facultyProf.department_code === assignment.department_code)) ||
          session.department === assignment.department_code;

        if (!isAssigned) {
          return NextResponse.json(
            { error: "Access denied: Faculty may only access briefs for their department or assigned classes." },
            { status: 403 }
          );
        }
      } else if (session.role === "STUDENT") {
        // Verify student enrollment in the assignment's class
        const { data: student } = await supabase
          .from("students")
          .select("id, class_id, class_ref, student_id")
          .or(`id.eq.${session.userId},student_id.eq.${session.studentId || session.userId}`)
          .maybeSingle();

        const isEnrolled =
          student &&
          (student.class_id === assignment.class_id ||
            student.class_ref === assignment.class_id ||
            student.class_id === assignment.class_id);

        if (!isEnrolled) {
          return NextResponse.json(
            { error: "Access denied: Students may only access assignment briefs for their enrolled class." },
            { status: 403 }
          );
        }
      } else {
        return NextResponse.json({ error: "Access denied: Unauthorized role." }, { status: 403 });
      }
    } else {
      // Access Control for Student Submissions
      const { data: submissions } = await supabase
        .from("assignment_submissions")
        .select("id, student_id, student_prn, student_email, attachments")
        .eq("assignment_id", assignmentId);

      let targetSubmission = (submissions || []).find((s: any) => {
        const attMatch =
          Array.isArray(s.attachments) &&
          s.attachments.some(
            (att: any) =>
              att.storagePath === "assignments/" + cleanPath ||
              att.storagePath === cleanPath ||
              att.name === fileName ||
              fileName.includes(att.id)
          );
        const prnMatch = s.student_prn && fileName.startsWith(`${s.student_prn}_`);
        const idMatch = s.student_id && fileName.includes(s.student_id);
        return attMatch || prnMatch || idMatch;
      });

      if (!targetSubmission && submissions && submissions.length > 0) {
        const subIds = submissions.map((s: any) => s.id);
        const { data: versions } = await supabase
          .from("submission_versions")
          .select("id, submission_id, attachments")
          .filter("submission_id", "in", `(${subIds.join(",")})`);

        const matchedVersion = (versions || []).find((v: any) =>
          Array.isArray(v.attachments) &&
          v.attachments.some(
            (att: any) =>
              att.storagePath === "assignments/" + cleanPath ||
              att.storagePath === cleanPath ||
              att.name === fileName
          )
        );
        if (matchedVersion) {
          targetSubmission = submissions.find((s: any) => s.id === matchedVersion.submission_id);
        }
      }

      if (session.role === "SUPER_ADMIN" || session.role === "INSTITUTION_ADMIN") {
        // Allowed: Campus-wide administration
      } else if (session.role === "STUDENT") {
        // Student MUST own this submission
        const isOwner =
          targetSubmission &&
          (targetSubmission.student_id === session.userId ||
            targetSubmission.student_prn === (session.studentId || session.userId) ||
            targetSubmission.student_email === session.email);

        if (!isOwner) {
          return NextResponse.json(
            { error: "Access denied: Students may only access their own submissions." },
            { status: 403 }
          );
        }
      } else if (session.role === "FACULTY_MEMBER") {
        // Faculty must teach this class
        const { data: facultyProf } = await supabase
          .from("faculty_profiles")
          .select("staff_id, assigned_class_id, assigned_class_ref, department_code")
          .or(`user_id.eq.${session.userId},email.eq.${session.email}`)
          .maybeSingle();

        const isAssigned =
          assignment.assigned_faculty_id === session.userId ||
          (facultyProf &&
            (facultyProf.staff_id === assignment.assigned_faculty_id ||
              facultyProf.assigned_class_id === assignment.class_id ||
              facultyProf.assigned_class_ref === assignment.class_id)) ||
          session.assignedClassId === assignment.class_id;

        if (!isAssigned) {
          return NextResponse.json(
            { error: "Access denied: Faculty may only access submissions for classes they teach." },
            { status: 403 }
          );
        }
      } else if (session.role === "DEPARTMENT_HEAD") {
        if (session.department && session.department !== assignment.department_code) {
          return NextResponse.json(
            { error: "Access denied: Department heads may only access submissions within their department." },
            { status: 403 }
          );
        }
      } else {
        return NextResponse.json({ error: "Access denied: Unauthorized role." }, { status: 403 });
      }
    }

    // 3. Generate signed URL with strict 3600-second TTL
    const { data: signedData, error: signError } = await supabase.storage
      .from("assignments")
      .createSignedUrl(cleanPath, 3600);

    if (signError) {
      console.error("[Storage signedUrl error]:", signError);
      return NextResponse.json(
        { error: `Failed to create signed URL: ${signError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      storagePath: cleanPath,
      signedUrl: signedData.signedUrl,
      expiresIn: 3600,
    });
  } catch (err: any) {
    console.error("[GET /api/assignments/storage] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to generate signed download URL" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/assignments/storage
 * Multipart file upload to private bucket 'assignments'.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const assignmentId = formData.get("assignmentId") as string | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!assignmentId) {
      return NextResponse.json({ error: "Assignment ID is required" }, { status: 400 });
    }

    // File size check: Maximum 25 MB
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          error: `File size exceeds the 25MB limit. Current size: ${(file.size / (1024 * 1024)).toFixed(2)}MB`,
        },
        { status: 400 }
      );
    }

    // MIME type check
    const mimeType = file.type || "application/octet-stream";
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          error: `File type '${mimeType}' is not permitted. Allowed: PDF, Word (DOC/DOCX), ZIP, TXT, JPEG, PNG.`,
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseClient();

    // Verify assignment exists
    const { data: assignment, error: aErr } = await supabase
      .from("assignments")
      .select("id, class_id, department_code, status, assigned_faculty_id")
      .eq("id", assignmentId)
      .maybeSingle();

    if (aErr || !assignment) {
      return NextResponse.json({ error: "Assignment not found." }, { status: 404 });
    }

    // Check authorization to upload to this assignment
    if (session.role === "STUDENT") {
      const { data: student } = await supabase
        .from("students")
        .select("id, class_id, class_ref, student_id")
        .or(`id.eq.${session.userId},student_id.eq.${session.studentId || session.userId}`)
        .maybeSingle();

      const isEnrolled =
        student &&
        (student.class_id === assignment.class_id || student.class_ref === assignment.class_id);

      if (!isEnrolled) {
        return NextResponse.json(
          { error: "Access denied: Student is not enrolled in the class for this assignment." },
          { status: 403 }
        );
      }
    } else if (session.role === "FACULTY_MEMBER") {
      if (
        session.department &&
        session.department !== assignment.department_code &&
        assignment.assigned_faculty_id !== session.userId
      ) {
        return NextResponse.json(
          { error: "Access denied: Faculty may not upload files for unassigned departments." },
          { status: 403 }
        );
      }
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const fileId = crypto.randomUUID();
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uploaderTag = session.role === "STUDENT" ? (session.studentId || session.userId) : (session.userId || "staff");
    const storagePath = `${assignmentId}/${uploaderTag}_${fileId.slice(0, 8)}_${sanitizedName}`;

    const { error: uploadError } = await supabase.storage
      .from("assignments")
      .upload(storagePath, fileBuffer, {
        contentType: mimeType,
        upsert: true,
      });

    if (uploadError) {
      console.error("[Storage upload error]:", uploadError);
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    // Generate signed download URL for immediate preview (3600s TTL)
    const { data: signedData } = await supabase.storage
      .from("assignments")
      .createSignedUrl(storagePath, 3600);

    const attachment = {
      id: fileId,
      name: file.name,
      size: file.size,
      type: mimeType,
      storagePath: `assignments/${storagePath}`,
      url: signedData?.signedUrl || undefined,
    };

    return NextResponse.json(
      {
        success: true,
        message: "File uploaded successfully to secure storage",
        attachment,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("[POST /api/assignments/storage] Error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to upload file" },
      { status: 500 }
    );
  }
}
