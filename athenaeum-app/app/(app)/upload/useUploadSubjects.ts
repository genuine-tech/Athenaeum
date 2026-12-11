import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Subject = { id: string; name: string; code: string | null };

export type UploadSubjects =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; items: Subject[]; linkedSubjectFailed: boolean };

export function useUploadSubjects(linkedSubject: string) {
  const [subjects, setSubjects] = useState<UploadSubjects>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = window.setTimeout(() => {
      controller.abort();
      setSubjects({ state: "error" });
    }, 8_000);

    async function loadSubjects() {
      try {
        const client = createClient();
        const { data, error } = await client
          .from("subjects")
          .select("id, name, code")
          .order("name")
          .abortSignal(signal);
        if (error) throw error;
        if (signal.aborted) return;

        let items: Subject[] = data ?? [];
        let linkedSubjectFailed = false;
        if (linkedSubject && !items.some(({ id }) => id === linkedSubject)) {
          // The linked subject may be beyond the Data API's result limit.
          const { data: subject, error: lookupError } = await client
            .from("subjects")
            .select("id, name, code")
            .eq("id", linkedSubject)
            .abortSignal(signal)
            .maybeSingle<Subject>();
          if (subject) items = [subject, ...items];
          linkedSubjectFailed = Boolean(lookupError);
        }

        if (!signal.aborted)
          setSubjects({ state: "ready", items, linkedSubjectFailed });
      } catch {
        if (!signal.aborted) setSubjects({ state: "error" });
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void loadSubjects();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [linkedSubject, attempt]);

  function retrySubjects() {
    setSubjects({ state: "loading" });
    setAttempt((current) => current + 1);
  }

  return { subjects, retrySubjects };
}
