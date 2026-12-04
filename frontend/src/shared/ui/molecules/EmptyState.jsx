import { useLanguage } from "../../lib/i18n/language";
import { Compass } from "lucide-react";
export function EmptyState({ title, description, action, icon, compact = false, }) {
  const { t: tr } = useLanguage();
    return (<section className={`flex flex-col items-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 text-center ${compact ? "py-5 sm:px-5" : "py-9 sm:px-6 sm:py-12"}`} data-density={compact ? "compact" : undefined}>
      <span className={`flex items-center justify-center bg-[var(--surface-muted)] text-[var(--text)] ${compact ? "mb-2 size-9 rounded-xl" : "mb-4 size-12 rounded-2xl"}`}>
        {icon ?? <Compass size={compact ? 19 : 24} aria-hidden="true"/>}
      </span>
      <h2 className={`${compact ? "text-base" : "text-lg"} font-semibold tracking-tight`}>{tr(title)}</h2>
      <p className={`${compact ? "mt-1 leading-5" : "mt-2 leading-6"} max-w-md text-sm text-[var(--muted)]`}>
        {tr(description)}
      </p>
      {action && <div className="mt-5 max-w-full">{action}</div>}
    </section>);
}
