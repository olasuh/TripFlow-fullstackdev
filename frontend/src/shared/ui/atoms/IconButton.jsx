import { useLanguage } from "../../lib/i18n/language";
import { forwardRef } from "react";
import { cn } from "../../lib/cn";
export const IconButton = forwardRef(function IconButton({ label, icon, className, important = false, type = "button", ...props }, ref) {
  const { t: tr } = useLanguage();
    return (<button ref={ref} type={type} aria-label={tr(label)} title={tr(label)} className={cn(important && "coastal-press", "inline-flex size-11 items-center justify-center rounded-xl text-[var(--text)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:opacity-40", important ? "hover:brightness-95" : "hover:bg-[var(--surface-muted)]", className)} {...props}>
      {icon}
    </button>);
});
