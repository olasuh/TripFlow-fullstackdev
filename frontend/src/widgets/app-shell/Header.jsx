import { useLanguage, LanguageSwitch, MobileLanguageSwitch } from "../../shared/lib/i18n/language";
import { CircleUserRound, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Link, useLocation } from "react-router";
import { ChatHub } from "../../features/trip-chat/ui/ChatHub";
import { Brand } from "../../shared/ui/atoms/Brand";
import { useAuth } from "../../entities/session/model/AuthProvider";
export function Header({ items, admin, collapsed = false, onToggleSidebar }) {
  const { t: tr } = useLanguage();
    const location = useLocation();
    const { user } = useAuth();
    const active = items
        .filter((item) => location.pathname === item.href ||
        location.pathname.startsWith(item.href + "/"))
        .sort((a, b) => b.href.length - a.href.length)[0];
    const label = location.pathname.endsWith("/profile")
        ? "Profil"
        : (active?.label ?? "TripFlow");
    const primaryPage = !admin && ["/app", "/app/trips", "/app/finance"].includes(location.pathname.replace(/\/$/, ""));
    return (<header className="workspace-header sticky z-30 flex items-center justify-between gap-2">
      <div className={primaryPage ? "flex min-w-0 items-center gap-1.5 sm:gap-3" : "flex min-w-0 items-center gap-3"}>
        <div className="lg:hidden shrink-0">
          <Brand className={"workspace-brand " + (admin ? (primaryPage ? "[&>span:last-child]:hidden" : "max-[339px]:[&>span:last-child]:hidden") : "")}/>
        </div>
        {onToggleSidebar && <button type="button" aria-controls="workspace-sidebar" aria-expanded={!collapsed}
          aria-label={tr(collapsed ? "Perluas sidebar" : "Ciutkan sidebar")} title={tr(collapsed ? "Perluas sidebar" : "Ciutkan sidebar")}
          onClick={onToggleSidebar} className="hidden size-11 shrink-0 items-center justify-center rounded-xl text-[var(--muted)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] lg:inline-flex">
          {collapsed ? <PanelLeftOpen size={20} aria-hidden="true"/> : <PanelLeftClose size={20} aria-hidden="true"/>}
        </button>}
        {primaryPage ? (
          <h1 className={admin ? "min-w-0 break-words text-base font-bold leading-tight tracking-tight sm:text-lg lg:text-xl" : (location.pathname.replace(/\/$/, "") === "/app" ? "sr-only lg:not-sr-only" : "hidden lg:block") + " min-w-0 break-words text-base font-bold leading-tight tracking-tight lg:text-xl"}>{tr(label)}</h1>
        ) : (
          <div className="hidden lg:block">
            {admin && <p className="text-[11px] font-medium uppercase tracking-[.10em] text-[var(--muted)]">{tr("Ruang Admin")}</p>}
            <p className="text-sm font-editorial font-normal tracking-[-0.025em]">{tr(label)}</p>
          </div>
        )}
      </div>
      <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-2">
            {admin ? <LanguageSwitch /> : <><div className="lg:hidden"><MobileLanguageSwitch /></div><div className="hidden lg:block"><LanguageSwitch /></div></>}
        {!admin && user?.id && <ChatHub key={user.id}/>}
        <span className="hidden max-w-[8rem] truncate rounded-full px-3 py-1.5 text-[11px] font-medium text-[var(--muted)] md:inline-block">
          {user?.name}
        </span>
        <Link to={admin ? "/admin/profile" : "/app/profile"} aria-label={tr("Buka halaman profil")} title={tr("Profil")} className="flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]">
          <CircleUserRound size={21} aria-hidden="true"/>
        </Link>
      </div>
    </header>);
}
