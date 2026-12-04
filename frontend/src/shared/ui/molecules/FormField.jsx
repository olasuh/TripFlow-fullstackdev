import { useLanguage } from "../../lib/i18n/language";
import { cloneElement, isValidElement } from "react";
import { Label } from "../atoms/Label";
export function FormField({ id, label, required, helper, error, children, }) {
  const { t: tr } = useLanguage();
    // Link inline helper/error text to direct form controls for screen readers.
    // Nested controls (e.g. password+toggle wrapper) retain their own attributes.
    let field = children;
    if (isValidElement(children) && children.props.id === id) {
        const current = (children.props["aria-describedby"] ?? "").split(/\s+/).filter(Boolean);
        const linked = current.filter((value) => value !== `${id}-help` && value !== `${id}-error`);
        if (error) linked.push(`${id}-error`);
        else if (helper) linked.push(`${id}-help`);
        field = cloneElement(children, {
            "aria-describedby": linked.join(" ") || undefined,
            ...(error ? { "aria-invalid": true } : {}),
        });
    }
    return (<div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        {tr(label)}
        {required && (<span className="ml-1 text-red-600" aria-label={tr("wajib")}>
            *
          </span>)}
      </Label>
      {field}
      {helper && !error && (<p id={`${id}-help`} className="text-xs text-[var(--muted)]">
          {tr(helper)}
        </p>)}
      {error && (<p id={`${id}-error`} role="alert" className="text-sm text-red-700 dark:text-red-300">
          {tr(error)}
        </p>)}
    </div>);
}
