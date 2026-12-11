import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";

import { Button } from "../../components/ui";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);

    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 800);
  }

  return (
    <div className="rounded-xl border border-[rgb(var(--gray-200))] bg-surface p-6 shadow-sm sm:p-8">
      {submitted ? (
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[rgb(232_245_238)] text-[rgb(23_122_94)]">
            <Check className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="text-xl font-bold leading-snug text-ink">
            Check your email
          </h1>

          <p className="mt-2 text-sm leading-6 text-muted">
            If an account exists for that email address, you will receive
            instructions to reset your password.
          </p>

          <Link
            to="/"
            className="mt-5 inline-flex min-h-9 items-center rounded-md border border-[rgb(var(--gray-300))] bg-surface px-4 text-sm font-semibold text-ink hover:bg-[rgb(var(--gray-50))]"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink">
              Reset your password
            </h1>

            <p className="mt-1.5 text-sm leading-6 text-muted">
              Enter your email address and we will send you a reset link.
            </p>
          </div>

          {error && (
            <div role="alert" className="status-error mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-semibold text-ink">
                Email address
              </label>

              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="ui-input h-10"
              />
            </div>

            <Button type="submit" variant="primary" fullWidth disabled={loading}>
              {loading ? "Sending…" : "Send reset instructions"}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-muted">
            Remember your password?{" "}
            <Link
              to="/"
              className="font-semibold text-accent underline-offset-2 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
