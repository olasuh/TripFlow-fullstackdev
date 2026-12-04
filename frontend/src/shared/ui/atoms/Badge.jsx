import { cn } from "../../lib/cn";
const tones = {
    neutral: "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)]",
    success: "border-[var(--success-ink)]/20 bg-[var(--success-surface)] text-[var(--success-ink)]",
    warning: "border-[var(--warning-ink)]/20 bg-[var(--warning-surface)] text-[var(--warning-ink)]",
    danger: "border-[var(--danger-ink)]/20 bg-[var(--danger-surface)] text-[var(--danger-ink)]",
};
export function Badge({ tone = "neutral", className, ...props }) {
    return (<span className={cn("inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-xs font-semibold leading-4", tones[tone], className)} {...props}/>);
}
