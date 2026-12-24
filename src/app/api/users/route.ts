import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { recordAuditLog } from "@/lib/auth/audit";
import { SupabaseRepository } from "@/lib/db/supabase-repository";
import {
  isCanonicalDepartmentMatch,
  resolveCanonicalDepartmentName,
  scoreStaffSearchMatch,
} from "@/lib/search/search-normalizer";

export const dynamic = "force-dynamic";

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Invalid email format").toLowerCase(),
  role: z.enum(["SUPER_ADMIN", "INSTITUTION_ADMIN", "DEPARTMENT_HEAD", "FACULTY_MEMBER", "FACULTY_MENTOR", "MENTOR"]),
  department: z.string().trim().optional(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const patchItemSchema = z
  .object({
    userId: z.string().trim().min(1, "User ID is required"),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    password: z.string().min(8, "Password must be at least 8 characters").optional(),
  })
  .refine((data) => data.status !== undefined || data.password !== undefined, {
    message: "Either status or password must be provided.",
  });

const patchUserSchema = z.union([
  patchItemSchema,
  z.object({
    batch: z.array(patchItemSchema).min(1).max(100),
  }),
]);

// GET /api/users - List users for current institution (Admin full list, or RBAC-scoped autocomplete)
export async function GET(req: NextRequest) {
  const session = await getServerSession(req);

  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const isAutocomplete = searchParams.get("mode") === "autocomplete";
  const searchQuery = (searchParams.get("search") || searchParams.get("q") || "").trim();
  const requestedDept = (searchParams.get("department") || "").trim();
  const requestedRole = (searchParams.get("role") || "").trim();
  const includeInactive = isAutocomplete ? false : searchParams.get("includeInactive") === "true";

  const isAdmin = session.role === "SUPER_ADMIN" || session.role === "INSTITUTION_ADMIN";

  if (!isAdmin && !isAutocomplete) {
    return NextResponse.json(
      { error: "Forbidden", message: "Only institution administrators can view full user management rosters." },
      { status: 403 }
    );
  }

  const filterAndRankUsers = (rawUsers: any[]) => {
    let scoped = rawUsers.map((u) => ({
      id: u.id,
      name: u.name ? String(u.name).replace(/\s+/g, " ").trim() : u.name,
      email: u.email ? String(u.email).toLowerCase().trim() : u.email,
      role: u.role,
      department: u.department ? resolveCanonicalDepartmentName(u.department) : u.department,
      status: u.status || "ACTIVE",
      assignedClassId: u.assignedClassId,
      assignedDivision: u.assignedDivision,
      assignedAcademicYear: u.assignedAcademicYear,
      assignedProgram: u.assignedProgram,
      institutionId: u.institutionId,
      createdAt: u.createdAt,
    }));

    // Strict RBAC department boundary for non-admin callers
    if (!isAdmin) {
      if (!session.department) {
        return [];
      }
      scoped = scoped.filter((u) => isCanonicalDepartmentMatch(u.department, session.department));
    } else if (
      requestedDept &&
      requestedDept !== "ALL" &&
      requestedDept !== "All Departments"
    ) {
      scoped = scoped.filter(
        (u) =>
          isCanonicalDepartmentMatch(u.department, requestedDept) ||
          (u.role === "INSTITUTION_ADMIN" && !isAutocomplete)
      );
    }

    if (!includeInactive) {
      scoped = scoped.filter((u) => u.status === "ACTIVE");
    }

    if (requestedRole) {
      scoped = scoped.filter((u) => u.role === requestedRole);
    }

    if (!searchQuery) {
      return scoped;
    }

    // Rank matching candidates by lexical relevance
    const scored = scoped
      .map((user) => ({
        user,
        score: scoreStaffSearchMatch(user, searchQuery),
      }))
      .filter((item) => item.score > 0);

    scored.sort((a, b) => b.score - a.score);
    return scored.map((item) => item.user);
  };

  try {
    const rawUsers = await SupabaseRepository.listUsers(session.institutionId);
    const users = filterAndRankUsers(rawUsers);

    return NextResponse.json({
      isDemoData: false,
      users,
      total: users.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to list users." },
      { status: 500 }
    );
  }
}

// POST /api/users - Create new staff user account
export async function POST(req: NextRequest) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== "SUPER_ADMIN" && session.role !== "INSTITUTION_ADMIN") {
    return NextResponse.json(
      { error: "Forbidden", message: "Only institution administrators can create user accounts." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = createUserSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { name, email, role, department, password } = parseResult.data;

  if (role !== "SUPER_ADMIN" && role !== "INSTITUTION_ADMIN" && !department) {
    return NextResponse.json(
      { error: "Validation error", details: { department: ["Department is required for this role"] } },
      { status: 400 }
    );
  }

  try {
    const existing = await SupabaseRepository.findUserByEmail(email, session.institutionId);
    if (existing) {
      return NextResponse.json(
        { error: "Conflict", message: "A user with this email already exists in this institution." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const newUser = await SupabaseRepository.createUser({
      institutionId: session.institutionId,
      name,
      email,
      role,
      department: (role === "SUPER_ADMIN" || role === "INSTITUTION_ADMIN") ? undefined : department,
      passwordHash,
      status: "ACTIVE",
    });

    await recordAuditLog({
      institutionId: session.institutionId,
      actorId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: "USER_CREATED",
      resourceType: "USER",
      resourceId: newUser.id,
      details: { createdUserEmail: email, createdRole: role, department },
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json(
      {
        success: true,
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          department: newUser.department,
          status: newUser.status,
          createdAt: newUser.createdAt,
        },
        message: "User account provisioned successfully.",
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: "Database error", message: err?.message || "Failed to create user." },
      { status: 500 }
    );
  }
}

// PATCH /api/users - Batch or single user update (status/password)
export async function PATCH(req: NextRequest) {
  const session = await getServerSession(req);
  const ip = req.headers.get("x-forwarded-for") || "127.0.0.1";
  const userAgent = req.headers.get("user-agent") || undefined;

  if (!session || !session.institutionId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== "SUPER_ADMIN" && session.role !== "INSTITUTION_ADMIN") {
    return NextResponse.json(
      { error: "Forbidden", message: "Only institution administrators can modify user status or deactivate staff." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parseResult = patchUserSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: "Validation error", details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const items: Array<{ userId: string; status?: "ACTIVE" | "INACTIVE"; password?: string }> =
    "batch" in parseResult.data ? parseResult.data.batch : [parseResult.data];

  const results: any[] = [];

  for (const item of items) {
    const { userId, status, password } = item;

    // Self-deactivation protection
    if ((userId === session.userId || userId === (session as any).id) && status === "INACTIVE") {
      if (items.length === 1) {
        return NextResponse.json(
          { error: "Forbidden", message: "Cannot deactivate your own active administrator account." },
          { status: 403 }
        );
      }
      continue;
    }

    try {
      let targetUser = await SupabaseRepository.findUserById(userId, session.institutionId);
      if (!targetUser) {
        targetUser = await SupabaseRepository.findUserByEmail(userId, session.institutionId);
      }

      if (!targetUser) {
        if (items.length === 1) {
          return NextResponse.json({ error: "Not Found", message: "User account not found." }, { status: 404 });
        }
        continue;
      }

      if (targetUser.email.toLowerCase() === session.email.toLowerCase() && status === "INACTIVE") {
        if (items.length === 1) {
          return NextResponse.json(
            { error: "Forbidden", message: "Cannot deactivate your own active administrator account." },
            { status: 403 }
          );
        }
        continue;
      }

      const updates: any = {};
      if (status !== undefined) updates.status = status;
      if (password !== undefined) updates.passwordHash = await hashPassword(password);

      const updatedUser = await SupabaseRepository.updateUser(targetUser.id, updates, session.institutionId);
      const action = status === "INACTIVE" ? "USER_DEACTIVATED" : password ? "USER_PASSWORD_RESET" : "USER_STATUS_CHANGED";

      await recordAuditLog({
        institutionId: session.institutionId,
        actorId: session.userId,
        actorEmail: session.email,
        actorRole: session.role,
        action: action as any,
        resourceType: "USER",
        resourceId: targetUser.id,
        details: {
          targetEmail: targetUser.email,
          targetRole: targetUser.role,
          targetDepartment: targetUser.department,
          previousStatus: targetUser.status,
          newStatus: status || targetUser.status,
          passwordUpdated: Boolean(password),
        },
        ipAddress: ip,
        userAgent,
      });

      results.push(updatedUser);
    } catch (err: any) {
      if (items.length === 1) {
        return NextResponse.json(
          { error: "Database error", message: err?.message || "Failed to update user." },
          { status: 500 }
        );
      }
    }
  }

  return NextResponse.json({
    success: true,
    message: `Updated ${results.length} user account(s).`,
    users: results.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      department: u.department,
      status: u.status,
    })),
  });
}
