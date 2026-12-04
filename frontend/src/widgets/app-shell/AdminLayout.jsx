import { ShellLayout } from "./ShellLayout";
import { adminNav } from "./items";
/** Protected by role-based frontend guard; server must authorize future Admin endpoints separately. */
export function AdminLayout() {
    return <ShellLayout items={adminNav} admin/>;
}
