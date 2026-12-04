import { useLanguage } from "../../shared/lib/i18n/language";
import { NavLink } from "react-router";
import { cn } from "../../shared/lib/cn";
export function MobileNav({ items }) {
  const { t: tr } = useLanguage();
    return (<nav aria-label={tr("Navigasi utama mobile")} className="workspace-dock fixed z-40 flex items-center justify-around lg:hidden">
      {items.map(({ href, label, icon: Icon }) => (<NavLink key={href} to={href} end={href === "/app" || href === "/admin"} className={({ isActive }) => cn("flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-medium focus-visible:outline-2 focus-visible:outline-[var(--focus)]", isActive ? "text-[var(--text)]" : "text-[var(--muted)]")}>
          {({ isActive }) => (<>
              <span className={cn("rounded-full px-3 py-1", isActive && "bg-[var(--surface-muted)]")}>
                <Icon aria-hidden="true" size={20} strokeWidth={isActive ? 1.9 : 1.75}/>
              </span>
              {tr(label)}
            </>)}
        </NavLink>))}
    </nav>);
}
