import { useLanguage } from "../../shared/lib/i18n/language";
import { NavLink } from "react-router";
import { cn } from "../../shared/lib/cn";
import { Brand } from "../../shared/ui/atoms/Brand";
import { LogoutButton } from "../../features/auth/ui/LogoutButton";
export function Sidebar({ items, collapsed = false }) {
  const { t: tr } = useLanguage();
    return (<aside id="workspace-sidebar" className={cn("workspace-sidebar fixed hidden flex-col overflow-y-auto p-3 lg:flex", collapsed && "items-stretch")}>
      <Brand className={cn("workspace-brand mb-7", collapsed ? "workspace-brand--compact justify-center" : "px-2")}/>
      <div className={cn("px-2 pb-3 text-xs font-medium uppercase tracking-[.10em] text-[var(--muted)]", collapsed && "sr-only")}>{tr("Menu utama")}</div>
      <nav aria-label={tr("Navigasi utama")} className="flex flex-col gap-1">
        {items.map(({ href, label, icon: Icon }) => (<NavLink key={href} to={href} end={href === "/app" || href === "/admin"} aria-label={tr(label)} title={collapsed ? tr(label) : undefined} className={({ isActive }) => cn("flex min-h-11 items-center gap-3 rounded-xl text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--focus)]", collapsed ? "justify-center px-0" : "px-3", isActive
                ? "text-[var(--text)]"
                : "text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]")}>
            <Icon aria-hidden="true" size={20} strokeWidth={1.75} className="shrink-0"/>
            <span className={collapsed ? "sr-only" : "min-w-0"}>{tr(label)}</span>
          </NavLink>))}
      </nav>
      <div className="mt-auto shrink-0 border-t border-[var(--border)] pt-4">
        <LogoutButton compact={collapsed} appearance="sidebar" />
      </div>
    </aside>);
}
