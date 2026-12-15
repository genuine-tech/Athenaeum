"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowUpFromLine,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  X,
  FileText,
  ImageIcon,
  Presentation,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { accept, fileIssue, normalizeUploadFile, uploadLimitMB } from "@/lib/upload-file";
import s from "./picker.module.css";

function Papers() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 260 118"
      className={s.art}
      fill="none"
      stroke="currentColor"
    >
      <circle cx="131" cy="54" r="48" fill="currentColor" stroke="none" />
      <g opacity=".75">
        <ellipse
          cx="130"
          cy="62"
          rx="115"
          ry="20"
          transform="rotate(-11 130 62)"
        />
        <circle cx="130" cy="55" r="54" strokeDasharray="1 5" />
      </g>
      <g fill="currentColor">
        <circle cx="40" cy="90" r="3" />
        <circle cx="218" cy="32" r="3" />
        <path d="M55 24l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM210 78l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
      </g>
      {[-19, 19, 0].map((angle, i) => (
        <g
          key={angle}
          transform={
            "translate(" +
            (i === 0 ? -24 : i === 1 ? 24 : 0) +
            " " +
            (i === 2 ? 0 : 9) +
            ") rotate(" +
            angle +
            " 130 76)"
          }
          stroke="var(--ink)"
          fill="var(--panel)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        >
          <path d="M103 24H143L157 38V102H103Z" />
          <path d="M143 24V38H157" />
          <path
            d="M113 47H146M113 52H146M113 57H138M113 85H146M113 90H135"
            opacity=".62"
          />
          <path d="M113 66H146V78H113Z" fill="currentColor" stroke="none" />
          {Array.from({ length: 10 }, (_, j) => (
            <path
              key={j}
              d={"M" + (113 + j * 3) + " 78l6 -12"}
              stroke="var(--panel)"
              strokeWidth=".7"
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
function size(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  const mb = bytes >= 1048576;
  return (
    Number((bytes / (mb ? 1048576 : 1024)).toFixed(2)) + (mb ? " MB" : " KB")
  );
}
function Thumbnail({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState<File | null>(null);
  const image = file.type.startsWith("image/");
  useEffect(() => {
    if (!image || !ref.current) return;
    const url = URL.createObjectURL(file);
    ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, image]);
  if (!image)
    return file.name.toLowerCase().endsWith(".pptx") ? (
      <Presentation />
    ) : (
      <FileText />
    );
  return (
    <>
      {failed === file && <ImageIcon />}
      {/* The preview is a local blob, released when the selection changes. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        hidden={failed === file}
        alt=""
        onError={() => setFailed(file)}
      />
    </>
  );
}

function LocalPreview({ file, disabled }: { file: File; disabled: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const pdf = file.type === "application/pdf";
  const image = file.type.startsWith("image/");
  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);
  if (!image && (!pdf || !navigator.pdfViewerEnabled)) return null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => {
          setUrl(URL.createObjectURL(file));
          dialog.current?.showModal();
        }}
      >
        <Eye aria-hidden="true" /> Preview
      </button>
      <dialog
        ref={dialog}
        className={s.preview}
        aria-label="Local file preview"
        onClose={() => setUrl("")}
      >
        <header>
          <strong>{file.name}</strong>
          <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}>
            <X aria-hidden="true" />
          </button>
        </header>
        {url && (pdf ? (
          <object type="application/pdf" data={url} aria-label="Local PDF">
            This browser cannot display the PDF. Check it in a PDF reader before uploading.
          </object>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt={file.name} src={url} />
        ))}
      </dialog>
    </>
  );
}

export default function FilePicker({
  file,
  disabled,
  onChange,
}: {
  file: File | null;
  disabled: boolean;
  onChange: (file: File | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const choose = useRef<HTMLButtonElement>(null);
  const depth = useRef(0);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const hint = useId();
  const errorId = useId();
  const description = error ? `${hint} ${errorId}` : hint;
  useEffect(() => {
    function guard(e: DragEvent) {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    }
    function end(e: DragEvent) {
      guard(e);
      depth.current = 0;
      setDrag(false);
    }
    window.addEventListener("dragover", guard);
    window.addEventListener("drop", end);
    window.addEventListener("dragend", end);
    return () => {
      window.removeEventListener("dragover", guard);
      window.removeEventListener("drop", end);
      window.removeEventListener("dragend", end);
    };
  }, []);
  function select(files: FileList, restoreFocus = false) {
    if (disabled) return;
    if (restoreFocus)
      requestAnimationFrame(() => choose.current?.focus({ preventScroll: true }));
    if (files.length !== 1) {
      setError("Choose one file at a time.");
      return;
    }
    const candidate = normalizeUploadFile(files[0]);
    const issue = fileIssue(candidate);
    if (issue) {
      setError(issue.message);
      return;
    }
    setError("");
    onChange(candidate);
  }
  return (
    <section aria-label="Resource file" className={s.picker}>
      <input
        ref={input}
        type="file"
        hidden
        disabled={disabled}
        accept={accept}
        aria-label="Resource file"
        onChange={(e) => {
          if (e.target.files?.length) select(e.target.files, true);
          e.target.value = "";
        }}
      />
      <div
        className={s.zone}
        data-drag={drag}
        data-selected={!!file}
        onDragEnter={(e) => {
          if (!disabled && e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            depth.current++;
            setDrag(true);
          }
        }}
        onDragLeave={() => {
          depth.current = Math.max(0, depth.current - 1);
          if (!depth.current) setDrag(false);
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = disabled ? "none" : "copy";
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          depth.current = 0;
          setDrag(false);
          select(e.dataTransfer.files);
        }}
      >
        {!file ? (
          <button
            type="button"
            ref={choose}
            className={s.choose}
            disabled={disabled}
            aria-label="Choose file"
            aria-describedby={description}
            onClick={() => input.current?.click()}
          >
            <Papers />
            <span className={s.heading}>
              {drag ? "Release to select" : "Drop or choose a file"}
            </span>
            <span className={s.browse}>
              <ArrowUpFromLine />
              Choose file
            </span>
          </button>
        ) : (
          <div className={s.selected}>
            <div className={s.thumb}>
              <Thumbnail file={file} />
            </div>
            <div className={s.info} role="status">
              <span>
                <CheckCircle2 aria-hidden="true" />
                {drag ? "Release to replace" : "File selected"}
              </span>
              <strong>{file.name}</strong>
              <small>
                {file.name.split(".").pop()?.toUpperCase()} · {size(file.size)}
              </small>
            </div>
            <div className={s.controls}>
              <LocalPreview file={file} disabled={disabled} />
              <button
                type="button"
                ref={choose}
                disabled={disabled}
                aria-label="Replace selected file"
                aria-describedby={description}
                onClick={() => input.current?.click()}
              >
                <ArrowLeftRight aria-hidden="true" />
                Replace
              </button>
              <button
                type="button"
                disabled={disabled}
                aria-label="Remove selected file"
                onClick={() => {
                  setError("");
                  onChange(null);
                  requestAnimationFrame(() => choose.current?.focus());
                }}
              >
                <Trash2 aria-hidden="true" />
                Remove
              </button>
            </div>
          </div>
        )}
        <p id={hint}>
          PDF, DOCX, PPTX, PNG or JPEG <span>·</span> Up to {uploadLimitMB} MB
        </p>
      </div>
      {error && (
        <p id={errorId} className={s.error} role="alert">
          <TriangleAlert aria-hidden="true" />
          {error}
          {file ? " Your previous file is still selected." : ""}
        </p>
      )}
    </section>
  );
}
