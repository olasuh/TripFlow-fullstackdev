import { useLanguage } from "../../lib/i18n/language";
import { useEffect } from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import { IconButton } from "../atoms/IconButton";
/** Reusable presentational toast; the provider controls its lifetime and stacking. */
export function Toast({ item, dismiss, }) {
  const { t: tr } = useLanguage();
    useEffect(() => {
        const timer = window.setTimeout(() => dismiss(item.id), 5000);
        return () => window.clearTimeout(timer);
    }, [item.id, dismiss]);
    const Icon = item.tone === "success"
        ? CheckCircle2
        : item.tone === "error"
            ? AlertCircle
            : Info;
    return (<div role={item.tone === "error" ? "alert" : "status"} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xl">
      <Icon size={19} className={`mt-0.5 shrink-0 ${item.tone === "success" ? "text-emerald-700 dark:text-emerald-300" : item.tone === "error" ? "text-red-700 dark:text-red-300" : "text-[var(--muted)]"}`} aria-hidden="true"/>
      <p className="min-w-0 flex-1 break-words text-sm leading-6">{tr(item.message)}</p>
      <IconButton label={tr("Tutup notifikasi")} icon={<X size={16}/>} onClick={() => dismiss(item.id)} className="shrink-0"/>
    </div>);
}
