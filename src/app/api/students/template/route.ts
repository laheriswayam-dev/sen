import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = [
    "studentId",
    "firstName",
    "lastName",
    "email",
    "department",
    "academicYear",
    "program",
    "specialization",
    "cohort",
    "semester",
    "status",
    "currentCgpa",
    "currentSgpa",
    "attendanceRate",
    "assignmentSubmissionRate",
    "lmsActivityHoursPerWeek",
    "assignedMentorName",
    "assignedMentorEmail",
  ];

  const sampleRows = [
    [
      "ADT24SOCB1080",
      "Aarav",
      "Sharma",
      "aarav.sharma@mitadt.edu.in",
      "CSE",
      "FY",
      "B.Tech Computer Science and Engineering",
      "Common Engineering Foundation",
      "2024-2028",
      "1",
      "ENROLLED",
      "8.63",
      "8.50",
      "88.5",
      "92.0",
      "8.5",
      "Prof. Rahul Sharma",
      "mentor.sharma@mitadt.edu.in",
    ],
    [
      "ADT23SOCB2080",
      "Rohan",
      "Deshmukh",
      "rohan.deshmukh@mitadt.edu.in",
      "AI & Data Science",
      "SY",
      "B.Tech Computer Science and Engineering",
      "Common Engineering Foundation",
      "2023-2027",
      "3",
      "ENROLLED",
      "7.13",
      "7.20",
      "76.0",
      "80.0",
      "6.0",
      "Prof. Swati Kale",
      "mentor.kale@mitadt.edu.in",
    ],
    [
      "ADT22SOCB3075",
      "Pooja",
      "Patil",
      "pooja.patil@mitadt.edu.in",
      "IT",
      "TY",
      "B.Tech Computer Science and Engineering",
      "Artificial Intelligence and Analytics (AIA)",
      "2022-2026",
      "5",
      "ENROLLED",
      "9.50",
      "9.60",
      "94.0",
      "96.5",
      "12.0",
      "Prof. Meera Joshi",
      "mentor.joshi@mitadt.edu.in",
    ],
    [
      "ADT21SOCB4050",
      "Vikram",
      "Kulkarni",
      "vikram.kulkarni@mitadt.edu.in",
      "ENTC",
      "Final Year",
      "B.Tech Computer Science and Engineering",
      "Computer Science and Engineering — Core",
      "2021-2025",
      "7",
      "ENROLLED",
      "8.95",
      "9.10",
      "91.0",
      "94.0",
      "14.0",
      "Prof. Aniket Joshi",
      "mentor.joshi@mitadt.edu.in",
    ],
  ];

  const csvContent =
    headers.join(",") +
    "\n" +
    sampleRows.map((row) => row.map((val) => `"${val.replace(/"/g, '""')}"`).join(",")).join("\n");

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="mitadt_students_template.csv"',
    },
  });
}
