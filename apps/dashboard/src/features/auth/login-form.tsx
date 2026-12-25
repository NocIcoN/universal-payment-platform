"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input, PasswordInput } from "@/components/ui/field";
import { ApiError } from "@/lib/api/errors";
import { homePathForRole, sanitizeNextPath } from "@/lib/auth/access";
import { useSession } from "@/lib/session/session-provider";
import { validateEmail } from "@/lib/validation";

export function loginErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Sign-in failed. Try again.";

  switch (error.kind) {
    case "unauthorized":
      return "Email or password is incorrect.";
    case "rate_limited":
      return "Too many sign-in attempts. Wait a few minutes before trying again.";
    case "unavailable":
      return "Sign-in is temporarily unavailable. Try again shortly.";
    case "network":
      return "Could not reach the server. Check your connection and try again.";
    case "forbidden":
      return "The server refused this sign-in request. Contact the platform administrator.";
    case "validation":
      return "Check the email and password format and try again.";
    default:
      return "Sign-in failed. Try again.";
  }
}

export function LoginForm() {
  const { state, signIn } = useSession();
  const router = useRouter();
  const search = useSearchParams();
  const next = sanitizeNextPath(search.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  // A visitor who already has a valid session goes straight to their workspace.
  useEffect(() => {
    if (state.status === "authenticated") {
      router.replace(next ?? homePathForRole(state.user.role));
    }
  }, [state, next, router]);

  useEffect(() => {
    if (formError) alertRef.current?.focus();
  }, [formError]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const nextEmailError = validateEmail(email);
    const nextPasswordError = password ? null : "Enter your password.";
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setFormError(null);

    if (nextEmailError) return emailRef.current?.focus();
    if (nextPasswordError) return passwordRef.current?.focus();

    setSubmitting(true);
    try {
      await signIn(email, password);
      // Navigation happens in the effect above once the session is set.
    } catch (error) {
      setPassword("");
      setFormError(loginErrorMessage(error));
      setSubmitting(false);
    }
  }

  const notice =
    state.status === "unauthenticated" && state.reason === "expired"
      ? "Your session ended. Sign in again to continue."
      : state.status === "unauthenticated" && state.reason === "signout-incomplete"
        ? "Sign-out could not be completed because the server did not confirm it, so your session may still be active on this device. Reload this page to return to it, then sign out again."
        : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="form-grid" aria-label="Sign in">
      {notice ? <Alert tone="info">{notice}</Alert> : null}
      {formError ? (
        <Alert tone="danger" alertRef={alertRef}>
          {formError}
        </Alert>
      ) : null}

      <Field label="Email" error={emailError} required>
        {(control) => (
          <Input
            {...control}
            ref={emailRef}
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
          />
        )}
      </Field>

      <Field label="Password" error={passwordError} required>
        {(control) => (
          <PasswordInput
            {...control}
            ref={passwordRef}
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
          />
        )}
      </Field>

      <Button type="submit" variant="primary" loading={submitting}>
        {submitting ? "Signing in" : "Sign in"}
      </Button>
    </form>
  );
}
