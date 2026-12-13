"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { openResetLink, requestReset, savePassword } from "@/lib/supabase/recovery";
import s from "../auth.module.css";

const copy = {
  checking: ["Checking your link", "This should take a moment."],
  request: ["Forgot password?", "Enter your account email to request a password reset link."],
  expired: ["Link unavailable", "This link may have expired or already been used. Request a new one and open it in this browser."],
  sent: ["Check your email", "If an account matches that address, you’ll receive a link. Open it in this browser and use the most recent message."],
  change: ["Choose a password", "Use at least 8 characters and choose a password you haven’t used here before."],
  saved: ["Password updated", "You can now sign in with your new password."],
};

export default function ResetPage() {
  const [step, setStep] = useState<keyof typeof copy>("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const account = useRef<string | null>(null);
  const started = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const url = new URL(window.location.href);
    if (!url.search && !url.hash) {
      setStep("request");
      return;
    }
    void openResetLink().catch(() => null).then(id => {
      account.current = id;
      setStep(id ? "change" : "expired");
    });
  }, []);

  useEffect(() => {
    if (step !== "checking") heading.current?.focus();
  }, [step]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      if (step === "change" && account.current) {
        const password = String(data.get("password") ?? "");
        if (password !== data.get("confirm")) {
          setError("The passwords don’t match. Check both fields.");
          return;
        }
        const result = await savePassword(account.current, password);
        if (result === "saved" || result === "expired") setStep(result);
        else if (result === "same") setError("Choose a password different from your current one.");
        else if (result === "weak") setError("Choose a stronger password with a mix of letters, numbers and symbols.");
        else setError("We couldn’t update your password. Please try again.");
      } else if (step === "request" || step === "expired") {
        const result = await requestReset(String(data.get("email") ?? ""));
        if (result.error?.status === 429) setError("Please wait a minute before requesting another link.");
        else if (result.error) setError("We couldn’t send a link. Check the address and try again.");
        else setStep("sent");
      }
    } catch {
      setError("Check your connection and allow browser storage, then try again.");
    } finally {
      setBusy(false);
    }
  }

  const changing = step === "change";
  return (
    <section className={s.account} aria-labelledby="reset-title">
      <p className={s.eyebrow}>Account recovery</p>
      <h1 id="reset-title" ref={heading} tabIndex={-1}>{copy[step][0]}</h1>
      <p role="status">{copy[step][1]}</p>
      {(changing || step === "request" || step === "expired") && (
        <form key={step} onSubmit={submit} aria-busy={busy}>
          <fieldset disabled={busy} className={s.fields}>
            {changing ? (
              <>
                <label>New password
                  <input name="password" type="password" autoComplete="new-password" minLength={8} required />
                </label>
                <label>Confirm new password
                  <input name="confirm" type="password" autoComplete="new-password" minLength={8} required />
                </label>
              </>
            ) : (
              <label>Email address
                <input name="email" type="email" autoComplete="email" required placeholder="you@college.edu" />
              </label>
            )}
            {error && <p className={s.error} role="alert">{error}</p>}
            <button type="submit" className={s.submit}>
              {changing ? busy ? "Saving…" : "Save password" : busy ? "Sending…" : "Send reset link"}
              <ArrowRight aria-hidden="true" />
            </button>
          </fieldset>
        </form>
      )}
      {step === "sent" && (
        <p className={s.switch}>
          <button type="button" onClick={() => setStep("request")}>Use a different email</button>
        </p>
      )}
      <p className={s.switch}>
        <Link href="/auth" className={s.accountLink}><ArrowLeft aria-hidden="true" /> Back to sign in</Link>
      </p>
    </section>
  );
}
