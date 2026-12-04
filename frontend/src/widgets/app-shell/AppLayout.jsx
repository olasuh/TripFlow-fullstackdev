import { ShellLayout } from "./ShellLayout";
import { userNav } from "./items";
/** RouteGuard enforces an active user session; travel/finance content remains placeholder-only. */
export function AppLayout() {
    return <ShellLayout items={userNav} admin={false}/>;
}
