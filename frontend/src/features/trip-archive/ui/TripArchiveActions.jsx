import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EllipsisVertical, Eye, EyeOff, Trash2 } from 'lucide-react';
import { deleteEndedTrip, setTripHidden } from '../../../entities/trip/api/archive';
import { describeHttpError } from '../../../shared/api/client';
import { Button } from '../../../shared/ui/atoms/Button';
import { Modal } from '../../../shared/ui/organisms/Modal';
import './tripArchiveActions.css';

export function canManageTripArchive(trip) {
  return trip.status === 'ended' && (Boolean(trip.is_owner) || trip.trip_type === 'group');
}

export function TripArchiveActions({ trip, onChanged }) {
  const { t: tr, language } = useLanguage();
  const trigger = useRef(null), panel = useRef(null);
  const id = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const eligible = canManageTripArchive(trip);
  const menuLabel = language === 'en' ? `Manage trip ${trip.title}` : `Kelola perjalanan ${trip.title}`;
  const [action, setAction] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  // A body portal avoids clipping by the horizontal scroll track. Keep the trigger outside the card link.
  useLayoutEffect(() => {
    if (!menuOpen || !eligible || !trigger.current || !panel.current) return;
    const anchor = trigger.current.getBoundingClientRect();
    const element = panel.current;
    const margin = 8, gap = 6;
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = document.documentElement.clientHeight || window.innerHeight;
    const width = Math.min(240, Math.max(0, viewportWidth - margin * 2));
    element.style.width = `${width}px`;
    const desiredHeight = element.scrollHeight + 2;
    const below = Math.max(0, viewportHeight - anchor.bottom - gap - margin);
    const above = Math.max(0, anchor.top - gap - margin);
    const flip = below < desiredHeight && above > below;
    const height = Math.min(desiredHeight, flip ? above : below);
    element.style.maxHeight = `${height}px`;
    element.style.left = `${Math.max(margin, Math.min(anchor.right - width, viewportWidth - width - margin))}px`;
    element.style.top = `${Math.max(margin, flip ? anchor.top - gap - height : anchor.bottom + gap)}px`;
    element.style.visibility = 'visible';
    element.querySelector('button')?.focus({preventScroll:true});
  }, [menuOpen, eligible]);

  useEffect(() => {
    if (!menuOpen || !eligible) return;
    const inside = target => trigger.current?.contains(target) || panel.current?.contains(target);
    const closeMenu = (restore = false) => {
      if (restore) trigger.current?.focus({preventScroll:true});
      setMenuOpen(false);
    };
    const outside = event => { if (!inside(event.target)) closeMenu(); };
    const keydown = event => {
      if (!inside(document.activeElement)) return;
      if (event.key === 'Escape') { event.preventDefault(); closeMenu(true); }
      // Return to the trigger's natural tab order when leaving a portaled disclosure.
      if (event.key === 'Tab') {
        const buttons = Array.from(panel.current?.querySelectorAll('button') ?? []);
        if ((!event.shiftKey && document.activeElement === buttons.at(-1)) ||
            (event.shiftKey && document.activeElement === buttons[0])) {
          closeMenu(true);
        }
      }
    };
    const scroll = event => { if (!(event.target instanceof Node) || !panel.current?.contains(event.target)) closeMenu(panel.current?.contains(document.activeElement)); };
    const resize = () => closeMenu(panel.current?.contains(document.activeElement));
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', keydown);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', keydown);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', resize);
    };
  }, [menuOpen, eligible]);
  if (!eligible) return null;
  const open = next => {
    trigger.current?.focus({preventScroll:true});
    setMenuOpen(false); setError(''); setAction(next);
  };
  const close = () => { if (!pending) { setAction(null); setError(''); } };
  const title = action === 'delete' ? 'Hapus perjalanan?' : action === 'hide' ? 'Sembunyikan perjalanan?' : 'Tampilkan kembali perjalanan?';
  const label = action === 'delete' ? 'Hapus perjalanan' : action === 'hide' ? 'Sembunyikan' : 'Tampilkan kembali';
  async function confirm() {
    if (pending) return;
    setPending(true); setError('');
    try {
      if (action === 'delete') await deleteEndedTrip(trip.id);
      else await setTripHidden(trip.id, action === 'hide');
      const result = action;
      setAction(null);
      onChanged(result);
    } catch (reason) {
      setError(describeHttpError(reason, 'Tindakan gagal. Silakan coba lagi.').message);
    } finally { setPending(false); }
  }
  return <>
    <button ref={trigger} type="button" aria-label={menuLabel} title={menuLabel} aria-expanded={menuOpen} aria-controls={menuOpen ? id : undefined} onClick={() => setMenuOpen(value => !value)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-[var(--text)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]"><EllipsisVertical size={18} strokeWidth={1.75} aria-hidden="true"/></button>
    {menuOpen && createPortal(<div ref={panel} id={id} role="group" aria-label={menuLabel} className="trip-archive-popover fixed z-50 min-w-0 overflow-y-auto overscroll-contain rounded-2xl border border-[var(--border)] p-1.5 text-[var(--text)]" style={{visibility:'hidden'}}>
      {trip.trip_type === 'group' && <button type="button" className="trip-archive-choice" onClick={() => open(trip.is_hidden ? 'restore' : 'hide')}>{trip.is_hidden ? <Eye size={18} strokeWidth={1.75} aria-hidden="true"/> : <EyeOff size={18} strokeWidth={1.75} aria-hidden="true"/>}<span>{trip.is_hidden ? tr('Tampilkan kembali') : tr('Sembunyikan dari daftar saya')}</span></button>}
      {trip.is_owner && <button type="button" className="trip-archive-choice text-red-700" onClick={() => open('delete')}><Trash2 size={18} strokeWidth={1.75} aria-hidden="true"/><span>{tr("Hapus perjalanan")}</span></button>}
    </div>, document.body)}
    <Modal open={action !== null} onClose={close} title={title} description={action === 'delete'
      ? tr(`Perjalanan ${trip.title} akan hilang ${trip.trip_type === 'group' ? 'dari daftar dan akses semua anggota' : 'dari daftar dan aksesmu'}. Data tersimpan di sistem tetapi tidak dapat dipulihkan dari aplikasi. Semua tagihan harus terkonfirmasi.`)
      : action === 'hide' ? tr(`Perjalanan ${trip.title} hanya disembunyikan dari Beranda dan daftar perjalananmu. Anggota lain tidak terpengaruh; Keuangan dan kewajiban tetap tersedia. Kamu dapat menampilkannya kembali.`)
      : tr(`Perjalanan ${trip.title} akan kembali tampil di daftar Selesai dan Beranda.`)}>
      {error && <p role="alert" className="mb-4 text-sm text-red-700 dark:text-red-300">{tr(error)}</p>}
      <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
        <Button variant="ghost" disabled={pending} onClick={close}>{tr("Batal")}</Button>
        <Button variant={action === 'delete' ? 'danger' : 'primary'} loading={pending} disabled={pending} onClick={confirm}>{tr(label)}</Button>
      </div>
    </Modal>
  </>;
}
