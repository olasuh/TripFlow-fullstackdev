import { forwardRef } from "react";
import { cn } from "../../lib/cn";
export const Input = forwardRef(function Input({ className, invalid, ...props }, ref) {
    return (<input ref={ref} aria-invalid={invalid || undefined} className={cn("min-h-11 w-full min-w-0 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base sm:text-sm text-[var(--text)] placeholder:text-[var(--muted)]/70 transition-colors focus:border-[var(--focus)] focus:outline-2 focus:outline-offset-1 focus:outline-[var(--focus)] disabled:opacity-50", invalid && "border-red-600", className)} {...props}/>);
});
