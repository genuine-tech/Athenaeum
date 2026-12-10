import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { ArrowDown } from "lucide-react";
import styles from "./attendance.module.css";

export const plannerId = "attendance-planner";
export const historyId = "attendance-history";

function focusAttendanceSection(id: string) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: "start" });
}

export function useAttendanceAnchor(id: string) {
  useEffect(() => {
    if (window.location.hash === `#${id}`) focusAttendanceSection(id);
  }, [id]);
}

export default function AttendanceJumpLink({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const href = `#${id}`;

  return (
    <Link
      className={styles.jumpLink}
      href={href}
      prefetch={false}
      onNavigate={(event) => {
        event.preventDefault();
        if (window.location.hash !== href)
          window.history.pushState(null, "", href);
        focusAttendanceSection(id);
      }}
    >
      <ArrowDown aria-hidden="true" /> {children}
    </Link>
  );
}
