import { useState } from "react";
import { useLanguage } from "../../shared/lib/i18n/language";
import { Outlet, useLocation } from "react-router";
import { Header } from "./Header";
import { MobileNav } from "./MobileNav";
import { Sidebar } from "./Sidebar";
export function ShellLayout({ items, admin, }) {
  const { t: tr } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);
  const { pathname } = useLocation();
  // Presentation only: keep the existing shell, outlet and chat mounted.
  const floatingGlass = !admin && /^\/app\/(?:trips|finance)(?:\/|$)/i.test(pathname);
    return (<div className="workspace-shell" data-sidebar-collapsed={collapsed} data-floating-glass={floatingGlass ? "true" : undefined}>
      <a href="#main-content" className="skip-link">{tr("Langsung ke konten")}</a>
      <Sidebar items={items} collapsed={collapsed}/>
      <div className="workspace-frame">
        <Header items={items} admin={admin} collapsed={collapsed} onToggleSidebar={() => setCollapsed(value => !value)}/>
        <main id="main-content" data-wide-content={admin ? undefined : "true"} tabIndex={-1} className="mx-auto max-w-[1280px] min-w-0 px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 outline-none sm:px-6 sm:pt-6 lg:px-4 lg:pb-16">
          <Outlet />
        </main>
      </div>
      <MobileNav items={items}/>
    </div>);
}
