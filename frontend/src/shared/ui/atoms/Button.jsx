import { forwardRef } from "react";
import { cn } from "../../lib/cn";
import { Spinner } from "./Spinner";
const base = "inline-flex max-w-full min-w-0 items-center justify-center gap-2 whitespace-normal break-words text-center rounded-xl font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:cursor-not-allowed disabled:opacity-45";
const variants = {
    primary: "bg-[var(--primary)] text-[var(--on-primary)] hover:opacity-85",
    secondary: "bg-[var(--surface-muted)] text-[var(--text)] hover:brightness-95 dark:hover:brightness-110",
    outline: "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-muted)]",
    ghost: "text-[var(--text)] hover:bg-[var(--surface-muted)]",
    danger: "bg-red-700 text-white hover:bg-red-800",
    dangerGhost: "text-[var(--danger-ink)] hover:bg-[var(--danger-surface)]",
    dangerSoft: "border border-[var(--danger-ink)] bg-[var(--danger-surface)] text-[var(--danger-ink)] hover:brightness-95",
};
const sizes = {
    sm: "min-h-11 px-3 text-sm",
    md: "min-h-11 px-4 text-sm",
    lg: "min-h-12 px-6 text-sm",
};
export function buttonStyles({ variant = "primary", size = "md", className, } = {}) {
    return cn(base, variant !== "ghost" && variant !== "dangerGhost" && "coastal-press", variants[variant], sizes[size], className);
}
export const Button = forwardRef(function Button({ className, variant = "primary", size = "md", loading = false, disabled, children, type = "button", ...props }, ref) {
    return (<button ref={ref} type={type} className={buttonStyles({ variant, size, className })} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
        {loading && <Spinner size="sm"/>} {children}
      </button>);
});
