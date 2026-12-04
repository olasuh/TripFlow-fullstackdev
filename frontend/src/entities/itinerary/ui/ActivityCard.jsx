import { useLanguage } from "../../../shared/lib/i18n/language";
import { ArrowDown, ArrowUp, BedDouble, Camera, CarFront, CheckCircle2, Compass, MapPin, Pencil, ShoppingBag, Ticket, Trash2, TriangleAlert, UtensilsCrossed } from 'lucide-react';
import { Button } from '../../../shared/ui/atoms/Button';
import { itineraryCategory } from '../model/categories';

function formatRupiah(amount) {
  if (amount === null || amount === undefined) return null;
  // The server sends BIGINT money as string, to avoid JavaScript precision loss.
  return `Rp${BigInt(amount).toLocaleString('id-ID')}`;
}

function formatClock(time) {
  return time.slice(0, 5).replace(':', '.');
}

// Visual hints only: no new category field, API contract or permission logic.
// Unrecognized titles use a neutral travel icon.
function activityIconFor(title) {
  const text = String(title ?? '').toLowerCase();
  if (/\b(sarapan|makan|kuliner|restoran|kafe|cafe|kopi)\b/.test(text)) return UtensilsCrossed;
  if (/\b(wisata|pantai|museum|foto|taman|liburan|sightseeing)\b/.test(text)) return Camera;
  if (/\b(berangkat|pulang|transportasi|mobil|bus|kereta|pesawat|bandara)\b/.test(text)) return CarFront;
  if (/\b(hotel|penginapan|villa|istirahat|check-in|check-out)\b/.test(text)) return BedDouble;
  if (/\b(belanja|pasar|oleh-oleh|shopping)\b/.test(text)) return ShoppingBag;
  if (/\b(tiket|konser|pertunjukan|event)\b/.test(text)) return Ticket;
  return Compass;
}

export function ActivityCard({ item, canManage, canCheck, isFirst, isLast, busy, onEdit, onDelete, onMove, onCheck }) {
  const { t: tr } = useLanguage();
  const warnings = item.warnings ?? [];
  const hasEndTime = Boolean(item.end_time);
  const startLabel = formatClock(item.start_time);
  const endLabel = hasEndTime ? formatClock(item.end_time) : null;
  const completed = Boolean(item.is_completed);
  // Explicit category wins; old uncategorized activities retain their previous icon hints.
  const category = itineraryCategory(item.category);
  const ActivityIcon = item.category && item.category !== 'other'
    ? category.Icon : activityIconFor(item.title);

  return (
    <li className="grid min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2 gap-y-1.5 pb-2 last:pb-0 sm:grid-cols-[6.5rem_1.25rem_minmax(0,1fr)] sm:gap-x-3">
      {/* Keep the time rail OUTSIDE the activity card as approved in QA. */}
      <div
        role="group"
        aria-label={tr(`Waktu ${item.title}: ${startLabel}${endLabel ? ` sampai ${endLabel} WIB` : ' WIB, selesai fleksibel'}`)}
        className="col-start-2 row-start-1 min-w-0 self-start text-left sm:col-start-1 sm:row-start-1 sm:pt-5 sm:text-right"
      >
        <p className="whitespace-nowrap text-xs font-semibold tabular-nums tracking-tight text-[var(--text)] sm:text-sm">
          <time dateTime={item.start_time.slice(0, 5)}>{startLabel}</time>
          {hasEndTime && <><span aria-hidden="true">–</span><time dateTime={item.end_time.slice(0, 5)}>{endLabel}</time></>}
        </p>
        <p className="mt-1 text-[11px] leading-4 text-[var(--muted)] sm:text-xs">{hasEndTime ? 'WIB' : tr('WIB · Fleksibel')}</p>
      </div>

      <div aria-hidden="true" className="relative col-start-1 row-span-2 row-start-1 flex justify-center sm:col-start-2 sm:row-span-1 sm:row-start-1">
        {!isLast && <span className="absolute top-7 -bottom-7 w-px bg-[var(--border)]" />}
        <span className="relative z-10 mt-6 size-3 shrink-0 rounded-full border-2 border-[var(--surface)] bg-[var(--primary)] ring-1 ring-[var(--border)]" />
      </div>

      <article className="col-start-2 row-start-2 min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:col-start-3 sm:row-start-1" aria-label={tr(`Aktivitas ${item.title}`)}>
        <div className="flex min-w-0 items-start gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]" aria-hidden="true">
                <ActivityIcon size={17} strokeWidth={1.75} />
              </span>
              <h3 className={`min-w-0 break-words pt-0.5 text-base font-semibold ${completed ? 'text-[var(--muted)] line-through decoration-[var(--muted)]' : ''}`}>{item.title}</h3>
            </div>
            {item.category && item.category !== 'other' && <span className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-[var(--muted)]">{tr(category.label)}</span>}
            {completed && <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--muted)]"><CheckCircle2 size={13} strokeWidth={1.75} aria-hidden="true" />{tr("Selesai")}</span>}
            {item.location && <p className="flex min-w-0 items-start gap-2 break-words text-sm text-[var(--muted)]"><MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{item.location}</span></p>}
            {item.estimated_cost_idr !== null && item.estimated_cost_idr !== undefined && <p className="break-words text-sm font-medium">{tr("Estimasi") + " "}{formatRupiah(item.estimated_cost_idr)}</p>}
            {item.notes && <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[var(--muted)]">{item.notes}</p>}
            {warnings.map((warning, index) => <p key={index} role="status" className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300"><TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{tr(warning)}</p>)}
          </div>
          {/* Checkbox is shared by owner/member while active; ended trips show read-only status. */}
          <label className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-start justify-end pt-1 has-[:disabled]:cursor-not-allowed" title={canCheck ? (completed ? tr('Batalkan selesai') : tr('Tandai selesai')) : tr('Perjalanan berakhir: hanya-baca')}>
            <input
              type="checkbox"
              checked={completed}
              disabled={!canCheck || busy}
              onChange={(event) => onCheck(item, event.target.checked)}
              aria-label={tr(`${completed ? 'Batalkan status selesai' : 'Tandai selesai'}: ${item.title}`)}
              className="size-5 shrink-0 cursor-pointer rounded border border-[var(--border)] accent-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </label>
        </div>
        {canManage && <div className="mt-1.5 flex max-w-full flex-wrap items-center gap-1 border-t border-[var(--border)] pt-1.5 sm:justify-end" aria-label={tr(`Aksi ${item.title}`)}>
          <Button size="sm" variant="ghost" disabled={busy || isFirst} onClick={() => onMove(item, -1)} aria-label={tr(`Naikkan ${item.title}`)}><ArrowUp size={16} /></Button>
          <Button size="sm" variant="ghost" disabled={busy || isLast} onClick={() => onMove(item, 1)} aria-label={tr(`Turunkan ${item.title}`)}><ArrowDown size={16} /></Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onEdit(item)} aria-label={tr(`Ubah ${item.title}`)}><Pencil size={15} /> <span className="hidden sm:inline">{tr("Ubah")}</span></Button>
          <Button size="sm" variant="dangerGhost" disabled={busy} onClick={() => onDelete(item)} aria-label={tr(`Hapus ${item.title}`)}><Trash2 size={15} /><span className="hidden sm:inline">{tr("Hapus")}</span></Button>
        </div>}
      </article>
    </li>
  );
}
