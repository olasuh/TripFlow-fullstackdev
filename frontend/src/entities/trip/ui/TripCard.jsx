import { useLanguage } from "../../../shared/lib/i18n/language";
import { CalendarDays, MapPin, UsersRound } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '../../../shared/ui/atoms/Badge';
import { tripDate } from '../model/types';
import { TripStatusBadge } from './TripStatusBadge';
import { tripCoverImages } from './TripCoverPicker';
export function TripCard({ trip, upcoming = false, compact = false, actions = null, to, ariaLabel, extraBadge = null }) {
  const { t: tr, locale } = useLanguage();
    return (<article className="relative min-w-0 h-full" data-density={compact ? "compact" : undefined}>
      <Link to={to ?? `/app/trips/${trip.id}`} aria-label={ariaLabel ?? trip.title} className={`flex h-full min-w-0 flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] ${compact ? "p-3 sm:p-4" : "p-5 sm:p-6"}`}>
      {tripCoverImages[trip.cover_preset] && <img src={tripCoverImages[trip.cover_preset]} alt="" className="mb-3 h-28 w-full rounded-xl object-cover sm:h-36 lg:h-auto lg:aspect-[16/9]"/>}
      <div className={`flex items-start justify-between gap-3 ${actions ? "pr-11" : ""}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{trip.trip_type === 'group' ? tr('Kelompok') : tr('Pribadi')}</Badge>
          <TripStatusBadge trip={trip} upcoming={upcoming}/>{extraBadge}
        </div>
      </div>
      <h3 className={`break-words tracking-tight ${compact ? "mt-1 text-sm font-medium [overflow-wrap:anywhere] sm:text-base" : "mt-3 text-lg font-bold"}`}>
        {trip.title}
      </h3>
      <p className={`${compact ? "mt-1 text-xs sm:text-sm [overflow-wrap:anywhere]" : "mt-2 text-sm"} flex min-w-0 items-start gap-2 break-words text-[var(--muted)]`}>
        <MapPin size={16} aria-hidden="true" className="mt-0.5 shrink-0"/>
        {trip.destination || tr('Tujuan belum ditambahkan')}
      </p>
      <div className={`border-t border-[var(--border)] text-[var(--muted)] ${compact ? "mt-2 space-y-1 pt-2 text-xs sm:text-[13px] [overflow-wrap:anywhere]" : "flex-1 content-end mt-4 space-y-2 pt-4 text-sm sm:mt-6"}`}>
        <p className="flex items-center gap-2"><CalendarDays size={15} aria-hidden="true" className={compact ? "shrink-0" : undefined}/> {tripDate(trip.start_date, locale)} – {tripDate(trip.end_date, locale)}</p>
        {trip.trip_type === 'group' && <p className="flex items-center gap-2"><UsersRound size={15} aria-hidden="true" className={compact ? "shrink-0" : undefined}/> {trip.member_count}{" " + tr("anggota")}</p>}
        {trip.is_owner && <span className="inline-block font-semibold text-[var(--text)]">{tr("Kamu pemilik perjalanan")}</span>}
      </div>
      </Link>
      {actions && <div className="absolute right-1.5 top-1.5 z-10">{actions}</div>}
    </article>);
}
