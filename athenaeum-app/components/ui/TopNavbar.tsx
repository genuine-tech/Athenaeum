"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Landmark,
  ArrowUpRight,
  Sparkles,
  Library,
  Moon,
  Sun,
  Menu,
  X,
  CalendarDays,
  Briefcase,
  LayoutGrid,
  User,
  Upload,
  ShieldCheck,
  ChartColumn,
  Search,
  BookOpen,
  GraduationCap,
  Ticket,
  Bell,
  Receipt,
  FileText,
  MessagesSquare,
  LogOut,
} from "lucide-react";
import { hasStaffAccess } from "@/lib/campus-access";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { profileSignInHref } from "@/lib/auth-navigation";
import s from "./navigation.module.css";
const attendance = { href: "/attendance", name: "Attendance", icon: CalendarDays };
const placements = { href: "/placement", name: "Placements", icon: Briefcase };
const hub = { href: "/erp", name: "Campus Hub", icon: LayoutGrid };
const profile = { href: "/profile", name: "My profile", icon: User };
export const campus = [attendance, placements, hub, profile];
const primary = [
  { href: "/browse", name: "Resource Vault", icon: Library },
  { href: "/chat", name: "Academic Copilot", icon: Sparkles },
  { href: "/upload", name: "Upload", icon: Upload },
];

export default function TopNavbar() {
  const path = usePathname();
  return <Navigation key={path} path={path} />;
}
const library = { href: "/erp#library", name: "Digital library", icon: BookOpen };
const shortcuts = [
  { href: "/erp#grades", name: "Grades & CGPA", icon: GraduationCap },
  { href: "/erp#hall-ticket", name: "Hall ticket", icon: Ticket },
  { href: "/erp#fees", name: "Fees & dues", icon: Receipt },
  { href: "/erp#notices", name: "Notices", icon: Bell },
];
const keywords: Record<string, string> = {
  "/browse": "search materials study notes resources",
  "/chat": "ask ai chat tutor",
  "/erp": "timetable calendar schedule classes time table",
  "/erp#grades": "marks results semester gpa",
  "/erp#library": "books catalogue catalog loans renew holds textbooks",
  "/erp#fees": "payment statement tuition",
  "/erp#hall-ticket": "exam admit card",
  "/erp#notices": "news announcements",
  "/attendance": "classes absence planner",
  "/placement": "jobs recruitment internship drives",
  "/placement?view=applications": "applied status tracker",
  "/placement?view=coach": "interview prep practice",
  "/profile": "settings account student id",
};

function Navigation({ path }: { path: string }) {
  const { user, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const focusSearch = useRef(false);
  const [busy, setBusy] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const directory = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const inCampus = path !== "/profile" && campus.some(item => item.href === path);
  const faculty = hasStaffAccess(user);
  function openDirectory(withSearch: boolean) {
    const url = new URL(window.location.href);
    const view = url.searchParams.get("view");
    const hash = url.hash.split("?")[0];
    setLocation(path === "/erp" && [library, ...shortcuts].some(item => item.href === path + hash)
      ? path + hash
      : path === "/placement" && (view === "coach" || view === "applications")
        ? path + "?view=" + view : path);
    setQuery("");
    focusSearch.current = withSearch;
    setOpen(true);
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
          !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k" ||
          document.querySelector("dialog[open]")) return;
      event.preventDefault();
      if (open) {
        search.current?.focus();
        search.current?.select();
      }
      else openDirectory(true);
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  });

  useEffect(() => {
    if (!open) return;
    const first = focusSearch.current ? search.current : directory.current?.querySelector("a");
    first?.focus({ preventScroll: true });
    if (directory.current) directory.current.scrollTop = 0;
    function outside(e: PointerEvent) {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const groups = [
    { title: "Study", links: [...primary, library] },
    { title: "Campus", links: [hub, attendance, ...shortcuts] },
    { title: "Careers", links: [
      placements,
      { href: "/placement?view=applications", name: "My applications", icon: FileText },
      { href: "/placement?view=coach", name: "Interview coach", icon: MessagesSquare },
    ] },
    { title: "Account & activity", links: [
      profile,
      { href: "/analytics", name: "Analytics", icon: ChartColumn },
      ...(faculty ? [{ href: "/moderation", name: "Moderation", icon: ShieldCheck }] : []),
    ] },
  ].map(group => ({
    ...group,
    links: group.links.filter(item => {
      const text = [group.title, item.name, keywords[item.href]].join(" ").toLowerCase();
      return terms.every(term => text.includes(term));
    }),
  })).filter(group => group.links.length);
  const count = groups.reduce((total, group) => total + group.links.length, 0);

  return (
    <header
      ref={header}
      className={s.header}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <a className={s.skip} href="#main">
        Skip to content
      </a>
      <div className={s.bar}>
        <Link className={s.brand} href="/">
          <Landmark />
          Athenaeum
        </Link>
        <nav aria-label="Main">
          {primary.map((item) => (
            <Link
              aria-current={path === item.href ? "page" : path.startsWith("/resources/") && item.href === "/browse" ? "location" : undefined}
              key={item.href}
              href={item.href}
            >
              {item.name}
            </Link>
          ))}
          <Link href="/erp" aria-current={path === "/erp" ? "page" : inCampus ? "location" : undefined}>Campus</Link>
        </nav>
        <button
          aria-label={isDark ? "Use light theme" : "Use dark theme"}
          onClick={toggleTheme}
        >
          {isDark ? <Sun /> : <Moon />}
        </button>
        {path !== "/auth" && (
          <Link aria-current={user && path === "/profile" ? "page" : undefined} className={s.login} href={user ? "/profile" : path === "/profile" ? profileSignInHref : "/auth"}>
            {user ? "Profile" : "Sign in"} <ArrowUpRight />
          </Link>
        )}
        <button
          ref={toggle}
          aria-expanded={open}
          aria-controls="directory"
          aria-label="Campus menu"
          className={s.trigger}
          aria-keyshortcuts="Control+K Meta+K"
          title="Campus menu (Ctrl or ⌘ + K)"
          onClick={() => open ? setOpen(false) : openDirectory(false)}
        >
          {open ? <X /> : <Menu />}<span>Menu</span>
        </button>
        <nav
          ref={directory}
          id="directory"
          hidden={!open}
          className={s.menu}
          aria-label="Directory"
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
            const links = Array.from(event.currentTarget.querySelectorAll("a"));
            const index = links.findIndex(link => link === event.target);
            if (event.target !== search.current && index < 0) return;
            if (event.key === "Enter" && event.target === search.current) {
              event.preventDefault();
              links[0]?.click();
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const next = event.key === "ArrowDown" ? index + 1 : index < 0 ? links.length - 1 : index - 1;
              (links[next] ?? search.current)?.focus();
            }
          }}
        >
          <div className={s.find}>
            <Search aria-hidden="true" />
            <input type="search" aria-label="Search campus pages" ref={search}
              placeholder="Find a page or service" autoComplete="off" value={query}
              onChange={event => {
                setQuery(event.target.value);
                if (directory.current) directory.current.scrollTop = 0;
              }} />
            {query ? (
              <button type="button" aria-label="Clear page search" onClick={() => {
                search.current?.focus();
                setQuery("");
              }}><X aria-hidden="true" /></button>
            ) : <kbd>Ctrl / ⌘ K</kbd>}
          </div>
          <p role="status" className={count ? "sr-only" : s.noResults}>
            {count ? `${count} ${count === 1 ? "page" : "pages"} available` :
              "No matching pages. Try “grades” or “fees”."}
          </p>
          <div className={s.groups}>
            {groups.map(({ title, links }) => (
              <div key={title} role="group" aria-label={title}>
                <p>{title}</p>
                {links.map(({ href, name, icon: Icon }) => (
                  <Link
                    aria-current={location === href ? "page" : undefined}
                    prefetch={false}
                    key={href}
                    href={href}
                    onNavigate={event => {
                      setOpen(false);
                      toggle.current?.focus({ preventScroll: true });
                      // The Hub listens to hashchange, which pushState alone does not fire.
                      if (path === "/erp" && (href === "/erp" || href.startsWith("/erp#"))) {
                        event.preventDefault();
                        if (window.location.pathname + window.location.search + window.location.hash !== href) {
                          window.history.pushState(null, "", href);
                          window.dispatchEvent(new HashChangeEvent("hashchange"));
                        }
                      }
                    }}
                  >
                    <Icon aria-hidden />
                    {name}
                  </Link>
                ))}
              </div>
            ))}
          </div>
          {user && (
            <button
              className={s.logout}
              aria-disabled={busy}
              onClick={async () => {
                if (busy) return;
                setBusy(true);
                setSignOutError(null);
                try {
                  const { error } = await signOut();
                  setSignOutError(error);
                  if (!error) {
                    setOpen(false);
                    toggle.current?.focus();
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              <LogOut aria-hidden="true" /> {busy ? "Signing out…" : "Sign out"}
            </button>
          )}
          {signOutError && <p role="alert">{signOutError}</p>}
        </nav>
      </div>
    </header>
  );
}
