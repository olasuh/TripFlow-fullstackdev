import { useLanguage } from "../../shared/lib/i18n/language";
import { ArrowRight, CalendarDays, ChevronRight, CircleHelp, Clock3, Luggage, Plus, Sparkles, } from "lucide-react";
import { Link } from "react-router";
import { useAuth } from "../../entities/session/model/AuthProvider";
import { Badge } from "../../shared/ui/atoms/Badge";
import { buttonStyles } from "../../shared/ui/atoms/Button";
import { EmptyState } from "../../shared/ui/molecules/EmptyState";
export function DashboardPreviewPage() {
  const { t: tr } = useLanguage();
    const { user } = useAuth();
    return (<div className="space-y-8 sm:space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <Badge>{tr("PRATINJAU ANTARMUKA")}</Badge>
            <span className="text-xs text-[var(--muted)]">{tr("Sesi akun terverifikasi")}</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-[-.055em] sm:text-4xl">{tr("Selamat datang,") + " "}{user?.name?.split(" ")[0] || "pengguna"}
            <span className="text-[var(--muted)]">.</span>
          </h1>
          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{tr("Ruang untuk semua rencana perjalananmu. Sesi kamu aktif. Data perjalanan belum ditampilkan karena API perjalanan belum tersedia.")}</p>
        </div>
        <Link to="/app/trips/new" className={buttonStyles()}>
          <Plus size={17}/>{" " + tr("Buat perjalanan") + " "}<ArrowRight size={16}/>
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
            {
                icon: Luggage,
                label: "Perjalanan aktif",
                desc: "Menunggu data perjalanan",
            },
            {
                icon: Clock3,
                label: "Mendatang",
                desc: "Bagian dari perjalanan aktif",
            },
            {
                icon: CalendarDays,
                label: "Perjalanan selesai",
                desc: "Riwayat yang sudah diakhiri",
            },
        ].map(({ icon: Icon, label, desc }) => (<div key={label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
            <div className="flex items-start justify-between">
              <span className="text-sm font-semibold text-[var(--muted)]">
                {tr(label)}
              </span>
              <Icon size={20} aria-hidden="true" className="text-[var(--muted)]"/>
            </div>
            <p className="mt-5 text-4xl font-bold tracking-tight">—</p>
            <p className="mt-2 text-xs text-[var(--muted)]">{tr(desc)}</p>
          </div>))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.48fr_1fr]">
        <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-6 py-5">
            <div>
              <h2 className="text-lg font-bold">{tr("Perjalananmu")}</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">{tr("Daftar perjalanan akan muncul setelah fitur tersedia")}</p>
            </div>
            <Link to="/app/trips" className="inline-flex items-center gap-1 text-xs font-bold hover:underline">{tr("Lihat halaman") + " "}<ChevronRight size={16}/>
            </Link>
          </div>
          <div className="p-5 sm:p-6">
            <EmptyState title={tr("Belum ada data yang ditampilkan")} description="Data perjalanan akan ditampilkan setelah fitur perjalanan terhubung ke API yang terotorisasi." action={<Link to="/app/trips/join" className={buttonStyles({ variant: "outline", size: "sm" })}>{tr("Lihat alur gabung perjalanan") + " "}<ArrowRight size={15}/>
                </Link>} icon={<Luggage size={25} aria-hidden="true"/>}/>
          </div>
        </section>
        <aside className="flex min-h-[380px] flex-col overflow-hidden rounded-2xl bg-[#171719] text-white">
          <div className="bg-travel-hero min-h-[160px] bg-center" role="img" aria-label="Bentang alam pegunungan berkabut"/>
          <div className="flex flex-1 flex-col p-6">
            <span className="mb-3 inline-flex items-center gap-2 text-xs text-zinc-400">
              <Sparkles size={15}/>{" " + tr("SATU TEMPAT, SEMUA RENCANA")}</span>
            <h2 className="font-editorial text-3xl leading-tight">{tr("Petualangan berikutnya dimulai di sini.")}</h2>
            <p className="mt-3 text-xs leading-6 text-zinc-300">{tr("Dari itinerary hingga biaya kelompok, semuanya punya tempat.")}</p>
            <Link to="/app/finance" className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-bold hover:underline">{tr("Jelajahi keuangan") + " "}<ArrowRight size={16}/>
            </Link>
          </div>
        </aside>
      </div>
      <div className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-5">
        <CircleHelp size={19} className="mt-0.5 shrink-0" aria-hidden="true"/>
        <p className="text-sm leading-6 text-[var(--muted)]">
          <strong className="text-[var(--text)]">{tr("Sesi akun sudah aktif.")}</strong>{" "}{tr("Statistik, perjalanan, dan pengeluaran belum ditampilkan karena API fitur bisnis tersebut belum tersedia.")}</p>
      </div>
    </div>);
}
