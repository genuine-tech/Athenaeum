import { strFromU8, unzipSync } from "fflate";

const documentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const presentationType = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const maximumXmlBytes = 2 * 1024 * 1024;
const entities: Record<string, string> = { amp: "&", apos: "'", gt: ">", lt: "<", quot: '"' };

function decodeXml(text: string) {
  return text.replace(/&(amp|apos|gt|lt|quot|#x[\da-f]+|#\d+);/gi, (entity, token: string) => {
    if (!token.startsWith("#")) return entities[token] ?? entity;
    const hex = token[1]?.toLowerCase() === "x";
    const point = Number.parseInt(token.slice(hex ? 2 : 1), hex ? 16 : 10);
    return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
  });
}

export function readOfficeText(file: Uint8Array, mimeType: string) {
  if (mimeType !== documentType && mimeType !== presentationType)
    throw new Error("This upload format cannot be classified.");

  let extractedBytes = 0;
  const entries = unzipSync(file, {
    filter(entry) {
      const included = mimeType === documentType
        ? entry.name === "word/document.xml"
        : /^ppt\/slides\/slide\d+\.xml$/.test(entry.name);
      if (!included) return false;
      extractedBytes += entry.originalSize;
      if (extractedBytes > maximumXmlBytes) throw new Error("The Office document exceeds the text extraction limit.");
      return true;
    },
  });

  const textRuns: string[] = [];
  let length = 0;
  const filenames = Object.keys(entries).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  for (const filename of filenames) {
    for (const run of strFromU8(entries[filename]).matchAll(/<([wa]):t(?:\s[^>]*)?>([^<]*)<\/\1:t>/g)) {
      const text = decodeXml(run[2]).trim();
      if (!text) continue;
      textRuns.push(text);
      length += text.length + 1;
      if (length >= 8_000) return textRuns.join(" ").slice(0, 8_000);
    }
  }

  if (!length) throw new Error("No readable text was found in the Office document.");
  return textRuns.join(" ");
}
