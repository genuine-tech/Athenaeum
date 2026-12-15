import { ArrowLeft, LibraryBig } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import styles from "./library.module.css";

function subscribe(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

function readCourse() {
  const prefix = "#library?";
  const hash = window.location.hash;
  if (!hash.startsWith(prefix)) return "";
  return new URLSearchParams(hash.slice(prefix.length)).get("course")?.trim() ?? "";
}

export function useLibraryCourse() {
  return useSyncExternalStore(subscribe, readCourse, () => "");
}

export function matchesCourse(code: string | null | undefined, course: string) {
  return !course || code?.trim().toLowerCase() === course.toLowerCase();
}

export default function CourseShelf({ course, titles, available, onShowAll }: {
  course: string;
  titles: number;
  onShowAll?: () => void;
  available: number;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!course) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [course]);

  if (!course) return null;

  return (
    <div className={styles.course}>
      <div>
        <h3 ref={heading} tabIndex={-1}>
          <LibraryBig aria-hidden="true" /> Books for {course}
        </h3>
        <p>{titles
          ? `${titles} ${titles === 1 ? "title" : "titles"} · ${available} print ${available === 1 ? "copy" : "copies"} available`
          : "No titles are linked to this course yet. Try the full catalogue."}</p>
      </div>
      <div className={styles.courseLinks}>
        <a href="#timetable"><ArrowLeft aria-hidden="true" /> Timetable</a>
        <a href="#library" onClick={onShowAll}>All books</a>
      </div>
    </div>
  );
}
