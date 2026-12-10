export const coverageTarget = 3;

export interface CoverageGap {
  id: string;
  name: string;
  code: string | null;
  department: string | null;
  resource_count: number;
}

export interface AnalyticsOverviewData {
  loadedAt: string;
  totalResources: number;
  readyResources: number;
  pendingModeration: number;
  recentUploads: number;
  totalSubjects: number;
  coverageGaps: CoverageGap[];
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
    isRecord(value.typeDistribution) &&
    Object.values(value.typeDistribution).every(isCount)
  );
}
