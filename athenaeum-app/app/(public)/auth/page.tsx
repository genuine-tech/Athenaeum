"use client";

import { Suspense, useState, type FormEvent } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, GraduationCap, BookOpen } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { afterSignIn } from "@/lib/auth-navigation";
import s from "./auth.module.css";

export default function AuthPage() {
  return (
    <main id="main" className={s.page}>
      <aside className={s.art} aria-hidden="true">
        <Image
          src="/athenaeum.webp"
          loading="eager"
          width={1254}
          height={1254}
          alt=""
          unoptimized
        />
        <p>The campus library</p>
        <h2>
          Knowledge, <em>shared.</em>
        </h2>
      </aside>
      <Suspense
        fallback={
          <section className={s.account}>
            <h1>Sign in</h1>
            <p role="status">Opening sign-in…</p>
          </section>
        }
      >
        <AuthForm />
      </Suspense>
    </main>
  );
}

function AuthForm() {
  const [register, setRegister] = useState(false);
  const [role, setRole] = useState<"student" | "faculty">("student");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { signIn, signUp } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const destination = afterSignIn(next, params.get("subject"));
  function changeMode(next: boolean) {
    setRegister(next);
    setVisible(false);
    setError("");
    setNotice("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    const name = String(data.get("name") ?? "").trim();
    setError("");
    setNotice("");
    if (register && !name) {
      setError("Enter your full name.");
      return;
    }
    setBusy(true);
    try {
      const result = register
        ? await signUp(email.trim(), password, name, role)
        : await signIn(email.trim(), password);
      if (result.error) {
        setError(result.error);
        return;
      }
      if ("needsConfirmation" in result && result.needsConfirmation) {
        changeMode(false);
        setNotice(
          "Your account was created. Check your email for a confirmation link, then sign in.",
        );
        return;
      }
      router.replace(destination);
    } catch {
      setError("We couldn’t connect. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={s.account} aria-labelledby="account-title">
      <p className={s.eyebrow}>Athenaeum account</p>
      <h1 id="account-title">
        {register ? "Create an account" : "Welcome back"}
      </h1>
      <p>
        {register
          ? "Join your campus library as a student or faculty member."
          : destination === "/profile"
            ? "Sign in to return to My Profile."
            : next === "upload"
              ? "Sign in to return to Upload. You’ll need to select your file again."
              : "Sign in to access your courses and study materials."}
      </p>
      <form
        key={register ? "register" : "login"}
        onSubmit={submit}
        aria-busy={busy}
      >
        <fieldset disabled={busy} className={s.fields}>
          {register && (
            <label>
              Full name
              <input
                name="name"
                autoComplete="name"
                required
                placeholder="Your full name"
              />
            </label>
          )}
          <label>
            Email address
            <input
              name="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="you@college.edu"
            />
          </label>
          <div>
            <label htmlFor="password">Password</label>
            <div className={s.password}>
              <input
                id="password"
                name="password"
                type={visible ? "text" : "password"}
                autoComplete={register ? "new-password" : "current-password"}
                minLength={register ? 6 : undefined}
                required
                placeholder={
                  register ? "At least 6 characters" : "Enter your password"
                }
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>
          {register && (
            <fieldset className={s.roles}>
              <legend>Campus role</legend>
              {(["student", "faculty"] as const).map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="role"
                    value={value}
                    checked={role === value}
                    onChange={() => setRole(value)}
                  />
                  {value === "student" ? <GraduationCap /> : <BookOpen />}
                  {value}
                </label>
              ))}
            </fieldset>
          )}
          {error && (
            <p className={s.error} role="alert">
              {error}
            </p>
          )}
          {notice && <p role="status">{notice}</p>}
          <button className={s.submit} type="submit">
            {busy
              ? register
                ? "Creating account…"
                : "Signing in…"
              : register
                ? "Create account"
                : "Sign in"}
            <ArrowRight />
          </button>
        </fieldset>
      </form>
      <p className={s.switch}>
        {register ? "Already have an account?" : "New to Athenaeum?"}{" "}
        <button disabled={busy} onClick={() => changeMode(!register)}>
          {register ? "Sign in" : "Create an account"}
        </button>
      </p>
    </section>
  );
}
