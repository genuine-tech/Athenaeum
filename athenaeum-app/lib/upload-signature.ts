// Catch mislabeled files before storing them or spending a classification request.
// This is a signature check. Office XML extraction still validates the document type.
export function matchesUploadSignature(type: string, bytes: Uint8Array) {
  const starts = (...prefix: number[]) => prefix.every((value, i) => bytes[i] === value);
  switch (type) {
    case "application/pdf":
      return starts(0x25, 0x50, 0x44, 0x46, 0x2d);
    case "image/png":
      return starts(137, 80, 78, 71, 13, 10, 26, 10);
    case "image/jpeg":
      return starts(0xff, 0xd8, 0xff);
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    case "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      return starts(0x50, 0x4b, 3, 4);
    default:
      return false;
  }
}
