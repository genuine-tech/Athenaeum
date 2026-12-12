import { NextResponse } from "next/server";
import { createServiceClient, requestUser } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const db = createServiceClient();
    const user = await requestUser(request, db);
    if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

    const fields = { count: "exact", head: true } as const;
    const counts = await Promise.all([
      db.from("resources").select("id", fields).eq("uploader_id", user.id),
      db.from("attendance_records").select("id", fields).eq("student_id", user.id).in("status", ["present", "late"]),
      db.from("attendance_records").select("id", fields).eq("student_id", user.id).eq("status", "absent"),
      db.from("student_grades").select("id", fields).eq("student_id", user.id),
      db.from("placement_applications").select("id", fields).eq("student_id", user.id),
    ]);
    const [uploads, attended, missed, results, applications] = counts.map(result => {
      if (result.error || result.count === null) throw Error("Incomplete activity");
      return result.count;
    });
    return NextResponse.json({ uploads, attended, total: attended + missed, results, applications },
      { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to load account activity." }, { status: 503 });
  }
}
