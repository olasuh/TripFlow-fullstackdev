import { useLanguage } from '../../../shared/lib/i18n/language';
import { Badge } from '../../../shared/ui/atoms/Badge';

/** Calendar status is separate from lifecycle status, which still governs mutations. */
export function TripStatusBadge({ trip, upcoming = false }) {
  const { t } = useLanguage();
  if (trip.status === 'ended') return <Badge>{t('Berakhir')}</Badge>;
  const schedule = trip.schedule_status ?? (upcoming ? 'upcoming' : 'active');
  if (schedule === 'upcoming') return <Badge>{t('Mendatang')}</Badge>;
  if (schedule === 'completed') return <Badge tone="warning">{t('Jadwal selesai')}</Badge>;
  return <Badge tone="success">{t('Aktif')}</Badge>;
}
