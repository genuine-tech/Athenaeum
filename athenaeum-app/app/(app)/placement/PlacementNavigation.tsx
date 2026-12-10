"use client";

import type { Ref } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BriefcaseBusiness, FileText, Sparkles } from "lucide-react";
import styles from "./placement.module.css";

const placementViews = {
  drives: { label: "Drives", icon: BriefcaseBusiness },
  applications: { label: "My applications", icon: FileText },
  coach: { label: "Interview coach", icon: Sparkles },
};

type PlacementView = keyof typeof placementViews;

function readView(value: string | null): PlacementView {
  if (value === "applications" || value === "coach") return value;
  return "drives";
}

function viewHref(view: PlacementView, search: string) {
  const params = new URLSearchParams(search);
  if (view === "drives") params.delete("view");
  else params.set("view", view);
  const query = params.toString();
  return query ? `/placement?${query}` : "/placement";
}

export function usePlacementView() {
  const params = useSearchParams();
  return { activeView: readView(params.get("view")), search: params.toString() };
}

export function openPlacementView(view: PlacementView) {
  const { pathname, search, searchParams, hash } = new URL(window.location.href);
  const next = viewHref(view, search);
  if (next === pathname + search) return;

  // The App Router observes these updates without tearing down mounted views.
  if (readView(searchParams.get("view")) === view) {
    window.history.replaceState(null, "", next + hash);
  } else {
    window.history.pushState(null, "", next);
  }
}

export function PlacementNavigation({
  activeView,
  search,
  drivesRef,
}: {
  activeView: PlacementView;
  search: string;
  drivesRef: Ref<HTMLAnchorElement>;
}) {
  return (
    <nav className={styles.views} aria-label="Placement views">
      {(Object.keys(placementViews) as PlacementView[]).map((view) => {
        const { label, icon: Icon } = placementViews[view];
        return (
          <Link
            key={view}
            ref={view === "drives" ? drivesRef : undefined}
            href={viewHref(view, search)}
            prefetch={false}
            aria-current={view === activeView ? "page" : undefined}
            onNavigate={(event) => {
              event.preventDefault();
              openPlacementView(view);
            }}
          >
            <Icon aria-hidden="true" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
