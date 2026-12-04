import { useLanguage } from "../../shared/lib/i18n/language";
import { CreateTripForm } from '../../features/trip-create/ui/CreateTripForm';
export function TripCreatePage() {
  const { t: tr } = useLanguage();
    return <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
    <div><p className="text-xs font-medium uppercase tracking-widest text-[var(--muted)]">{tr("PERJALANAN BARU")}</p><h1 className="mt-2 text-[26px] font-semibold tracking-tight sm:text-3xl">{tr("Buat perjalanan")}</h1>
      <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{tr("Mulai dari sebuah rencana. Setelah dibuat, perjalanan langsung tersimpan di akunmu.")}</p>
    </div>
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-6"><CreateTripForm /></section>
  </div>;
}
