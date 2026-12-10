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
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { profileSignInHref } from "@/lib/auth-navigation";
import s from "./navigation.module.css";
export const campus = [
  { href: "/attendance", name: "Attendance", icon: CalendarDays },
  { href: "/placement", name: "Placements", icon: Briefcase },
  { href: "/erp", name: "ERP Hub", icon: LayoutGrid },
  { href: "/profile", name: "My profile", icon: User },
];
const primary = [
  { href: "/browse", name: "Resource Vault", icon: Library },
  { href: "/chat", name: "AI Copilot", icon: Sparkles },
  { href: "/upload", name: "Upload", icon: Upload },
];

export default function TopNavbar() {
  const path = usePathname();
  return <Navigation key={path} path={path} />;
}
function Navigation({ path }: { path: string }) {
  const { user, profile, signOut, switchRole } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const faculty = profile?.role === "faculty";
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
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
              aria-current={path === item.href ? "page" : undefined}
              key={item.href}
              href={item.href}
            >
              {item.name}
            </Link>
          ))}
          <Link href="/#campus">Campus</Link>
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
          id="directory"
          hidden={!open}
          className={s.menu}
          aria-label="Directory"
        >
          <p>Campus directory</p>
          {[
            ...primary,
            ...campus,
            { href: "/moderation", name: "Moderation", icon: ShieldCheck },
            { href: "/analytics", name: "Analytics", icon: ChartColumn },
          ].map(({ href, name, icon: Icon }) => (
            <Link
              aria-current={path === href ? "page" : undefined}
              key={href}
              href={href}
              onClick={() => setOpen(false)}
            >
              <Icon />
              {name}
            </Link>
          ))}
          {user && (
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await switchRole(faculty ? "student" : "faculty");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Switch to {faculty ? "student" : "faculty"} view
            </button>
          )}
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
