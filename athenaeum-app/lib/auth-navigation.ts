import { uploadSubjectId } from "./upload-subject";

export const profileSignInHref = "/auth?next=profile";

export function uploadSignInHref(subject: string) {
  const id = uploadSubjectId(subject);
  return id ? `/auth?next=upload&subject=${id}` : "/auth?next=upload";
}

export function afterSignIn(destination: string | null, subject: string | null = null) {
  if (destination === "library") return "/erp#library";
  if (destination === "fees") return "/erp#fees";
  if (destination === "hall-ticket") return "/erp#hall-ticket";
  if (destination === "moderation") return "/moderation";
  if (destination === "profile") return "/profile";
  if (destination === "upload") {
    const id = uploadSubjectId(subject);
    return id ? `/upload?subject=${id}` : "/upload";
  }
  return "/browse";
}
