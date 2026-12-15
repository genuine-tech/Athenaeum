import CourseShelf, { matchesCourse } from "./CourseShelf";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  MapPin,
  RefreshCw,
  Search,
} from "lucide-react";
import styles from "./library.module.css";

type Book = {
  id: string;
  title: string;
  authors: string;
  isbn: string;
  callNo: string;
  rack: string;
  availableCopies: number;
  totalCopies: number;
  category: string;
  courseCode: string;
};

type Loan = {
  id: string;
  bookTitle: string;
  author: string;
  accessionNo: string;
  dueDate: string;
  status: string;
  renewable: boolean;
};

export type LibraryRecords = {
  stats: {
    borrowLimit: number;
    currentlyIssued: number;
    fineDue: number;
    readingHoursLogged: number;
  };
  issued: Loan[];
  catalog: Book[];
};

type Action = { kind: "hold"; id: string } | { kind: "renew"; id: string };
type Outcome =
  | { state: "working" | "error" }
  | { state: "held"; reference: string }
  | { state: "renewed"; dueDate: string };

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

function useLibraryFilters() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  function clearFilters() {
    setQuery("");
    setCategory("");
    setAvailableOnly(false);
  }

  return {
    query,
    setQuery,
    category,
    setCategory,
    availableOnly,
    setAvailableOnly,
    clearFilters,
  };
}

export function useLibrarySession() {
  const filters = useLibraryFilters();
  const [results, setResults] = useState<Record<string, Outcome>>({});
  const pending = useRef(new Set<string>());

  async function perform(action: Action) {
    const key = `${action.kind}:${action.id}`;
    const previous = results[key]?.state;
    if (
      pending.current.has(key) ||
      previous === "held" ||
      previous === "renewed"
    )
      return;

    pending.current.add(key);
    setResults((current) => ({ ...current, [key]: { state: "working" } }));

    try {
      const body =
        action.kind === "hold"
          ? { action: "reserve-book", bookId: action.id }
          : { action: "renew-book", issueId: action.id };
      const response = await fetch("/api/erp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, demo: true }),
      });
      const reply: {
        success?: unknown;
        reservationId?: unknown;
        newDueDate?: unknown;
      } = await response.json();
      if (!response.ok || reply?.success !== true)
        throw new Error("Demo request failed");

      let result: Outcome;
      if (
        action.kind === "hold" &&
        typeof reply.reservationId === "string" &&
        reply.reservationId.trim()
      ) {
        result = { state: "held", reference: reply.reservationId };
      } else if (
        action.kind === "renew" &&
        typeof reply.newDueDate === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(reply.newDueDate)
      ) {
        result = { state: "renewed", dueDate: reply.newDueDate };
      } else {
        throw new Error("Incomplete demo response");
      }
      setResults((current) => ({ ...current, [key]: result }));
    } catch {
      setResults((current) => ({ ...current, [key]: { state: "error" } }));
    } finally {
      pending.current.delete(key);
    }
  }

  return {
    ...filters,
    perform,
    results,
  };
}

type Session = ReturnType<typeof useLibrarySession>;

function matchesSearch(book: Book, query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;

  const isbn = book.isbn.replace(/[^0-9x]/gi, "").toLowerCase();
  if (/^[0-9x\s-]+$/.test(normalized)) {
    const digits = normalized.replace(/[^0-9x]/g, "");
    if (digits && isbn.includes(digits)) return true;
  }

  const fields = [
    book.title,
    book.authors,
    book.isbn,
    book.courseCode,
    book.callNo,
  ];
  const text = fields.join(" ").toLowerCase();
  return normalized.split(/\s+/).every((word) => text.includes(word));
}

function OutcomeMessage({
  outcome,
  action,
}: {
  outcome?: Outcome;
  action: Action["kind"];
}) {
  return (
    <>
      <div role="status">
        {outcome?.state === "held" && (
          <p className={styles.feedback}>
            Demo hold reference <strong>{outcome.reference}</strong>
          </p>
        )}
        {outcome?.state === "renewed" && (
          <p className={styles.feedback}>Sample due date updated.</p>
        )}
      </div>
      {outcome?.state === "error" && (
        <p role="alert" className={styles.error}>
          {action === "hold"
            ? "The demo hold failed. Try again."
            : "The demo renewal failed. Try again."}
        </p>
      )}
    </>
  );
}

function LoanRow({ loan, session }: { loan: Loan; session: Session }) {
  const outcome = session.results[`renew:${loan.id}`];
  const busy = outcome?.state === "working";
  const renewed = outcome?.state === "renewed";

  return (
    <li className={styles.loan}>
      <div className={styles.loanInfo}>
        <h4>{loan.bookTitle}</h4>
        <p>{loan.author}</p>
        <p>
          {loan.accessionNo} <span aria-hidden="true">·</span> {loan.status}
        </p>
      </div>
      <div className={styles.loanAction}>
        <div className={styles.due}>
          <span>Due date</span>
          <strong>
            {outcome?.state === "renewed" ? outcome.dueDate : loan.dueDate}
          </strong>
        </div>
        {loan.renewable ? (
          <button
            type="button"
            className={styles.action}
            aria-disabled={busy || renewed || undefined}
            onClick={() => void session.perform({ kind: "renew", id: loan.id })}
          >
            <RefreshCw aria-hidden="true" />
            {busy
              ? "Renewing..."
              : renewed
                ? "Demo renewed"
                : "Simulate renewal"}
            <span className="sr-only"> for {loan.bookTitle}</span>
          </button>
        ) : (
          <span className={styles.unavailable}>Renewal unavailable</span>
        )}
      </div>
      <OutcomeMessage outcome={outcome} action="renew" />
    </li>
  );
}

function BookRow({ book, session }: { book: Book; session: Session }) {
  const available = book.availableCopies > 0;
  const outcome = session.results[`hold:${book.id}`];
  const busy = outcome?.state === "working";
  const held = outcome?.state === "held";

  return (
    <li className={styles.book}>
      <div className={styles.bookMain}>
        <div className={styles.bookIcon}>
          <BookOpen aria-hidden="true" />
        </div>
        <div className={styles.bookInfo}>
          <p className={styles.category}>
            {book.courseCode} <span aria-hidden="true">·</span> {book.category}
          </p>
          <h4>{book.title}</h4>
          <p className={styles.author}>{book.authors}</p>
        </div>
      </div>
      <div className={styles.shelf}>
        <p>
          <MapPin aria-hidden="true" />
          <span>{book.rack}</span>
        </p>
        <div>
          <span>Call no. {book.callNo}</span>
          <span>ISBN {book.isbn}</span>
        </div>
      </div>
      <div className={styles.bookAction}>
        <span className={styles.stock} data-available={available}>
          {available
            ? `${book.availableCopies} of ${book.totalCopies} available`
            : "No copies available"}
        </span>
        {available && (
          <button
            type="button"
            className={styles.action}
            aria-disabled={busy || held || undefined}
            onClick={() => void session.perform({ kind: "hold", id: book.id })}
          >
            <Bookmark aria-hidden="true" />
            {busy
              ? "Placing hold..."
              : held
                ? "Demo hold placed"
                : "Place demo hold"}
            <span className="sr-only"> for {book.title}</span>
          </button>
        )}
      </div>
      <OutcomeMessage outcome={outcome} action="hold" />
    </li>
  );
}

export default function DigitalLibrary({
  records,
  session: persistent,
  course,
}: {
  course: string;
  records?: LibraryRecords;
  session: Session;
}) {
  const scoped = useLibraryFilters();
  const session = course ? { ...persistent, ...scoped } : persistent;
  const searchInput = useRef<HTMLInputElement>(null);

  if (!records) {
    return (
      <p className={styles.empty} role="status">
        Library records aren’t available.
      </p>
    );
  }

  const books = (records.catalog ?? []).filter(book => matchesCourse(book.courseCode, course));
  const loans = records.issued ?? [];
  const categories = [
    ...new Set(books.map((book) => book.category).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b));
  const filtersOn = Boolean(
    session.query.trim() || session.category || session.availableOnly,
  );
  const filtered = books.filter(
    (book) =>
      (!session.category || session.category === book.category) &&
      (!session.availableOnly || book.availableCopies > 0) &&
      matchesSearch(book, session.query),
  );

  return (
    <div className={styles.library}>
      <p className={styles.demo}>
        This library uses sample records. Holds and renewals are simulated.{" "}
        <Link className="underline underline-offset-4" href="/auth?next=library">Sign in to open your library</Link>
      </p>
      {!course && records.stats && (
        <dl className={styles.metrics}>
          <div>
            <dt>Books borrowed</dt>
            <dd>
              {records.stats.currentlyIssued}{" "}
              <span>/ {records.stats.borrowLimit}</span>
            </dd>
          </div>
          <div>
            <dt>Fines due</dt>
            <dd>{money.format(records.stats.fineDue)}</dd>
          </div>
          <div>
            <dt>Reading hours</dt>
            <dd>{records.stats.readingHoursLogged}</dd>
          </div>
        </dl>
      )}

      <details className={styles.loans} hidden={Boolean(course)}>
        <summary className={styles.loanSummary}>
          <BookOpen aria-hidden="true" />
          <span>Active loans</span>
          <span className={styles.loanCount}>{loans.length}</span>
          <ChevronDown aria-hidden="true" className={styles.arrow} />
        </summary>
        {loans.length ? (
          <ul className={styles.loanList} role="list">
            {loans.map((loan) => (
              <LoanRow key={loan.id} loan={loan} session={session} />
            ))}
          </ul>
        ) : (
          <p className={styles.noLoans}>No active loans.</p>
        )}
      </details>

      <CourseShelf course={course} titles={books.length}
        available={books.reduce((sum, book) => sum + book.availableCopies, 0)}
        onShowAll={persistent.clearFilters} />
      <section hidden={Boolean(course && !books.length)} className={styles.catalogue} aria-labelledby="catalogue-heading">
        <header className={styles.catalogHead}>
          <h3 id="catalogue-heading">Book catalogue</h3>
          <div
            className={styles.filters}
            role="search"
            aria-label="Library catalogue filters"
          >
            <label className={styles.search}>
              <span>Search books</span>
              <span className={styles.inputWrap}>
                <Search aria-hidden="true" />
                <input
                  ref={searchInput}
                  type="search"
                  placeholder="Title, author, course code or ISBN"
                  value={session.query}
                  onChange={(event) =>
                    session.setQuery(event.currentTarget.value)
                  }
                />
              </span>
            </label>
            <label className={styles.categoryControl}>
              <span>Category</span>
              <span className={styles.inputWrap}>
                <select
                  value={session.category}
                  onChange={(event) =>
                    session.setCategory(event.currentTarget.value)
                  }
                >
                  <option value="">All categories</option>
                  {categories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={session.availableOnly}
                onChange={(event) =>
                  session.setAvailableOnly(event.currentTarget.checked)
                }
              />
              Available only
            </label>
          </div>
        </header>
        <div className={styles.resultsHeader}>
          <p role="status">
            {filtered.length} {filtered.length === 1 ? "title" : "titles"}
            {filtersOn && ` of ${books.length}`}
          </p>
          {filtersOn && (
            <button
              type="button"
              onClick={() => {
                session.clearFilters();
                searchInput.current?.focus();
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        {filtered.length > 0 ? (
          <ul className={styles.bookList} role="list">
            {filtered.map((book) => (
              <BookRow key={book.id} book={book} session={session} />
            ))}
          </ul>
        ) : (
          <div className={styles.empty}>
            <Search aria-hidden="true" />
            <p>
              {books.length
                ? "No books match your filters."
                : "No books are listed in the catalogue."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
