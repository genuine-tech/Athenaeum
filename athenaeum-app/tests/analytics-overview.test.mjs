import test from "node:test";
import assert from "node:assert/strict";
import { subjectBreakdown, isAnalyticsOverview } from "../lib/analytics-overview.ts";

const courses = ["a", "b"].map(id => ({ id, name: "Course", code: id, department: null }));
const resources = [
  { subject_id: "a", resource_type: "notes", status: "ready" },
  { subject_id: "b", resource_type: "notes", status: "processing" },
  { subject_id: "a", resource_type: null, status: "ready" },
  { subject_id: null, resource_type: "notes", status: "ready" },
  { subject_id: "removed", resource_type: "notes", status: "ready" },
];

test("count published resources by course ID, including subjects with no materials", () => {
  const rows = subjectBreakdown(courses, resources);
  assert.deepEqual(rows, [
    { ...courses[0], resource_count: 2, formats: { notes: 1, "": 1 } },
    { ...courses[1], resource_count: 0, formats: {} },
  ]);
});

test("reject incomplete or inconsistent subject counts while accepting legacy responses", () => {
  const overview = {
    loadedAt: new Date().toISOString(), totalResources: 5, readyResources: 4,
    totalSubjects: 2, pendingModeration: 0, recentUploads: 0,
    coverageGaps: [], typeDistribution: { notes: 3 },
  };
  const rows = subjectBreakdown(courses, resources);
  assert.ok(isAnalyticsOverview(overview));
  assert.ok(isAnalyticsOverview({ ...overview, subjectBreakdown: rows }));
  assert.equal(isAnalyticsOverview({ ...overview, subjectBreakdown: [] }), false);
  rows[0].formats.notes = 3;
  assert.equal(isAnalyticsOverview({ ...overview, subjectBreakdown: rows }), false);
  rows[0].formats.notes = -1;
  assert.equal(isAnalyticsOverview({ ...overview, subjectBreakdown: rows }), false);
});
