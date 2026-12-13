import { compareEditions } from "@/lib/catalogue-comparison.mjs";
import manifest from "@/supabase/library/open-books.json";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { inventoryFreshness } from "@/lib/inventory-freshness";
import { inventoryStatus } from "@/lib/inventory-status";
import { campusRole } from "@/lib/campus-access";
import { readInventoryBody, validateInventoryCsv } from "@/lib/inventory-csv";
import { createServiceClient, requestUser } from "@/lib/supabase/server";

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

const denied = () => reply({ error: "Only campus administrators can register stock." }, 403);

async function inventory(request: Request, save: boolean) {
  try {
    const db = createServiceClient();
    const user = await requestUser(request, db);
    if (!user) return reply({ error: "Sign in again to manage inventory." }, 401);
    if (campusRole(user) !== "admin") return denied();

    // Never accept a client-provided plan or administrator ID. Validate the
    // original bytes on both requests and let PostgreSQL compare the plans.
    const revision = request.headers.get("if-match")?.match(/^"([a-f0-9]{64})"$/)?.[1];
    if (save && !revision) return reply({ error: "Preview the inventory before saving." }, 428);
    const body = await readInventoryBody(request);
    if ("error" in body) return reply({ error: body.error }, body.status);
    const { inputs, issues } = validateInventoryCsv(body.text);
    if (issues.length) return reply({ issues }, 422);

    const { data, error } = await db.rpc("library_inventory", {
      p_actor: user.id, p_rows: inputs, p_expected: save ? revision : null,
    }).abortSignal(AbortSignal.timeout(15000));
    if (error || !data) throw new Error("Inventory unavailable");
    if (data.state === "forbidden") return denied();
    if (data.state === "issues") return reply({ issues: data.issues }, 422);
    if (data.state === "changed")
      return reply({ error: "The catalogue or file changed. Preview it again to check the latest stock." }, 412);
    if (data.state === "invalid") return reply({ error: "Check the file and copy numbers." }, 400);
    if (!save && data.state === "review" && data.entries?.length === inputs.length && data.revision)
      return reply({ entries: data.entries, revision: data.revision });
    if (save && data.state === "applied" && Number.isInteger(data.added))
      return reply({ added: data.added });
    throw new Error("Incomplete inventory response");
  } catch {
    return reply({ error: save
      ? "Couldn’t confirm the import. Preview the same batch again to check what was registered."
      : "Couldn’t check inventory. Try the preview again." }, 503);
  }
}

export function POST(request: Request) {
  return inventory(request, false);
}

export function PUT(request: Request) {
  return inventory(request, true);
}

export async function GET(request: Request) {
  try {
    const db = createServiceClient();
    const user = await requestUser(request, db);
    if (!user) return reply({ error: "Sign in again to view inventory." }, 401);
    if (campusRole(user) !== "admin") return denied();

    if (new URL(request.url).searchParams.get("view") === "editions") {
      const { data, error } = await db.from("library_books")
        .select("read_url,title,authors,category,course_code")
        .in("read_url", manifest.map(book => book.read_url))
        .abortSignal(AbortSignal.timeout(10000));
      if (error || !data) return reply({ error: "Couldn’t compare digital titles." }, 503);
      const editions = compareEditions(data, manifest);
      return reply({ editions, checkedAt: new Date().toISOString() });
    }

    // A deployment without a local worker has no result to display.
    const file = await readFile(".inventory-schedule/latest.json", "utf8").catch(error => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (file === null) return reply({ latest: null });
    const source = JSON.parse(file);
    const project = createHash("sha256").update(process.env.NEXT_PUBLIC_SUPABASE_URL!).digest("hex");
    if (source.project !== project) return reply({ latest: null });
    const now = Date.now();
    const latest = inventoryStatus(source, now);
    if (!latest) throw new Error("Invalid receipt");
    return reply({ latest, freshness: inventoryFreshness(latest.finished, source.intervalMinutes, now) });
  } catch {
    return reply({ error: "Couldn’t read the last inventory check." }, 503);
  }
}
