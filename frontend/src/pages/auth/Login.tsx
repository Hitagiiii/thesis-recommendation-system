import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "../../components/ui";
import HuntItem from "../../components/retro/HuntItem";
import { HUNT_ITEMS } from "../../data/hunt";
import { useSkin } from "../../state/skin";

export default function Login() {
  const navigate = useNavigate();
  const { classic } = useSkin();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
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

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);

    /*
     * FAKE LOGIN
     *
     * We don't contact the backend.
     * We simply remember that the user is logged in.
     */

    setTimeout(() => {
      localStorage.setItem("paperrec_logged_in", "true");
      localStorage.setItem("paperrec_user_email", email);

      if (rememberMe) {
        localStorage.setItem("paperrec_remember_me", "true");
      } else {
        localStorage.removeItem("paperrec_remember_me");
      }

      setLoading(false);
      navigate("/repository");
    }, 500);
  }

  return (
    <>
      <div className="rounded-xl border border-[rgb(var(--gray-200))] bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink">
            Sign in
          </h1>

          <p className="mt-1.5 text-sm leading-5 text-muted">
            Access your saved references and the full repository.
          </p>
        </div>

        {error && (
          <div id="login-error" role="alert" className="status-error mb-5">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink">
              Email address
            </label>

            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={Boolean(error) && !email.includes("@")}
              aria-describedby={error ? "login-error" : undefined}
              className="ui-input h-10"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <label htmlFor="password" className="text-sm font-semibold text-ink">
                Password
              </label>

              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-accent underline-offset-2 hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                aria-describedby={error ? "login-error" : undefined}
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
          </div>

          <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-accent focus:ring-accent"
            />
            Keep me signed in on this device
          </label>

          <Button type="submit" variant="primary" fullWidth disabled={loading}>
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-gray-200" />
          <span className="text-xs font-medium text-muted">New here?</span>
          <div className="h-px flex-1 bg-gray-200" />
        </div>

        <p className="text-center text-sm text-muted">
          <Link
            to="/register"
            className="font-semibold text-accent underline-offset-2 hover:underline"
          >
            Create an account
          </Link>{" "}
          to start building your library.
        </p>
      </div>

      {classic && <HuntItem item={HUNT_ITEMS.find((item) => item.id === "hunt-coin")!} />}
    </>
  );
}
