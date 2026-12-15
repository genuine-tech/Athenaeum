import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  GraduationCap,
  Library,
  Receipt,
  Ticket,
} from "lucide-react";
import { useSyncExternalStore, type ReactNode, type Ref } from "react";
import styles from "./campus.module.css";

const sections = {
  timetable: { label: "Timetable", icon: CalendarDays },
  grades: { label: "Grades & CGPA", icon: GraduationCap },
  "hall-ticket": { label: "Hall ticket", icon: Ticket },
  library: { label: "Digital library", icon: Library },
  fees: { label: "Fees & dues", icon: Receipt },
  notices: { label: "Notices", icon: Bell },
};

type Section = keyof typeof sections;

function subscribeToFragment(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

function currentSection(): Section {
  const fragment = window.location.hash.slice(1);
  if (fragment.startsWith("library?")) return "library";
  return Object.hasOwn(sections, fragment)
    ? (fragment as Section)
    : "timetable";
}

function defaultSection(): Section {
  return "timetable";
}

export function useCampusSection() {
  return useSyncExternalStore(
    subscribeToFragment,
    currentSection,
    defaultSection,
  );
}

function CampusHeader({ isDemo }: { isDemo: boolean }) {
  return (
    <header className={styles.masthead}>
      <div>
        <h1>
          Campus <em>hub</em>
        </h1>
        <p>{isDemo ? "Explore university services using sample campus records." : "Your timetable, published results and campus announcements."}</p>
      </div>
      <nav className={styles.related} aria-label="Related campus tools">
        <Link href="/attendance">
          <CalendarCheck aria-hidden="true" />
          Attendance
          <ArrowUpRight aria-hidden="true" />
        </Link>
        <Link href="/placement">
          <Briefcase aria-hidden="true" />
          Placements
          <ArrowUpRight aria-hidden="true" />
        </Link>
      </nav>
    </header>
  );
}

function CampusNavigation({
  isDemo,
  active,
  noticeCount,
}: {
  active: Section;
  noticeCount?: number;
  isDemo: boolean;
}) {
  return (
    <nav aria-label="Campus Hub sections" className={styles.navigation}>
      <ul>
        {(Object.keys(sections) as Section[]).map((section) => {
          const { label, icon: Icon } = sections[section];
          return (
            <li key={section}>
              <Link
                href={`#${section}`}
                prefetch={false}
                onNavigate={(event) => {
                  event.preventDefault();
                  const next = `#${section}`;
                  if (window.location.hash === next) return;

                  // Keep the App Router's history state for Back from another page.
                  window.history.pushState(null, "", next);
                  window.dispatchEvent(new HashChangeEvent("hashchange"));
                }}
                aria-current={active === section ? "location" : undefined}
              >
                <Icon aria-hidden="true" />
                <span>{!isDemo && section === "grades" ? "Course results" : label}</span>
                {section === "notices" && noticeCount !== undefined && (
                  <span className={styles.count} aria-hidden="true">
                    {noticeCount}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function CampusWorkspace({
  isDemo,
  active,
  noticeCount,
  headingRef,
  children,
}: {
  active: Section;
  noticeCount?: number;
  isDemo: boolean;
  headingRef: Ref<HTMLHeadingElement>;
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <CampusHeader isDemo={isDemo} />
      <div className={styles.layout}>
        <CampusNavigation isDemo={isDemo} active={active} noticeCount={noticeCount} />
        <section
          aria-labelledby="campus-section-heading"
          className={styles.content}
        >
          <h2 id="campus-section-heading" ref={headingRef} tabIndex={-1}>
            {!isDemo && active === "grades" ? "Course results" : sections[active].label}
          </h2>
          {children}
        </section>
      </div>
    </div>
  );
}
