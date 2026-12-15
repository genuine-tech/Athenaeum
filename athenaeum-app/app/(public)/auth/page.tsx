"use client";

import { Suspense, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight, CheckCircle2, Circle, CircleAlert, Eye, EyeOff,
  Loader2, LockKeyhole, Mail, MailCheck, UserRound,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { afterSignIn } from "@/lib/auth-navigation";
import s from "./auth.module.css";

export default function AuthPage() {
  return (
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
  );
}

type Field = "name" | "email" | "password";
type Errors = Partial<Record<Field, string>>;
const minimum = 8;

function focusAfterRender(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function AuthForm() {
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [longEnough, setLongEnough] = useState(false);
  const [caps, setCaps] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { signIn, signUp } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const destination = afterSignIn(next, params.get("subject"));

  function changeMode(create: boolean) {
    if (busy || (create === register && !confirmation)) return;
    setRegister(create);
    setVisible(false);
    setLongEnough(false);
    setCaps(false);
    setErrors({});
    setError("");
    setConfirmation("");
    const field = create && !confirmation ? "name" : "email";
    focusAfterRender(field);
  }

  function edit(field: Field) {
    if (errors[field]) setErrors(previous => ({ ...previous, [field]: undefined }));
    setError("");
  }

  function detectCaps(event: KeyboardEvent<HTMLInputElement>) {
    setCaps(event.getModifierState("CapsLock"));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("password") ?? "");
    const address = String(data.get("email") ?? "").trim();
    const fullName = String(data.get("name") ?? "").trim();
    const invalid: Errors = {};
    if (register && !fullName) invalid.name = "Enter your full name.";
    if (!address) invalid.email = "Enter your email address.";
    else if (form.querySelector<HTMLInputElement>("#email")?.validity.typeMismatch)
      invalid.email = "Enter a valid email address, such as you@college.edu.";
    if (!password) invalid.password = "Enter your password.";
    else if (register && password.length < minimum)
      invalid.password = "Use at least 8 characters.";
    setError("");
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      form.querySelector<HTMLInputElement>(`#${first}`)?.focus();
      return;
    }

    setBusy(true);
    try {
      const result = register
        ? await signUp(address, password, fullName)
        : await signIn(address, password);
      if (result.error) {
        setError(result.error);
        focusAfterRender("auth-error");
        setVisible(false);
        return;
      }
      if ("needsConfirmation" in result && result.needsConfirmation) {
        setEmail(address);
        setConfirmation(address);
        focusAfterRender("confirm-title");
        return;
      }
      router.replace(destination);
    } catch {
      setVisible(false);
      setError("We couldn’t connect. Check your connection and try again.");
      focusAfterRender("auth-error");
    } finally {
      setBusy(false);
    }
  }

  if (confirmation) {
    return (
      <section className={`${s.account} ${s.access}`} aria-labelledby="confirm-title">
        <MailCheck className={s.envelope} aria-hidden="true" />
        <h1 id="confirm-title" tabIndex={-1}>Check your email</h1>
        <p>Look for a confirmation link at <strong>{confirmation}</strong>. Open it to finish creating your account.</p>
        <p className={s.help}>Already registered? Sign in or reset your password.</p>
        <button type="button" className={s.submit} onClick={() => changeMode(false)}>
          Back to sign in <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" className={s.accountLink} onClick={() => changeMode(true)}>
          Edit email address
        </button>
      </section>
    );
  }

  return (
    <section className={`${s.account} ${s.access}`} aria-labelledby="account-title">
      <div className={s.modes} role="group" aria-label="Account access">
        <button type="button" aria-pressed={!register} disabled={busy} onClick={() => changeMode(false)}>Sign in</button>
        <button type="button" aria-pressed={register} disabled={busy} onClick={() => changeMode(true)}>Create account</button>
      </div>
      <h1 id="account-title">{register ? "Create an account" : "Welcome back"}</h1>
      <p>
        {register
          ? "You’ll start with a student account. Campus administrators assign faculty access."
          : destination === "/erp#library"
            ? "Sign in to read textbooks and manage your holds and loans."
          : destination === "/erp#fees"
            ? "Sign in to check your private fee statement."
          : destination === "/erp#hall-ticket"
            ? "Sign in to check your private exam ticket."
          : destination === "/moderation"
            ? "Sign in with your faculty account to review submissions."
          : destination === "/profile"
            ? "Sign in to return to My Profile."
            : next === "upload"
              ? "Sign in to return to Upload. You’ll need to select your file again."
              : "Sign in to access your courses and study materials."}
      </p>
      <form key={register ? "register" : "login"} onSubmit={submit} noValidate aria-busy={busy}>
        <fieldset disabled={busy} className={s.fields}>
          <legend className="sr-only">{register ? "Registration" : "Sign in"}</legend>
          {register && (
            <div>
              <label htmlFor="name">Full name</label>
              <div className={s.entry}>
                <UserRound aria-hidden="true" />
                <input id="name" name="name" autoComplete="name" required
                  maxLength={100} value={name} placeholder="Your full name"
                  onChange={event => { setName(event.target.value); edit("name"); }}
                  aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} />
              </div>
              {errors.name && <p id="name-error" className={s.error}>{errors.name}</p>}
            </div>
          )}
          <div>
            <label htmlFor="email">Email address</label>
            <div className={s.entry}>
              <Mail aria-hidden="true" />
              <input id="email" name="email" type="email"
                autoComplete="username" required placeholder="you@college.edu"
                value={email} onChange={event => { setEmail(event.target.value); edit("email"); }}
                aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} />
            </div>
            {errors.email && <p id="email-error" className={s.error}>{errors.email}</p>}
          </div>
          <div>
            <div className={s.passwordHeading}>
              <label htmlFor="password">Password</label>
              {!register && <Link href="/auth/reset" className={s.accountLink}>Forgot password?</Link>}
            </div>
            <div className={`${s.password} ${s.entry}`}>
              <LockKeyhole aria-hidden="true" />
              <input id="password" name="password" type={visible ? "text" : "password"}
                autoComplete={register ? "new-password" : "current-password"}
                minLength={register ? minimum : undefined} required
                placeholder={register ? "Choose a password" : "Enter your password"}
                onChange={event => {
                  setLongEnough(event.target.value.length >= minimum);
                  edit("password");
                }}
                onKeyUp={detectCaps} onKeyDown={detectCaps} onBlur={() => setCaps(false)}
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? "password-error" : register ? "password-hint" : undefined} />
              <button type="button" aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            </div>
            {errors.password ? <p id="password-error" className={s.error}>{errors.password}</p> : register && (
              <p id="password-hint" className={s.requirement} data-met={longEnough} role="status">
                {longEnough ? <CheckCircle2 aria-hidden="true" /> : <Circle aria-hidden="true" />}
                {longEnough ? "Minimum length met" : "At least 8 characters"}
              </p>
            )}
            {caps && <p className={s.requirement} role="status">Caps Lock is on.</p>}
          </div>
          {error && <p id="auth-error" className={s.failure} tabIndex={-1} role="alert"><CircleAlert aria-hidden="true" />{error}</p>}
          <button className={s.submit} type="submit">
            {busy ? register ? "Creating account…" : "Signing in…" : register ? "Create account" : "Sign in"}
            {busy ? <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
