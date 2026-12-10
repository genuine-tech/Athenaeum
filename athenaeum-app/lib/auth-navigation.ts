export const profileSignInHref = "/auth?next=profile";

export function afterSignIn(destination: string | null) {
  return destination === "profile" ? "/profile" : "/browse";
}
