import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { MessageCircle, UsersRound, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../../../shared/lib/i18n/language';
import { Modal } from '../../../shared/ui/organisms/Modal';
import { Button } from '../../../shared/ui/atoms/Button';
import { IconButton } from '../../../shared/ui/atoms/IconButton';
import { chatGroups } from '../api/chat';
import { TripChat } from './TripChat';

export function ChatHub() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const unreadId = useId();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [groups, setGroups] = useState([]);
  const [unread, setUnread] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (selected) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer, busy = false;
    if (open) { setLoading(true); setError(false); setGroups([]); setMore(false); }
    async function refresh() {
      if (signal.aborted || busy) return;
      clearTimeout(timer);
      busy = true;
      try {
        if (document.visibilityState === 'hidden') return;
        const result = await chatGroups(open ? page : 1, signal);
        if (signal.aborted) return;
        setUnread(result.unread_count);
        if (open) { setGroups(result.groups); setMore(result.has_more); setError(false); }
      } catch {
        if (!signal.aborted) { setUnread(0); if (open) { setGroups([]); setMore(false); setError(true); } }
      } finally {
        busy = false;
        if (!signal.aborted) { setLoading(false); timer = setTimeout(refresh, 15000); }
      }
    }
    const visible = () => { if (document.visibilityState !== 'hidden') refresh(); };
    document.addEventListener('visibilitychange', visible);
    refresh();
    return () => { controller.abort(); clearTimeout(timer); document.removeEventListener('visibilitychange', visible); };
  }, [open, page, selected, retry]);
  const show = () => { setPage(1); setOpen(true); };
  const back = () => { setSelected(null); setPage(1); setOpen(true); };
  const close = () => { setOpen(false); setSelected(null); };
  const openTrip = id => { close(); navigate(`/app/trips/${id}`); };
  return <>
    <IconButton label={t('Buka daftar chat')} onClick={show} className="relative shrink-0 rounded-full" icon={<><MessageCircle size={21} aria-hidden="true"/>{unread > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[var(--primary)] px-1 text-xs font-bold text-[var(--on-primary)]">{unread > 99 ? '99+' : unread}</span>}</>} aria-describedby={unread > 0 ? unreadId : undefined}/>
    {unread > 0 && <span id={unreadId} className="sr-only">{unread} {t('pesan belum dibaca')}</span>}
    {selected ? <TripChat key={selected.id} trip={selected} initialOpen onBack={back} onOpenTrip={openTrip}/> : <Modal open={open} layout="chat" title={t('Daftar chat perjalanan')} onClose={close}>
      <section className="flex h-full min-h-0 min-w-0 flex-col gap-3">
        <p className="text-sm text-[var(--muted)]">{t('Pilih grup perjalanan untuk membuka percakapan.')}</p>
        {loading && <p role="status" className="text-sm text-[var(--muted)]">{t('Memuat daftar chat…')}</p>}
        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{t('Gagal memuat daftar chat. Coba lagi.')}</span><Button size="sm" variant="outline" onClick={() => setRetry(value => value + 1)}>{t('Coba lagi')}</Button></div>}
        {!loading && !error && groups.length === 0 && <p className="pt-8 text-center text-sm text-[var(--muted)]">{t('Belum ada grup perjalanan.')}</p>}
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain">
          {groups.map(group => <button key={group.id} type="button" onClick={() => setSelected(group)} className="flex w-full min-w-0 items-center gap-3 rounded-xl p-3 text-left hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--surface-muted)]"><UsersRound size={20} aria-hidden="true"/></span>
            <span className="min-w-0 flex-1"><span className="block break-words font-bold">{group.title}</span><span className="block text-xs text-[var(--muted)]">{group.member_count} {t('anggota')} {group.status === 'ended' && `· ${t('Selesai')}`}</span></span>
            {group.unread_count > 0 && <span className="shrink-0 rounded-full bg-[var(--primary)] px-2 py-1 text-xs font-bold text-[var(--on-primary)]" aria-label={`${group.unread_count} ${t('pesan belum dibaca')}`}>{group.unread_count > 99 ? '99+' : group.unread_count}</span>}
          </button>)}
        </div>
        {(page > 1 || more) && !error && <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3"><IconButton label={t('Halaman sebelumnya')} icon={<ChevronLeft size={20}/>} disabled={loading || page === 1} onClick={() => setPage(value => value - 1)}/><span className="text-sm">{page}</span><IconButton label={t('Halaman berikutnya')} icon={<ChevronRight size={20}/>} disabled={loading || !more} onClick={() => setPage(value => value + 1)}/></div>}
      </section>
    </Modal>}
  </>;
}
