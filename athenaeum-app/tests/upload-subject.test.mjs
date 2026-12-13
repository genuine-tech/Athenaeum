import test from "node:test";
import assert from "node:assert/strict";
import { matchUploadSubject } from "../lib/upload-subject.ts";

test("automatic subject selection prefers exact codes and refuses ambiguous guesses", () => {
  const subjects = [
    { id: "a", name: "Operating Systems", code: "OS202" },
    { id: "b", name: "Database Management Systems", code: "DBMS201" },
  ];
  for (const guess of ["os202", " Operating  systems ", "operating"]) {
    assert.equal(matchUploadSubject(guess, subjects), "a");
  }
  for (const guess of ["systems", "%", "_", "", "unknown"]) {
    assert.equal(matchUploadSubject(guess, subjects), null);
  }
});
