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
} from "lucide-react";
import { hasStaffAccess } from "@/lib/campus-access";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { profileSignInHref } from "@/lib/auth-navigation";
import s from "./navigation.module.css";
export const campus = [
  { href: "/attendance", name: "Attendance", icon: CalendarDays },
  { href: "/placement", name: "Placements", icon: Briefcase },
  { href: "/erp", name: "Campus Hub", icon: LayoutGrid },
  { href: "/profile", name: "My profile", icon: User },
];
const primary = [
  { href: "/browse", name: "Resource Vault", icon: Library },
  { href: "/chat", name: "Academic Copilot", icon: Sparkles },
  { href: "/upload", name: "Upload", icon: Upload },
];

export default function TopNavbar() {
  const path = usePathname();
  return <Navigation key={path} path={path} />;
}
function Navigation({ path }: { path: string }) {
  const { user, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const directory = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const inCampus = campus.some(item => item.href === path);
  const faculty = hasStaffAccess(user);
  useEffect(() => {
    if (!open) return;
    directory.current?.querySelector("a")?.focus({ preventScroll: true });
    function outside(e: PointerEvent) {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const groups = [
    { title: "Study", links: primary },
    { title: "Campus", links: campus },
    { title: "Resource activity", links: [
      { href: "/analytics", name: "Analytics", icon: ChartColumn },
      ...(faculty ? [{ href: "/moderation", name: "Moderation", icon: ShieldCheck }] : []),
    ] },
  ];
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
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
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
          <Link className={s.login} href={user ? "/profile" : path === "/profile" ? profileSignInHref : "/auth"}>
            {user ? "Profile" : "Sign in"} <ArrowUpRight />
          </Link>
        )}
        <button
          ref={toggle}
          aria-expanded={open}
          aria-controls="directory"
          aria-label="Campus menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav
          ref={directory}
          id="directory"
          hidden={!open}
          className={s.menu}
          aria-label="Directory"
        >
          <div className={s.groups}>
            {groups.map(({ title, links }) => (
              <div key={title} role="group" aria-label={title}>
                <p>{title}</p>
                {links.map(({ href, name, icon: Icon }) => (
                  <Link
                    aria-current={path === href ? "page" : undefined}
                    key={href}
                    href={href}
                    onClick={() => {
                      setOpen(false);
                      if (path === href) toggle.current?.focus();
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
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setSignOutError(null);
                try {
                  const { error } = await signOut();
                  setSignOutError(error);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Sign out
            </button>
          )}
          {signOutError && <p role="alert">{signOutError}</p>}
        </nav>
      </div>
    </header>
  );
}
