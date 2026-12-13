const types = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};
export const accept = Object.keys(types)
  .map((ext) => "." + ext)
  .join(",");
// Stored resources can still be read by the AI pipeline at their original limit.
export const maxBytes = 25 * 1024 * 1024;
export const uploadLimitMB = process.env.NEXT_PUBLIC_UPLOAD_HOST === "vercel" ? 4 : 25;

export function uploadTitleFromFile(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[_\s]+/g, " ").trim();
}

function expectedType(name: string) {
  const ext = name.match(/\.([^.]+)$/)?.[1].toLowerCase();
  return ext && Object.hasOwn(types, ext)
    ? types[ext as keyof typeof types]
    : undefined;
}

export function normalizeUploadFile(file: File) {
  const expected = expectedType(file.name);
  if (!expected || (file.type && file.type !== "application/octet-stream"))
    return file;
  return new File([file], file.name, {
    type: expected,
    lastModified: file.lastModified,
  });
}

export function fileIssue(file: File) {
  if (!file.size)
    return {
      status: 400,
      message: "This file is empty. Choose a file with content.",
    };
  if (file.size > uploadLimitMB * 1024 * 1024)
    return {
      status: 413,
      message: `This file exceeds ${uploadLimitMB} MB. Choose a smaller file.`,
    };
  const expected = expectedType(file.name);
  if (!expected)
    return {
      status: 415,
      message: "Choose a PDF, DOCX, PPTX, PNG or JPEG file.",
    };
  if (file.type.toLowerCase() !== expected)
    return {
      status: 415,
      message:
        "The file type doesn’t match its extension. Export it again in a supported format.",
    };
  return null;
}
