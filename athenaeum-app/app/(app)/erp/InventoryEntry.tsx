import { useRef, useState } from "react";
import { ArrowRight, BookPlus, Download, FileSpreadsheet, UploadCloud, X } from "lucide-react";
import { inventoryTemplate, type StockDraft } from "@/lib/inventory";
import type { LibraryBook } from "@/lib/library";
import s from "./inventory.module.css";

type Props = {
  draft: StockDraft;
  catalog: LibraryBook[];
  busy: boolean;
  change: (next: StockDraft) => void;
  preview: () => void;
};

export default function InventoryEntry({ draft, catalog, busy, change, preview }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState("");
  const manual = draft.mode === "copies";
  const selected = catalog.find(book => book.id === draft.id);
  const count = draft.numbers.split("\n").filter(line => line.trim()).length;

  function selectFile(files: FileList | null) {
    if (busy || !files?.length) return;
    const file = files[0];
    const problem = files.length > 1 ? "Choose one file at a time."
      : !file.name.toLowerCase().endsWith(".csv") ? "Choose a .csv file. Export spreadsheets as UTF-8 CSV first."
      : file.size === 0 ? "This file is empty. Add a header and at least one copy."
      : file.size > 256 * 1024 ? "This file exceeds 256 KB. Split it into smaller files." : "";
    setFileError(problem);
    change({ ...draft, file: problem ? null : file });
  }

  return (
    <form className={s.form} onSubmit={event => { event.preventDefault(); preview(); }}>
      <div className={s.switcher} role="group" aria-label="How to register copies">
        <button type="button" aria-pressed={manual} disabled={busy}
          onClick={() => !manual && change({ ...draft, mode: "copies" })}>
          <BookPlus aria-hidden="true" size={17} /> Existing title
        </button>
        <button type="button" aria-pressed={!manual} disabled={busy}
          onClick={() => manual && change({ ...draft, mode: "csv" })}>
          <FileSpreadsheet aria-hidden="true" size={17} /> Import CSV
        </button>
      </div>
      {manual ? (
        <div className={s.fields}>
          <div>
            <label htmlFor="stock-title">Catalogue title</label>
            <select id="stock-title" value={draft.id} required disabled={busy}
              onChange={event => change({ ...draft, id: event.target.value })}>
              <option value="" disabled>Select a title</option>
              {catalog.map(book => (
                <option key={book.id} value={book.id}>
                  {book.title} · {book.isbn || book.course_code || book.authors}
                </option>
              ))}
            </select>
            {selected ? (
              <p className={s.hint}>{selected.authors} · {selected.total} registered</p>
            ) : (
              <p className={s.hint}>Choose the matching edition. For a new title, use Import CSV.</p>
            )}
          </div>
          <div>
            <label htmlFor="stock-numbers">Copy numbers</label>
            <textarea id="stock-numbers" rows={3} value={draft.numbers} spellCheck={false}
              placeholder={"CS-001\nCS-002"} required disabled={busy} aria-describedby="stock-hint"
              onChange={event => change({ ...draft, numbers: event.target.value })} />
            <p className={s.hint} id="stock-hint">One accession per line · {count} / 200</p>
          </div>
        </div>
      ) : (
        <div className={s.upload}>
          <div className={s.instructions}>
            <p>Use one row per physical copy. Include its accession, ISBN, title, authors and category.</p>
            <a download="athenaeum-inventory.csv" href={"data:text/csv;charset=utf-8," + encodeURIComponent(inventoryTemplate)}>
              <Download size={16} aria-hidden="true" /> Download template
            </a>
          </div>
          <input ref={input} hidden type="file" accept=".csv,text/csv" disabled={busy}
            onChange={event => {
              selectFile(event.target.files);
              event.target.value = "";
            }} />
          <button type="button" className={s.drop} title={draft.file?.name} disabled={busy} data-dragging={dragging}
            onClick={() => input.current?.click()}
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={event => {
              event.preventDefault();
              setDragging(false);
              selectFile(event.dataTransfer.files);
            }}>
            {draft.file ? <FileSpreadsheet aria-hidden="true" /> : <UploadCloud aria-hidden="true" />}
            <strong>{draft.file?.name || "Choose or drop a CSV file"}</strong>
            <span>{draft.file ? "Choose a different file" : "UTF-8 · Up to 200 copies · 256 KB"}</span>
          </button>
          {draft.file && (
            <button type="button" className={s.secondary} disabled={busy}
              onClick={() => change({ ...draft, file: null })}>
              <X size={16} aria-hidden="true" /> Remove file
            </button>
          )}
          {fileError && <p role="alert" className={s.warning}>{fileError}</p>}
        </div>
      )}
      <div className={s.footer}>
        <p>Preview checks the catalogue without saving changes.</p>
        <button type="submit" className={s.primary} disabled={busy || (manual ? !selected || !count : !draft.file)}>
          {busy ? "Checking…" : "Preview changes"} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
