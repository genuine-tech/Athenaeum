// A reset link can open in a second tab. Share only the PKCE verifier
// across those tabs. The recovery session must never become the app session.
export function recoveryStorage(shared: Pick<Storage, "getItem" | "setItem" | "removeItem">) {
  const memory = new Map<string, string>();
  const persistent = (key: string) => key.endsWith("-code-verifier");
  return {
    getItem(key: string) {
      return persistent(key) ? shared.getItem(key) : memory.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (persistent(key)) shared.setItem(key, value);
      else memory.set(key, value);
    },
    removeItem(key: string) {
      if (persistent(key)) shared.removeItem(key);
      else memory.delete(key);
    },
  };
}
