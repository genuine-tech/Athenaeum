import { NextResponse } from "next/server";
import {
  coverageTarget,
  subjectBreakdown,
  type AnalyticsOverviewData,
  type CoverageGap,
} from "@/lib/analytics-overview";
import { createServiceClient } from "@/lib/supabase/server";

type SubjectRow = Omit<CoverageGap, "resource_count">;

interface ResourceRow {
  id: string;
  status: string | null;
  subject_id: string | null;
  resource_type: string | null;
  created_at: string | null;
}

const pageSize = 500;
const sevenDays = 7 * 24 * 60 * 60 * 1000;

async function readPages<Row extends { id: string }>(
  readPage: (
    after: string | undefined,
  ) => PromiseLike<{ data: Row[] | null; error: unknown }>,
) {
  const rows: Row[] = [];
  let after: string | undefined;

  while (true) {
    const { data, error } = await readPage(after);
    if (error || !data) throw new Error("Analytics query failed");
    if (data.length === 0) return rows;

    const lastId = data[data.length - 1].id;
    if (after !== undefined && lastId <= after)
      throw new Error("Analytics cursor did not advance");
    rows.push(...data);
    after = lastId;
  }
}

export async function GET(request: Request) {
  try {
    const supabase = createServiceClient();
    const now = Date.now();

    const [resources, subjects] = await Promise.all([
      readPages<ResourceRow>((after) => {
        const query = supabase
          .from("resources")
          .select("id,status,subject_id,resource_type,created_at")
          .order("id")
          .limit(pageSize)
          .abortSignal(request.signal);
        return after ? query.gt("id", after) : query;
      }),
      readPages<SubjectRow>((after) => {
        const query = supabase
          .from("subjects")
          .select("id,name,code,department")
          .order("id")
          .limit(pageSize)
          .abortSignal(request.signal);
        return after ? query.gt("id", after) : query;
      }),
    ]);

    const statusCounts = new Map<string, number>();
    const subjectCounts = new Map<string, number>();
    const typeCounts = new Map<string, number>();
    let recentUploads = 0;

    for (const resource of resources) {
      if (resource.status) {
        statusCounts.set(
          resource.status,
          (statusCounts.get(resource.status) ?? 0) + 1,
        );
      }
      const createdAt =
        resource.created_at === null ? NaN : Date.parse(resource.created_at);
      if (createdAt >= now - sevenDays && createdAt <= now) recentUploads += 1;

      if (resource.status !== "ready") continue;
      if (resource.subject_id) {
        subjectCounts.set(
          resource.subject_id,
          (subjectCounts.get(resource.subject_id) ?? 0) + 1,
        );
      }
      if (resource.resource_type) {
        typeCounts.set(
          resource.resource_type,
          (typeCounts.get(resource.resource_type) ?? 0) + 1,
        );
      }
    }

    const breakdown = subjectBreakdown(subjects, resources);
    const coverageGaps = breakdown
      .map(({ id, name, code, department, resource_count }) => ({
        id, name, code, department, resource_count,
      }))
      .filter((subject) => subject.resource_count < coverageTarget)
      .sort(
        (a, b) =>
          a.resource_count - b.resource_count || a.name.localeCompare(b.name),
      );

    const overview: AnalyticsOverviewData = {
      loadedAt: new Date().toISOString(),
      totalResources: resources.length,
      readyResources: statusCounts.get("ready") ?? 0,
      pendingModeration:
        (statusCounts.get("pending_approval") ?? 0) +
        (statusCounts.get("needs_review") ?? 0),
      recentUploads,
      totalSubjects: subjects.length,
      coverageGaps,
      subjectBreakdown: breakdown,
      typeDistribution: Object.fromEntries(typeCounts),
    };

    const subjectNames = new Map(subjects.map(({ id, name }) => [id, name]));
    return NextResponse.json({
      ...overview,
      statusCounts: Object.fromEntries(statusCounts),
      typeCounts: overview.typeDistribution,
      subjectCounts: Array.from(subjectCounts, ([id, count]) => ({
        name: subjectNames.get(id) ?? "Unknown",
        count,
      })),
    });
  } catch {
    if (!request.signal.aborted)
      console.error("Analytics overview could not be loaded");
    return NextResponse.json(
      { error: "Analytics could not be loaded" },
      { status: 503 },
    );
  }
}
