import { recordDate } from "@/lib/academic-records";
import { NextResponse } from "next/server";
import { hasStaffAccess } from "@/lib/campus-access";
import { createServiceClient, requestUser } from "@/lib/supabase/server";
import { isKind, recordInput } from "@/lib/record-editor";
import { uploadSubjectId } from "@/lib/upload-subject";
import { inCohort } from "@/lib/attendance-register";

const reply = (data: unknown, status = 200) => NextResponse.json(data, {
  status, headers: { "Cache-Control": "private, no-store" },
});

async function staff(request: Request) {
  const db = createServiceClient();
  const user = await requestUser(request, db);
  if (!user) return reply({ error: "Sign in again to open records." }, 401);
  if (!hasStaffAccess(user)) return reply({ error: "Faculty access required." }, 403);
  return { db, user };
}

export async function GET(request: Request) {
  try {
    const access = await staff(request);
    if (access instanceof Response) return access;
    const { db } = access;
    const params = new URL(request.url).searchParams;
    const kind = params.get("kind");
    if (!isKind(kind)) return reply({ error: "Choose a record type." }, 400);
    const subject = uploadSubjectId(params.get("subject"));
    const date = params.get("date");
    if (kind === "attendance" && subject && !recordDate(date)) return reply({ error: "Choose a class date." }, 400);
    const options = { count: "exact" } as const;
    const catalog = kind === "notices" ? null : await db.from("subjects")
      .select("id,code,name,department,semester", options).order("name");
    if (catalog && (catalog.error || catalog.data.length !== catalog.count)) throw Error();
    const courses = catalog?.data ?? [];
    const course = courses.find(row => row.id === subject);
    const scoped = kind === "grades" || kind === "attendance";
    if (scoped && !subject) return reply({ courses, students: [], rows: [] });
    if (scoped && !course) return reply({ error: "Course unavailable." }, 404);

    const [records, roster] = await Promise.all([
      kind === "grades" ? db.from("student_grades")
        .select("id,revision,student_id,subject_id,semester,internal_marks,end_term_marks,credits,grade", options)
        .eq("subject_id", subject).eq("semester", course?.semester).order("created_at", { ascending: false })
      : kind === "attendance" ? db.from("attendance_records")
        .select("id,revision,student_id,subject_id,lecture_date,slot_time,status", options)
        .eq("subject_id", subject).eq("lecture_date", date).order("slot_time")
      : kind === "notices" ? db.from("college_notices")
        .select("id,revision,title,content,urgent,category,published_at", options).order("published_at", { ascending: false })
      : db.from("timetable_slots")
        .select("id,revision,subject_id,day_of_week,start_time,end_time,faculty_name,room", options).order("start_time"),
      scoped ? db.from("profiles").select("id,full_name,department,semester", options)
        .eq("role", "student").order("full_name") : null,
    ]);
    if (records.error || roster?.error || (roster && roster.data.length !== roster.count)) throw Error();
    if (records.data.length !== records.count) return reply({ error: "Too many records to display safely." }, 422);
    const students = (roster?.data ?? []).filter(student => course && inCohort(student, course));
    return reply({ courses, students, rows: records.data });
  } catch {
    return reply({ error: "Records could not be loaded. Try again." }, 503);
  }
}

export async function POST(request: Request) {
  try {
    const access = await staff(request);
    if (access instanceof Response) return access;
    const input = recordInput(await request.json().catch(() => null));
    if (!input) return reply({ error: "Check the required fields, marks and time range." }, 400);
    const { data, error } = await access.db.rpc("save_academic_record", {
      actor: access.user.id, kind: input.kind, target: input.id,
      expected: input.revision, fields: input.fields,
    });
    if (error?.code === "42501") return reply({ error: "Faculty access required." }, 403);
    if (error?.code === "23P01") return reply({ error: "That class overlaps another booking for the room, instructor or cohort." }, 409);
    if (error?.code === "22023") return reply({ error: "The course or roster changed. Reload the register." }, 422);
    if (error?.code === "23505" || (!error && !data)) {
      return reply({ error: "This record changed or already exists. Reload before editing." }, 409);
    }
    if (error) throw error;
    return reply({ id: data, revision: input.revision + 1 }, input.revision ? 200 : 201);
  } catch {
    return reply({ error: "Save could not be confirmed. Reload to check the record." }, 503);
  }
}
