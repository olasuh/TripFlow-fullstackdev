import { useLanguage } from "../../lib/i18n/language";
import { Luggage } from "lucide-react";
import { Link } from "react-router";
import { cn } from "../../lib/cn";
export function Brand({ className = "", inverse = false, }) {
  const { t: tr } = useLanguage();
    return (<Link to="/" aria-label={tr("TripFlow — halaman utama")} className={cn("tripflow-brand inline-flex shrink-0 items-center gap-2 rounded-lg font-bold tracking-[-0.045em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current", inverse ? "text-white" : "text-[var(--text)]", className)}>
      <span className={cn("tripflow-brand-mark inline-flex size-9 items-center justify-center rounded-xl", inverse ? "bg-white/15" : "bg-[var(--primary)]")}>
        <Luggage size={20} strokeWidth={2.1} aria-hidden="true" className={inverse ? "text-white" : "text-[var(--on-primary)]"}/>
      </span>
      <span className="text-xl">
        TripFlow<span className="text-[var(--muted)]">.</span>
      </span>
    </Link>);
}
