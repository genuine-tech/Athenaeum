import CourseShelf, { matchesCourse } from "./CourseShelf";
import { useRef, useState } from "react";
import {
  ArrowUpRight, Binary, BookOpen, Bookmark, ChartSpline, ChevronDown,
  Cpu, Database, Network, Search,
} from "lucide-react";
import { matchesBook, readingLink, type LibraryAction, type LibrarySnapshot } from "@/lib/library";
import s from "./library.module.css";
import sheet from "./reading.module.css";

const covers = new Map([
  ["DS101", Binary], ["CN301", Network], ["OS202", Cpu],
  ["DBMS201", Database], ["ML401", ChartSpline],
]);

export default function LibraryCatalog({ data, busy, perform, course }: {
  course: string;
  data: LibrarySnapshot;
  busy: boolean;
  perform: (action: LibraryAction) => void;
}) {
  const catalog = data.catalog.filter(book => matchesCourse(book.course_code, course));
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [format, setFormat] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const categories = [...new Set(catalog.map(book => book.category))].sort();
  const books = catalog.filter(book =>
    (!category || category === book.category) &&
    (!format || (format === "online" ? readingLink(book.read_url) : book.available > 0)) &&
    matchesBook(book, query));
  const filtered = Boolean(query || category || format);
  const full = data.items.length >= 6;

  return (
    <>
      <CourseShelf course={course} titles={catalog.length}
        available={catalog.reduce((sum, book) => sum + book.available, 0)}
      />
      <section hidden={Boolean(course && !catalog.length)} className={s.catalogue} aria-labelledby="catalogue-title">
        <header className={s.catalogHead}>
          <h3 id="catalogue-title">Book catalogue</h3>
          <div role="search" aria-label="Library catalogue" className={`${s.filters} ${sheet.controls}`}>
            <label>
              Search books
              <span className={s.inputWrap}>
                <Search aria-hidden="true" />
                <input type="search" placeholder="Title, author, course or ISBN" ref={search}
                  value={query} onChange={e => setQuery(e.target.value)} />
              </span>
            </label>
            <label className={s.categoryControl}>
              Category
              <span className={s.inputWrap}>
                <select value={category} onChange={e => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  {categories.map(name => <option key={name}>{name}</option>)}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
            <label className={s.categoryControl}>
              Access
              <span className={s.inputWrap}>
                <select value={format} onChange={e => setFormat(e.target.value)}>
                  <option value="">All formats</option>
                  <option value="online">Online</option>
                  <option value="print">Available to hold</option>
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
          </div>
        </header>
        <div className={s.resultsHeader}>
          <p role="status">{books.length}{filtered && ` of ${catalog.length}`} {(!filtered ? books.length : catalog.length) === 1 ? "title" : "titles"}</p>
          {filtered && (
            <button type="button" onClick={() => {
              setQuery(""); setCategory(""); setFormat(""); search.current?.focus();
            }}>Clear filters</button>
          )}
        </div>
        {!books.length && (
          <p className={s.empty}>
            {catalog.length ? "No books match your filters." : "The catalogue has no titles yet."}
          </p>
        )}
        <ul className={s.bookList} role="list">
          {books.map(book => {
            const href = readingLink(book.read_url);
            const item = data.items.find(entry => entry.book === book.id);
            const Icon = covers.get(book.course_code ?? "") ?? BookOpen;
            return (
              <li key={book.id} className={sheet.title}>
                <span className={sheet.cover} data-course={book.course_code} aria-hidden="true">
                  <Icon strokeWidth={1.4} />
                </span>
                <div className={s.bookInfo}>
                  <p className={s.category}>{book.course_code && book.course_code + " · "}{book.category}</p>
                  <h4>{book.title}</h4>
                  <p className={s.author}>{book.authors}</p>
                  {(book.isbn || book.rack || book.call_no) && (
                    <p className={s.shelf}>{[book.rack, book.call_no, book.isbn && "ISBN " + book.isbn].filter(Boolean).join(" · ")}</p>
                  )}
                  {book.total > 0 ? (
                    <p className={s.stock} data-available={book.available > 0}>
                      {item ? (item.pickup ? "On hold for you" : "On your shelf") :
                        book.total === 1 ? (book.available ? "1 copy available" : "No copies available") :
                        book.available + " of " + book.total + " copies available"}
                    </p>
                  ) : !href && <p className={s.unavailable}>No copies available</p>}
                </div>
                <div className={sheet.links}>
                  {href && (
                    <a href={href} target="_blank" rel="noopener noreferrer" className={sheet.read}>
                      Read online <ArrowUpRight size={16} aria-hidden="true" />
                      <span className="sr-only">{book.title} (opens in a new tab)</span>
                    </a>
                  )}
                  {book.available > 0 && !item && (full ? <span className={s.unavailable}>Shelf full</span> :
                    <button className={s.action} type="button" disabled={busy}
                      onClick={() => perform({ action: "hold", target: book.id })}>
                      <Bookmark aria-hidden="true" /> Place hold
                      <span className="sr-only">for {book.title}</span>
                    </button>)}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
