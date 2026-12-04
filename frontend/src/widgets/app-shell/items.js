import { LayoutDashboard, Luggage, WalletCards, UsersRound, } from "lucide-react";
export const userNav = [
    { label: "Beranda", href: "/app", icon: LayoutDashboard },
    { label: "Perjalanan", href: "/app/trips", icon: Luggage },
    { label: "Keuangan", href: "/app/finance", icon: WalletCards },
];
export const adminNav = [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "Akun Pengguna", href: "/admin/users", icon: UsersRound },
];
