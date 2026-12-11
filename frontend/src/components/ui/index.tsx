import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/* ============================================================
   SHARED PRIMITIVES
   The reference-manager skin: white panels, 1px hairlines, a single
   cool-blue action color, and soft depth. The classic skin still
   paints these controls with the arcade tokens (see index.css), so
   the same primitives work in both modes.
   ============================================================ */

/* ---------- Layout ---------- */

export function PageShell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-auto flex w-full max-w-6xl flex-col gap-8 text-ink ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  icon,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Optional page glyph shown before the eyebrow. */
  icon?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
            {icon && (
              <span
                aria-hidden="true"
                className="flex h-6 w-6 items-center justify-center rounded-md border border-[rgb(var(--gray-200))] bg-surface text-muted"
              >
                {icon}
              </span>
            )}
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink sm:text-[28px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">{description}</p>
        )}
      </div>
      {action && <div className="min-w-0 lg:shrink-0">{action}</div>}
    </header>
  );
}

/* ---------- Button ----------
   primary   → the one filled action (accent)
   secondary → outlined utility
   quiet     → borderless until hover
*/

type ButtonVariant = "primary" | "secondary" | "quiet";

const BUTTON_BASE =
  "relative inline-flex items-center justify-center gap-2 rounded-md text-sm font-semibold " +
  "transition-[background-color,border-color,color,box-shadow,filter] duration-150 " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border border-accent bg-accent px-4 py-2 text-onAccent shadow-sm " +
    "enabled:hover:brightness-110 enabled:active:brightness-95",
  secondary:
    "border border-[rgb(var(--gray-300))] bg-surface px-3.5 py-2 text-ink shadow-sm " +
    "enabled:hover:border-[rgb(var(--gray-400))] enabled:hover:bg-[rgb(var(--gray-50))]",
  quiet:
    "border border-transparent bg-transparent px-3 py-2 text-ink " +
    "enabled:hover:bg-[rgb(var(--gray-100))]",
};

export function Button({
  variant = "primary",
  className = "",
  fullWidth = false,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  fullWidth?: boolean;
}) {
  return (
    <button
      disabled={disabled}
      className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    />
  );
}

/* ---------- Forms ---------- */

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;

  return <input {...rest} className={`ui-input ${className}`} />;
}

/* ---------- Empty state ---------- */

export function EmptyState({
  title,
  description,
  action,
  figure,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  /** Optional illustration (e.g. the pet figure) above the title. */
  figure?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[rgb(var(--gray-200))] bg-surface px-6 py-12 text-center shadow-sm">
      {figure && <div className="mb-4">{figure}</div>}
      <p className="text-lg font-semibold leading-snug text-ink">{title}</p>
      {description && <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
