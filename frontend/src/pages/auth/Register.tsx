import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "../../components/ui";

export default function Register() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!acceptedTerms) {
      setError("Please accept the terms and conditions.");
      return;
    }

    setLoading(true);

    /*
     * FAKE REGISTRATION
     *
     * Nothing is written to the backend/database.
     * We simply treat the newly registered user as logged in.
     */

    setTimeout(() => {
      localStorage.setItem("paperrec_logged_in", "true");
      localStorage.setItem("paperrec_user_email", email);
      localStorage.setItem("paperrec_user_name", name);

      setLoading(false);
      navigate("/repository");
    }, 500);
  }

  return (
    <div className="rounded-xl border border-[rgb(var(--gray-200))] bg-surface p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink">
          Create your account
        </h1>

        <p className="mt-1.5 text-sm leading-5 text-muted">
          Save references and keep your recommendations in one place.
        </p>
      </div>

      {error && (
        <div role="alert" className="status-error mb-5">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-semibold text-ink">
            Full name
          </label>

          <input
            id="name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Juan Dela Cruz"
            autoComplete="name"
            className="ui-input h-10"
          />
        </div>

        <div>
          <label htmlFor="register-email" className="mb-1.5 block text-sm font-semibold text-ink">
            Email address
          </label>

          <input
            id="register-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="ui-input h-10"
          />
        </div>

        <div>
          <label htmlFor="register-password" className="mb-1.5 block text-sm font-semibold text-ink">
            Password
          </label>

          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              aria-describedby="password-hint"
              className="ui-input h-10 pr-16"
            />

            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1/2 h-7 -translate-y-1/2 rounded px-2 text-xs font-semibold text-accent hover:bg-accentSoft"
            >
              {showPassword ? "Hide" : "Show"}
              <span className="sr-only"> password</span>
            </button>
          </div>

          <p id="password-hint" className="mt-1.5 text-xs text-muted">
            Use at least 8 characters.
          </p>
        </div>

        <div>
          <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-semibold text-ink">
            Confirm password
          </label>

          <div className="relative">
            <input
              id="confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              className="ui-input h-10 pr-16"
            />

            <button
              type="button"
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              aria-pressed={showConfirmPassword}
              className="absolute right-1.5 top-1/2 h-7 -translate-y-1/2 rounded px-2 text-xs font-semibold text-accent hover:bg-accentSoft"
            >
              {showConfirmPassword ? "Hide" : "Show"}
              <span className="sr-only"> password</span>
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 py-1 text-xs leading-5 text-muted">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(event) => setAcceptedTerms(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300"
          />

          <span>
            I agree to the terms and conditions and acknowledge the Re:Search
            privacy policy.
          </span>
        </label>

        <Button type="submit" variant="primary" fullWidth disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link
          to="/"
          className="font-semibold text-accent underline-offset-2 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
