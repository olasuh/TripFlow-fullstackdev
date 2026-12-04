import { useLanguage } from "../../lib/i18n/language";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IconButton } from "../atoms/IconButton";
export function Modal({ open, onClose, title, description, children, closeDisabled = false, layout = "center", wide = false, footer = null, }) {
  const { t: tr } = useLanguage();
    const titleId = useId();
    const descriptionId = useId();
    const dialogRef = useRef(null);
    const onCloseRef = useRef(onClose);
    const closeDisabledRef = useRef(closeDisabled);
    useEffect(() => {
        onCloseRef.current = onClose;
        closeDisabledRef.current = closeDisabled;
    }, [onClose, closeDisabled]);
    useEffect(() => {
        if (!open)
            return;
        const lastFocused = document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        const oldOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const node = dialogRef.current;
        node?.focus();
        const handleKey = (event) => {
            const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
            if (dialogs[dialogs.length - 1] !== node) return;
            if (event.key === "Escape") {
                event.preventDefault();
                if (!closeDisabledRef.current) onCloseRef.current();
                return;
            }
            if (event.key !== "Tab" || !node)
                return;
            const items = Array.from(node.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'));
            if (!items.length) {
                event.preventDefault();
                return;
            }
            const first = items[0], last = items[items.length - 1];
            if (!node.contains(document.activeElement)) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
                return;
            }
            if (event.shiftKey &&
                (document.activeElement === first || document.activeElement === node)) {
                event.preventDefault();
                last.focus();
            }
            else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener("keydown", handleKey);
        return () => {
            document.removeEventListener("keydown", handleKey);
            document.body.style.overflow = oldOverflow;
            lastFocused?.focus();
        };
    }, [open]);
    if (!open)
        return null;
    const chat = layout === "chat";
    const wideCenter = !chat && wide;
    return createPortal(<div className={chat ? "fixed inset-0 z-[100] flex justify-end" : "fixed inset-0 z-[100] flex items-center justify-center px-3 py-3 sm:px-4 sm:py-8"}>
      <div aria-hidden="true" className="coastal-modal-backdrop absolute inset-0 bg-black/60 backdrop-blur-sm" onMouseDown={closeDisabled ? undefined : onClose}/>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} tabIndex={-1} className={chat ? "coastal-modal-chat relative flex h-dvh w-full min-w-0 flex-col overflow-hidden bg-[var(--canvas)] p-4 shadow-2xl outline-none md:max-w-lg md:border-l md:border-[var(--border)]" : wideCenter ? "coastal-modal-center relative min-w-0 w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl outline-none sm:flex sm:flex-col sm:max-w-3xl sm:max-h-[calc(100dvh-4rem)] sm:overflow-hidden sm:p-5" : "coastal-modal-center relative min-w-0 w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl outline-none sm:max-h-[calc(100dvh-4rem)] sm:p-6"}>
        <div className={wideCenter ? "flex shrink-0 items-start justify-between gap-4" : "flex items-start justify-between gap-4"}>
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-bold tracking-tight">
              {tr(title)}
            </h2>
            {description && (<p id={descriptionId} className="mt-2 text-sm leading-6 text-[var(--muted)]">
                {tr(description)}
              </p>)}
          </div>
          <IconButton label={tr("Tutup dialog")} icon={<X size={19}/>} onClick={onClose} disabled={closeDisabled} className="-mr-1 -mt-1 shrink-0"/>
        </div>
        <div className={chat ? "mt-3 min-h-0 flex-1" : wideCenter ? "mt-4 min-w-0 sm:min-h-0 sm:overflow-y-auto sm:overscroll-contain sm:px-1 sm:pb-1" : "mt-6"}>{children}</div>
        {wideCenter && footer && <div className="mt-3 shrink-0 border-t border-[var(--border)] pt-3">{footer}</div>}
      </div>
    </div>, document.body);
}
