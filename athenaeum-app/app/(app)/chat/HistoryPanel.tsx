import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  History,
  MessageSquare,
  Pin,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  listChats,
  removeChat,
  restore,
  type Listing,
  type Saved,
} from "./history";
import s from "./history.module.css";

type Props = {
  userId?: string;
  active: string | null;
  busy: boolean;
  openChat: (chat: Saved) => void;
  reset: () => void;
};
export function HistoryButton(props: Props) {
  const [open, set] = useState(false);
  return (
    <>
      <button
        aria-label="Chat history"
        title="Chat history"
        aria-haspopup="dialog"
        onClick={() => set(true)}
      >
        <History />
        <span>History</span>
      </button>
      {open && <HistoryPanel {...props} close={() => set(false)} />}
    </>
  );
}
function HistoryPanel({
  userId,
  active,
  busy,
  openChat,
  reset,
  close,
}: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const alive = useRef(false);
  const [rows, setRows] = useState<Listing[] | null>(null);
  const [query, search] = useState("");
  const [error, fail] = useState("");
  const [working, work] = useState(false);
  const [pending, confirm] = useState<string | null>(null);
  const [attempt, retry] = useState(0);
  const pinKey = "athenaeum:pins:" + (userId || "guest");
  const storage = () => (userId ? localStorage : sessionStorage);
  const [pins, pin] = useState<string[]>(() => {
    try {
      return JSON.parse(storage().getItem(pinKey) || "[]");
    } catch {
      return [];
    }
  });
  useEffect(() => {
    const el = dialog.current!;
    const trigger = document.activeElement;
    alive.current = true;
    el.showModal();
    el.querySelector("input")?.focus();
    return () => {
      alive.current = false;
      el.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    listChats(userId)
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch(() => {
        if (!cancelled)
          fail(
            "History couldn’t load. Your current conversation is still open.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);
  async function choose(row: Listing) {
    if (row.id === active) {
      close();
      return;
    }
    work(true);
    fail("");
    try {
      const chat = await restore(row, userId);
      if (alive.current) {
        openChat(chat);
        close();
      }
    } catch {
      fail("This conversation couldn’t be opened. Try again.");
    } finally {
      work(false);
    }
  }
  async function remove(id: string) {
    work(true);
    fail("");
    try {
      await removeChat(id, userId);
      if (id === active) reset();
      setRows((prev) => prev?.filter((r) => r.id !== id) || []);
      confirm(null);
    } catch {
      fail("The conversation could not be deleted.");
    } finally {
      work(false);
    }
  }
  function toggle(id: string) {
    const next = pins.includes(id)
      ? pins.filter((p) => p !== id)
      : [...pins, id];
    try {
      storage().setItem(pinKey, JSON.stringify(next));
      pin(next);
    } catch {
      fail("This browser could not save the pin.");
    }
  }
  const filtered = (rows || [])
    .filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated));
  return (
    <dialog
      className={s.panel}
      ref={dialog}
      aria-labelledby="history-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!working) close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current && !working) close();
      }}
    >
      <div className={s.inner}>
        <header>
          <div>
            <small>Academic Copilot</small>
            <h2 id="history-title">Chat history</h2>
          </div>
          <button aria-label="Close history" disabled={working} onClick={close}>
            <X />
          </button>
        </header>
        <p>
          {userId
            ? "Conversations are saved to your account. Pins stay on this device."
            : "Guest chats stay in this tab until you close it. Export anything you want to keep."}
        </p>
        <label>
          <Search />
          <input
            type="search"
            aria-label="Search conversations"
            placeholder="Search opening questions"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              confirm(null);
            }}
          />
        </label>
        {busy && <p>Wait for the answer or stop it before switching chats.</p>}
        {error && <p role="alert">{error}</p>}
        <div className={s.list}>
          {!rows ? (
            error ? (
              <button
                onClick={() => {
                  fail("");
                  retry((n) => n + 1);
                }}
              >
                Try again
              </button>
            ) : (
              <p role="status">Loading conversations…</p>
            )
          ) : !filtered.length ? (
            <p>
              {rows.length
                ? "No matching conversations."
                : "Your conversations will appear here after Copilot answers."}
            </p>
          ) : null}
          {[true, false].map((pinned) => {
            const group = filtered.filter(
              (r) => pins.includes(r.id) === pinned,
            );
            return group.length ? (
              <section key={String(pinned)}>
                <h3>{pinned ? "Pinned" : "Recent"}</h3>
                {group.map((row) => (
                  <div
                    className={s.row}
                    key={row.id}
                    data-active={active === row.id}
                  >
                    {pending === row.id ? (
                      <div className={s.confirm}>
                        <p>
                          Delete “{row.title.slice(0, 75)}”? This cannot be
                          undone.
                        </p>
                        <button
                          disabled={working}
                          onClick={() => confirm(null)}
                        >
                          Cancel
                        </button>
                        <button
                          disabled={working || busy}
                          onClick={() => remove(row.id)}
                        >
                          Delete permanently
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          className={s.resume}
                          disabled={working || busy}
                          onClick={() => choose(row)}
                          title={row.title}
                        >
                          <MessageSquare />
                          <span>
                            <strong>{row.title}</strong>
                            <time>
                              {active === row.id ? "Open · " : ""}
                              {new Date(row.updated).toLocaleString(undefined, {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </time>
                          </span>
                          <ArrowUpRight />
                        </button>
                        <button
                          aria-label={(pinned ? "Unpin " : "Pin ") + row.title}
                          title={pinned ? "Unpin" : "Pin"}
                          aria-pressed={pinned}
                          onClick={() => toggle(row.id)}
                        >
                          <Pin />
                        </button>
                        <button
                          aria-label={"Delete " + row.title}
                          title="Delete"
                          disabled={working || busy}
                          onClick={() => confirm(row.id)}
                        >
                          <Trash2 />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </section>
            ) : null;
          })}
        </div>
      </div>
    </dialog>
  );
}
