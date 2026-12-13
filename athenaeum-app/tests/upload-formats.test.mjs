import test from "node:test";
import assert from "node:assert/strict";
import { strToU8, zipSync } from "fflate";
import { fileIssue, maxBytes, normalizeUploadFile } from "../lib/upload-file.ts";
import { matchesUploadSignature } from "../lib/upload-signature.ts";
import { readOfficeText } from "../lib/ai/office-text.ts";

const docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const pptx = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

for (const [extension, type, bytes] of [
  ["PDF", "application/pdf", strToU8("%PDF-1.7")],
  ["png", "image/png", Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)],
  ["jpg", "image/jpeg", Uint8Array.of(255, 216, 255)],
  ["jpeg", "image/jpeg", Uint8Array.of(255, 216, 255)],
  ["docx", docx, zipSync({ "word/document.xml": strToU8("<w:t>Test</w:t>") })],
  ["pptx", pptx, zipSync({ "ppt/slides/slide1.xml": strToU8("<a:t>Test</a:t>") })],
]) {
  test("recognize " + extension + " even when the browser sends a generic MIME type", () => {
    const file = normalizeUploadFile(new File([bytes], "lecture." + extension, { type: "application/octet-stream" }));
    assert.equal(file.type, type);
    assert.equal(fileIssue(file), null);
    assert.equal(matchesUploadSignature(type, bytes), true);
    assert.equal(matchesUploadSignature(type, strToU8("renamed")), false);
    assert.equal(matchesUploadSignature(type, bytes.slice(0, 2)), false);
  });
}

test("empty, oversized and mislabeled files fail before processing", () => {
  assert.equal(fileIssue(new File([], "test.pdf")).status, 400);
  assert.equal(fileIssue({ size: maxBytes + 1 }).status, 413);
  assert.equal(fileIssue(new File(["data"], "test.pdf", { type: "image/jpeg" })).status, 415);
});

test("extract only document text and keep slides in numeric order", () => {
  const slides = zipSync({
    "ppt/slides/slide10.xml": strToU8("<a:t>last</a:t>"),
    "ppt/slides/slide2.xml": strToU8("<a:t>first &amp; next</a:t>"),
    "ppt/notesSlides/notesSlide1.xml": strToU8("<a:t>private notes</a:t>"),
  });
  assert.equal(readOfficeText(slides, pptx), "first & next last");
  assert.throws(() => readOfficeText(slides, docx), /No readable text/);
  const document = zipSync({ "word/document.xml": strToU8("<w:t>A &lt; B</w:t>") });
  assert.equal(readOfficeText(document, docx), "A < B");
  assert.throws(() => readOfficeText(document, pptx), /No readable text/);
});

test("hosted multipart cap leaves stored file processing at 25 MiB", async () => {
  const previous = process.env.NEXT_PUBLIC_UPLOAD_HOST;
  try {
    process.env.NEXT_PUBLIC_UPLOAD_HOST = "vercel";
    const hosted = await import("../lib/upload-file.ts?hosted");
    const file = { name: "slides.pdf", type: "application/pdf", size: 4 * 1024 * 1024 };
    assert.equal(hosted.fileIssue(file), null);
    const issue = hosted.fileIssue({ ...file, size: file.size + 1 });
    assert.equal(issue.status, 413);
    assert.match(issue.message, /4 MB/);
    assert.equal(hosted.maxBytes, 25 * 1024 * 1024);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_UPLOAD_HOST;
    else process.env.NEXT_PUBLIC_UPLOAD_HOST = previous;
  }
});
