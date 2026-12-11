"use client";
import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  FileText,
  Library,
  NotebookPen,
  Presentation,
  ScrollText,
} from "lucide-react";
import type { Resource } from "./resource";
import s from "./cards.module.css";
const covers = {
  notes: { label: "Lecture notes", icon: NotebookPen, art: 0 },
  question_paper: { label: "Past paper", icon: ScrollText, art: 1 },
  syllabus: { label: "Syllabus", icon: BookOpen, art: 2 },
  ppt: { label: "Presentation", icon: Presentation, art: 3 },
  assignment: { label: "Assignment", icon: ClipboardList, art: 4 },
  reference: { label: "Reference", icon: Library, art: 5 },
  other: { label: "Resource", icon: FileText, art: 6 },
};
export function coverFor(type: string) {
  return Object.hasOwn(covers, type)
    ? covers[type as keyof typeof covers]
    : covers.other;
}
const formats: Record<string, string> = {
  "application/pdf": "PDF",
  "image/png": "PNG",
  "image/jpeg": "JPG",
  "image/webp": "WEBP",
  "application/msword": "DOC",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "DOCX",
  "application/vnd.ms-powerpoint": "PPT",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    "PPTX",
};
export function fileInfo(resource: Resource) {
  let url: URL | undefined;
  try {
    const parsed = new URL(resource.file_url || "");
    if (["https:", "http:"].includes(parsed.protocol)) url = parsed;
  } catch {
    /* Records can exist before a file is available. */
  }
  const mime = resource.file_type?.split(";")[0].toLowerCase() || "";
  const extension = url?.pathname
    .match(/\.(pdf|png|jpe?g|webp|docx?|pptx?)$/i)?.[1]
    .toUpperCase()
    .replace("JPEG", "JPG");
  return { url: url?.href, format: formats[mime] || extension || "" };
}
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
export function dateLabel(value: string) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime())
    ? dateFormat.format(date)
    : "";
}
export function titleOf(r: Resource) {
  return r.title?.trim() || "Untitled resource";
}
export function subjectOf(r: Resource) {
  return r.subjects?.name?.trim() || "General collection";
}
export function copilot(r: Resource) {
  return (
    "/chat?q=" +
    encodeURIComponent('Explain key concepts from "' + titleOf(r) + '"')
  );
}

// Reuse the same engraved curves for every card of a given material type.
const plates = Array.from({ length: 7 }, (_, kind) => {
  const lines = Array.from({ length: 32 }, (_, i) => {
    const t = i / 31;
    switch (kind % 4) {
      case 0:
        return (
          '<ellipse cx="110" cy="72" rx="84" ry="' +
          (18 + 16 * t) +
          '" transform="rotate(' +
          i * 5.8 +
          ' 110 72)"/>'
        );
      case 1:
        return (
          '<path d="M -15 ' +
          (48 + i * 2.6) +
          " C 55 " +
          (-95 + i * 5) +
          " 90 " +
          (201 - i * 6) +
          " 225 " +
          (10 + i * 3) +
          '"/>'
        );
      case 2:
        return (
          '<rect x="53" y="14" width="112" height="112" rx="5" transform="rotate(' +
          i * 2.9 +
          " 109 70) scale(" +
          (1 - t * 0.64) +
          ") translate(" +
          (109 * t * 0.64) / (1 - t * 0.64) +
          " " +
          (70 * t * 0.64) / (1 - t * 0.64) +
          ')"/>'
        );
      default:
        return (
          '<ellipse cx="' +
          (36 + i * 4.6) +
          '" cy="' +
          (65 + 24 * Math.sin(t * 5)) +
          '" rx="32" ry="56" transform="rotate(-24 110 65)"/>'
        );
    }
  }).join("");
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 128" fill="none" stroke="black" stroke-width=".85">' +
    lines +
    "</svg>";
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
});

export function Cover({ resource: r }: { resource: Resource }) {
  const { label, icon: Icon, art } = coverFor(r.resource_type);
  const { format } = fileInfo(r);
  return (
    <div className={s.cover} data-plate={art}>
      <span
        className={s.engraving}
        aria-hidden="true"
        style={{ maskImage: plates[art] }}
      />
      <Icon aria-hidden="true" />
      <span>
        {label}
        {format && <small> · {format}</small>}
      </span>
    </div>
  );
}

const subscribeToPdfSupport = () => () => {};
const hasPdfViewer = () => navigator.pdfViewerEnabled === true;
const pdfViewerOnServer = () => false;

export function FilePreview({ resource: r, deferPdf = false }: {
  resource: Resource;
  deferPdf?: boolean;
}) {
  const { url, format } = fileInfo(r);
  const [failedImage, setFailedImage] = useState<string>();
  const [expandedPdf, setExpandedPdf] = useState(false);
  const canPreviewPdf = useSyncExternalStore(subscribeToPdfSupport, hasPdfViewer, pdfViewerOnServer);
  if (!url) return <p>No file is available for this resource.</p>;
  const image = ["JPG", "PNG", "WEBP"].includes(format);
  const pdf = format === "PDF";
  return (
    <div className={s.filePreview}>
      <div className={s.fileActions}>
        <a className={s.original} href={url} target="_blank" rel="noopener noreferrer">
          Open {format || "original file"}<span className="sr-only"> in a new tab</span>
          <ArrowUpRight aria-hidden="true" />
        </a>
        {pdf && canPreviewPdf && deferPdf && (
          <button type="button" className={s.previewToggle} aria-expanded={expandedPdf} onClick={() => setExpandedPdf(!expandedPdf)}>
            {expandedPdf ? "Hide PDF preview" : "Show PDF preview"}
          </button>
        )}
      </div>
      {image && failedImage !== url && (
        <Image
          className={s.image}
          unoptimized
          width={960}
          height={720}
          src={url}
          alt={titleOf(r)}
          onError={() => setFailedImage(url)}
        />
      )}
      {pdf && canPreviewPdf && (!deferPdf || expandedPdf) && (
        <object
          className={s.pdf}
          data={url}
          type="application/pdf"
          aria-label={"PDF preview of " + titleOf(r)}
        >
          <p>Use the Open PDF link to read the original.</p>
        </object>
      )}
      {pdf && !canPreviewPdf && <p>Open the PDF to read or save it.</p>}
      {image && failedImage === url && <p role="status">The preview couldn’t load. Open the original file to try again.</p>}
      {!image && !pdf && (
        <p>Open the file in a compatible app to view it.</p>
      )}
    </div>
  );
}
