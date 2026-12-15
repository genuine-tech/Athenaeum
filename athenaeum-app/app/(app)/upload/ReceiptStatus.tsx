import Link from "next/link";
import { resourceFormats } from "@/lib/resource-formats";
import { useEffect, useRef, useState } from "react";
import {
  Archive,
  CircleCheck,
  ClipboardCheck,
  Flag,
  Hourglass,
  RefreshCw,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import styles from "./feedback.module.css";

const states = {
  processing: {
    label: "Classification pending",
    description: "This receipt checks for updates automatically.",
    icon: Hourglass,
    tone: "pending",
  },
  ready: {
    label: "Ready in the vault",
    description: "The resource is available to open and share.",
    icon: CircleCheck,
    tone: "ready",
  },
  needs_review: {
    label: "Needs review",
    description:
      "This resource needs a manual review before it can appear in the vault.",
    icon: ClipboardCheck,
    tone: "pending",
  },
  pending_approval: {
    label: "Awaiting approval",
    description:
      "The resource is waiting for approval before it can appear in the vault.",
    icon: ClipboardCheck,
    tone: "pending",
  },
  flagged: {
    label: "Flagged",
    description: "The resource page has the latest details.",
    icon: Flag,
    tone: "neutral",
  },
  archived: {
    label: "Archived",
    description: "The resource was archived and can still be opened below.",
    icon: Archive,
    tone: "neutral",
  },
};

type ResourceStatus = keyof typeof states;
type CheckState = "watching" | "checking" | "paused" | "unavailable";

function readStatus(value: unknown): ResourceStatus | null {
  if (typeof value === "string" && Object.hasOwn(states, value)) {
    return value as ResourceStatus;
  }
  return null;
}

const checkInterval = 4_000;
const maxChecks = 8;

export default function ReceiptStatus({
  resourceId,
  initialStatus,
}: {
  resourceId: string;
  initialStatus?: string;
}) {
  const startingStatus = readStatus(initialStatus);
  const [status, setStatus] = useState(startingStatus);
  const [classification, setClassification] = useState<{ type: string; tags: string[] } | null>(null);
  const [checkState, setCheckState] = useState<CheckState>("watching");
  const [checkAgain, setCheckAgain] = useState(0);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (checkAgain === 0 && startingStatus && startingStatus !== "processing" && startingStatus !== "ready") return;

    const supabase = createClient();
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function check(attempt: number) {
      try {
        const { data, error } = await supabase
          .from("resources")
          .select("status, resource_type, ai_tags")
          .eq("id", resourceId)
          .abortSignal(
            AbortSignal.any([controller.signal, AbortSignal.timeout(8_000)]),
          )
          .maybeSingle();

        if (controller.signal.aborted) return;
        const latest = readStatus(data?.status);
        if (error || !data || !latest) {
          setCheckState("unavailable");
          return;
        }

        setStatus(latest);
        if (latest === "ready") {
          const tags: string[] = Array.isArray(data.ai_tags)
            ? data.ai_tags.filter((tag: unknown) => typeof tag === "string" && tag.trim())
            : [];
          setClassification({
            type: data.resource_type,
            tags: [...new Set(tags)].slice(0, 6),
          });
        }
        setCheckState("watching");
        if (latest !== "processing") return;

        if (attempt >= maxChecks) {
          setCheckState("paused");
          return;
        }
        timer = setTimeout(() => void check(attempt + 1), checkInterval);
      } catch {
        if (!controller.signal.aborted) setCheckState("unavailable");
      }
    }

    void check(1);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [resourceId, startingStatus, checkAgain]);

  const format = resourceFormats.find(([key]) => key === classification?.type);
  const current = status ? states[status] : null;
  const reviewPending = status === "needs_review" || status === "pending_approval";
  const canCheck = reviewPending ||
    (checkState !== "watching" && (!status || status === "processing"));
  const Icon = current?.icon ?? Hourglass;
  const text = current?.label ?? "Checking classification";
  let detail =
    current?.description ?? "Looking up this resource's latest status.";
  if (checkState === "checking") {
    detail = "Checking the latest status…";
  } else if (checkState === "paused") {
    detail =
      "Automatic checks have paused. Check again here or open the resource later.";
  } else if (checkState === "unavailable") {
    detail = status === "ready"
      ? "Your resource is ready. Additional details couldn’t load."
      : "We couldn't check the latest status. Your upload was saved.";
  }

  return (
    <div className={styles.classification}>
      <div className={styles.classificationMessage} role="status">
        <span
          className={styles.classificationLabel}
          data-tone={current?.tone ?? "neutral"}
          tabIndex={-1}
          ref={label}
        >
          <Icon aria-hidden="true" />
          {checkState === "unavailable" && !status
            ? "Status unavailable"
            : text}
        </span>
        <p>{detail}</p>
        {status === "ready" && classification && (format || classification.tags.length > 0) && (
          <nav aria-label="Related Vault materials" className={styles.related}>
            {format && (
              <Link href={"/browse?type=" + format[0]}>Browse {format[1].toLowerCase()}</Link>
            )}
            {classification.tags.map(tag => (
              <Link key={tag} href={"/browse?search=" + encodeURIComponent(tag)}>#{tag}</Link>
            ))}
          </nav>
        )}
      </div>
      {canCheck && (
        <button
          type="button"
          className={styles.checkAgain}
          disabled={checkState === "checking"}
          onClick={() => {
            label.current?.focus();
            setCheckState("checking");
            setCheckAgain((attempt) => attempt + 1);
          }}
        >
          <RefreshCw aria-hidden="true" /> Check again
        </button>
      )}
    </div>
  );
}
