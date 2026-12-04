import { useLanguage } from "../../shared/lib/i18n/language";
import { JoinTripForm } from '../../features/trip-join/ui/JoinTripForm';
export function TripJoinPage() {
  const { t: tr } = useLanguage();
    return <div className="mx-auto max-w-2xl space-y-4 sm:space-y-5">
    <header><p className="text-xs font-medium uppercase tracking-widest text-[var(--muted)]">{tr("PERJALANAN KELOMPOK")}</p>
      <h1 className="mt-2 text-[26px] font-semibold tracking-tight sm:text-3xl">{tr("Gabung perjalanan")}</h1>
      <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{tr("Masukkan kode dari pemilik untuk bergabung sebagai anggota. Perjalanan pribadi atau yang sudah berakhir tidak menerima anggota baru.")}</p>
    </header>
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-6">
      <JoinTripForm />
    </section>
  </div>;
}
