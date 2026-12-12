import { NextResponse } from "next/server";
import { campusRole, hasStaffAccess } from "@/lib/campus-access";
import { parseLibraryAction } from "@/lib/library";
import { createServiceClient, requestUser } from "@/lib/supabase/server";

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

const unavailable = () => reply({ error: "Library service unavailable. Refresh to check your shelf." }, 503);
const unauthorized = () => reply({ error: "Sign in again to open the library." }, 401);
const forbidden = () => reply({ error: "A different staff member must process this transaction." }, 403);

export async function GET(request: Request) {
  try {
    const db = createServiceClient();
    const user = await requestUser(request, db);
    if (!user) return unauthorized();
    const { data, error } = await db.rpc("library_snapshot", { p_reader: user.id });
    if (error || !Array.isArray(data?.catalog) || !Array.isArray(data.items) || !data.today)
      return unavailable();
    return reply({
      catalog: data.catalog, items: data.items, today: data.today,
      staff: hasStaffAccess(user), canImport: campusRole(user) === "admin",
    });
  } catch {
    return unavailable();
  }
}

const conflicts = new Map([
  ["stale", "This record has changed or expired. Check the reference and copy number."],
  ["overdue", "Overdue books must be returned at the library desk."],
  ["borrowed", "You already have this book on loan."],
  ["limit", "All six places on your shelf are in use. Cancel a hold or return a book first."],
  ["unavailable", "No copy is available to hold right now."],
]);

export async function POST(request: Request) {
  try {
    const db = createServiceClient();
    const user = await requestUser(request, db);
    if (!user) return unauthorized();
    const input = parseLibraryAction(await request.json().catch(() => null));
    if (!input) return reply({ error: "Check the action, reference and copy number." }, 400);
    if ("accession" in input && !hasStaffAccess(user)) return forbidden();

    const { data, error } = await db.rpc("library_action", {
      p_reader: user.id, p_action: input.action, p_target: input.target,
      p_accession: "accession" in input ? input.accession : null,
    });
    if (error) return unavailable();
    if (data === "forbidden") return forbidden();
    const conflict = conflicts.get(data);
    if (conflict) return reply({ error: conflict }, 409);
    if (!["held", "cancelled", "renewed", "issued", "returned"].includes(data)) return unavailable();
    return reply({ result: data });
  } catch {
    return unavailable();
  }
}
