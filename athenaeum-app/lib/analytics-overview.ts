export const coverageTarget = 3;

export interface CoverageGap {
  id: string;
  name: string;
  code: string | null;
  department: string | null;
  resource_count: number;
}

export interface SubjectBreakdown extends CoverageGap {
  formats: Record<string, number>;
}

export function subjectBreakdown(
  subjects: Omit<CoverageGap, "resource_count">[],
  resources: { status: string | null; subject_id: string | null; resource_type: string | null }[],
): SubjectBreakdown[] {
  const counts = new Map(subjects.map(subject => [subject.id, new Map<string, number>()]));
  for (const resource of resources) {
    if (resource.status !== "ready" || !resource.subject_id) continue;
    const formats = counts.get(resource.subject_id);
    if (!formats) continue;
    const key = resource.resource_type?.trim() ? resource.resource_type : "";
    formats.set(key, (formats.get(key) ?? 0) + 1);
  }
  return subjects.map(subject => {
    const formats = counts.get(subject.id)!;
    return {
      ...subject,
      resource_count: [...formats.values()].reduce((sum, count) => sum + count, 0),
      formats: Object.fromEntries(formats),
    };
  });
}

export interface AnalyticsOverviewData {
  loadedAt: string;
  totalResources: number;
  readyResources: number;
  pendingModeration: number;
  recentUploads: number;
  totalSubjects: number;
  coverageGaps: CoverageGap[];
  subjectBreakdown?: SubjectBreakdown[];
  typeDistribution: Record<string, number>;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCoverageGap(value: unknown): value is CoverageGap {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.code === null || typeof value.code === "string") &&
    (value.department === null || typeof value.department === "string") &&
    isCount(value.resource_count)
  );
}

function isSubjectBreakdown(row: unknown): row is SubjectBreakdown {
  if (!isRecord(row) || !isRecord(row.formats) || !isCoverageGap(row)) return false;
  const counts = Object.values(row.formats);
  return counts.every(isCount) &&
    counts.reduce((sum, count) => sum + count, 0) === row.resource_count;
}

export function isAnalyticsOverview(
  value: unknown,
): value is AnalyticsOverviewData {
  return (
    isRecord(value) &&
    typeof value.loadedAt === "string" &&
    Number.isFinite(Date.parse(value.loadedAt)) &&
    isCount(value.totalResources) &&
    isCount(value.readyResources) &&
    isCount(value.pendingModeration) &&
    isCount(value.recentUploads) &&
    isCount(value.totalSubjects) &&
    Array.isArray(value.coverageGaps) &&
    value.coverageGaps.every(isCoverageGap) &&
    (value.subjectBreakdown === undefined ||
      (Array.isArray(value.subjectBreakdown) &&
        value.subjectBreakdown.length === value.totalSubjects &&
        value.subjectBreakdown.every(isSubjectBreakdown))) &&
    isRecord(value.typeDistribution) &&
    Object.values(value.typeDistribution).every(isCount)
  );
}
