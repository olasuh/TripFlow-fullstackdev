import { useLanguage } from "../../shared/lib/i18n/language";
import { ArrowRight, Construction, Luggage, LockKeyhole, WalletCards, UsersRound, UserRound, CalendarDays, Plus, } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "../../shared/ui/atoms/Badge";
import { buttonStyles } from "../../shared/ui/atoms/Button";
import { EmptyState } from "../../shared/ui/molecules/EmptyState";
const detail = {
    trips: {
        title: "Perjalanan",
        eyebrow: "PERJALANAN",
        description: "Daftar perjalanan aktif, mendatang, dan selesai akan ditampilkan dari data API asli.",
        icon: Luggage,
        next: "Lihat alur buat perjalanan",
        link: "/app/trips/new",
    },
    "trip-new": {
        title: "Buat perjalanan",
        eyebrow: "BUAT PERJALANAN",
        description: "Form perjalanan pribadi atau kelompok akan tersedia setelah API dan autentikasi diimplementasikan.",
        icon: Plus,
        next: "Kembali ke perjalanan",
        link: "/app/trips",
    },
    "trip-join": {
        title: "Gabung perjalanan",
        eyebrow: "KODE UNDANGAN",
        description: "Penggabungan perjalanan dengan kode undangan memerlukan sesi dan validasi server; belum aktif.",
        icon: UsersRound,
        next: "Kembali ke perjalanan",
        link: "/app/trips",
    },
    "trip-detail": {
        title: "Detail perjalanan",
        eyebrow: "DETAIL TRIP",
        description: "Ringkasan, itinerary, keuangan, dan anggota akan memuat data yang sesuai hak akses setelah integrasi API.",
        icon: CalendarDays,
        next: "Kembali ke perjalanan",
        link: "/app/trips",
    },
    finance: {
        title: "Keuangan perjalanan",
        eyebrow: "PILIH PERJALANAN",
        description: "Sesuai rancangan, kamu memilih perjalanan terlebih dahulu. Belum ada data keuangan atau perjalanan yang ditampilkan.",
        icon: WalletCards,
        next: "Lihat perjalanan",
        link: "/app/trips",
    },
    profile: {
        title: "Profil pengguna",
        eyebrow: "AKUN",
        description: "Pengelolaan profil akan tersedia pada UC-03.",
        icon: UserRound,
        next: "Kembali ke Beranda",
        link: "/app",
    },
    "admin-home": {
        title: "Dashboard Admin",
        eyebrow: "AREA ADMIN • PRATINJAU",
        description: "Sesi Admin sudah terverifikasi. Statistik akun belum tersedia sampai API Admin diimplementasikan; Admin tidak memiliki akses ke perjalanan privat.",
        icon: LockKeyhole,
        next: "Lihat struktur Akun Pengguna",
        link: "/admin/users",
    },
    "admin-users": {
        title: "Akun Pengguna",
        eyebrow: "MANAJEMEN AKUN • PRATINJAU",
        description: "Daftar pengguna akan tersedia setelah API Admin berizin siap. Hanya nama dan email yang boleh diubah.",
        icon: UsersRound,
        next: "Kembali ke dashboard Admin",
        link: "/admin",
    },
    "admin-user-detail": {
        title: "Detail akun",
        eyebrow: "DETAIL AKUN • PRATINJAU",
        description: "Detail akun pengguna tidak tersedia tanpa autentikasi Admin dan endpoint server terotorisasi.",
        icon: UserRound,
        next: "Kembali ke daftar pengguna",
        link: "/admin/users",
    },
    "admin-profile": {
        title: "Profil Admin",
        eyebrow: "AKUN ADMIN • PRATINJAU",
        description: "Profil Admin bersifat read-only.",
        icon: UserRound,
        next: "Kembali ke dashboard Admin",
        link: "/admin",
    },
};
export function PlaceholderPage({ kind }) {
  const { t: tr } = useLanguage();
    const { title, eyebrow, description, icon: Icon, next, link } = detail[kind];
    const isTrips = kind === "trips";
    return (<div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <Badge tone="warning">{tr("Belum diimplementasikan")}</Badge>
            <span className="text-xs font-semibold tracking-widest text-[var(--muted)]">
              {tr(eyebrow)}
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-[-.055em] sm:text-4xl">
            {tr(title)}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--muted)]">
            {tr(description)}
          </p>
        </div>
        {isTrips && (<div className="flex gap-2">
            <Link to="/app/trips/join" className={buttonStyles({ variant: "outline" })}>{tr("Gabung perjalanan")}</Link>
            <Link to="/app/trips/new" className={buttonStyles()}>{tr("Buat trip") + " "}<Plus size={16}/>
            </Link>
          </div>)}
      </div>
      {isTrips && (<div className="flex gap-1 border-b border-[var(--border)] pb-3 text-xs font-semibold text-[var(--muted)]">
          <span className="rounded-lg bg-[var(--surface-muted)] px-4 py-2 text-[var(--text)]">{tr("Aktif")}</span>
          <span className="px-4 py-2">{tr("Mendatang")}</span>
          <span className="px-4 py-2">{tr("Selesai")}</span>
        </div>)}
      <EmptyState icon={<Icon size={26} aria-hidden="true"/>} title={tr("Fitur ini sedang disiapkan")} description={tr("Belum ada aksi atau data sungguhan di halaman ini. Struktur navigasi sudah tersedia untuk pratinjau antarmuka, sementara fitur bisnis akan dikerjakan sesuai Kanban.")} action={<Link to={link} className={buttonStyles({ variant: "ghost" })}>
            {next} <ArrowRight size={16}/>
          </Link>}/>
      <p className="flex items-center gap-2 text-xs text-[var(--muted)]">
        <Construction size={16} aria-hidden="true"/>{" " + tr("Tidak ada perubahan atau penyimpanan data saat halaman ini dibuka.")}</p>
    </div>);
}
export function NotFoundPage() {
  const { t: tr } = useLanguage();
    return (<main className="flex min-h-screen flex-col items-center justify-center bg-[var(--canvas)] px-5 text-center">
      <p className="text-sm font-bold text-[var(--muted)]">{tr("404 — ROUTE TIDAK TERSEDIA")}</p>
      <h1 className="mt-3 text-4xl font-extrabold">{tr("Halaman tidak ditemukan.")}</h1>
      <p className="mt-4 max-w-md text-sm leading-7 text-[var(--muted)]">{tr("Periksa alamat halaman atau kembali ke TripFlow.")}</p>
      <Link to="/" className={buttonStyles({ variant: "ghost", className: "mt-8" })}>{tr("Kembali ke beranda") + " "}<ArrowRight size={16}/>
      </Link>
    </main>);
}
