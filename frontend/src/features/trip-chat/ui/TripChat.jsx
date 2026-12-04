import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import { useLanguage } from '../../../shared/lib/i18n/language';
import { Modal } from '../../../shared/ui/organisms/Modal';
import { Button } from '../../../shared/ui/atoms/Button';
import { IconButton } from '../../../shared/ui/atoms/IconButton';
import { chatStatus, chatMessages, sendChatMessage, markChatRead } from '../api/chat';

export function mergeChatMessages(previous, incoming) {
  const byId = new Map(previous.map(message => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
function clientId() {
  // getRandomValues is also available on local HTTP devices.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}
const blocked = reason => [401, 403, 404].includes(reason?.response?.status);

export function TripChat({ trip, initialOpen = false, onBack, onOpenTrip }) {
  const { t, locale } = useLanguage();
  const id = trip.id;
  const [open, setOpen] = useState(initialOpen);
  const [unread, setUnread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [older, setOlder] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [canSend, setCanSend] = useState(trip.status === 'active');
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [retry, setRetry] = useState(0);
  const [ready, setReady] = useState(false);
  const viewport = useRef(null);
  const cursor = useRef(null);
  const readThrough = useRef(0);
  const nearBottom = useRef(true);
  const wantScroll = useRef(false);
  const olderController = useRef(null);
  const sendController = useRef(null);
  const pending = useRef(null);
  const sendingLock = useRef(false);
  const refresh = useRef(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; olderController.current?.abort(); sendController.current?.abort(); };
  }, []);
  useEffect(() => { if (trip.status !== 'active') setCanSend(false); }, [trip.status]);
  useEffect(() => {
    let timer;
    let busy = false;
    const controller = new AbortController();
    const { signal } = controller;
    if (open) {
      cursor.current = null;
      readThrough.current = 0;
      nearBottom.current = true;
      wantScroll.current = true;
      setMessages([]);
      setOlder(false);
      setLoadingOlder(false);
      setLoading(true);
      setReady(false);
      setError('');
    }
    async function tick() {
      if (signal.aborted || busy) return;
      clearTimeout(timer);
      busy = true;
      let nextDelay = open ? 5000 : 10000;
      try {
        if (document.visibilityState === 'hidden') return;
        if (!open) {
          const status = await chatStatus(id, signal);
          if (signal.aborted) return;
          setUnread(status.unread_count);
          setCanSend(status.can_send);
          return;
        }
        const initial = cursor.current === null;
        const page = await chatMessages(id, initial ? {} : { after: cursor.current }, signal);
        if (signal.aborted) return;
        if (initial) setOlder(page.has_older);
        if (initial || page.messages.length) {
          wantScroll.current = nearBottom.current;
          setMessages(previous => mergeChatMessages(initial ? [] : previous, page.messages));
          cursor.current = page.messages.at(-1)?.id ?? cursor.current ?? 0;
        }
        setUnread(page.unread_count);
        setCanSend(page.can_send);
        setReady(true);
        setError('');
        // Do not acknowledge later messages while reading older history or a hidden tab.
        if (!page.has_more && nearBottom.current && cursor.current > readThrough.current && document.visibilityState !== 'hidden') {
          const last = cursor.current;
          if (page.unread_count > 0) {
            const result = await markChatRead(id, last, signal);
            if (signal.aborted) return;
            setUnread(result.unread_count);
          }
          readThrough.current = last;
        }
        if (page.has_more) nextDelay = 0;
      } catch (reason) {
        if (!signal.aborted) {
          if (blocked(reason)) {
            setMessages([]); setReady(false); setUnread(null); setCanSend(false);
            setError('Chat tidak tersedia untuk akun ini.');
          } else if (open) setError('Gagal memuat chat. Coba lagi.');
        }
      } finally {
        busy = false;
        if (!signal.aborted) { setLoading(false); timer = setTimeout(tick, nextDelay); }
      }
    }
    refresh.current = tick;
    const visible = () => { if (document.visibilityState !== 'hidden') tick(); };
    document.addEventListener('visibilitychange', visible);
    tick();
    return () => {
      controller.abort(); clearTimeout(timer); refresh.current = null;
      olderController.current?.abort();
      document.removeEventListener('visibilitychange', visible);
    };
  }, [id, open, retry]);

  useEffect(() => {
    if (wantScroll.current && viewport.current) {
      viewport.current.scrollTop = viewport.current.scrollHeight;
      wantScroll.current = false;
    }
  }, [messages, open]);

  async function loadOlder() {
    if (!older || loadingOlder || !messages.length) return;
    const controller = new AbortController();
    olderController.current = controller;
    setLoadingOlder(true);
    try {
      const page = await chatMessages(id, { before: messages[0].id }, controller.signal);
      if (controller.signal.aborted) return;
      const node = viewport.current;
      const height = node?.scrollHeight ?? 0;
      const top = node?.scrollTop ?? 0;
      wantScroll.current = false;
      setMessages(previous => mergeChatMessages(previous, page.messages));
      setOlder(page.has_older);
      requestAnimationFrame(() => { if (!controller.signal.aborted && node) node.scrollTop = top + node.scrollHeight - height; });
    } catch (reason) {
      if (!controller.signal.aborted) {
        if (blocked(reason)) { setMessages([]); setReady(false); setCanSend(false); }
        setError('Gagal memuat chat. Coba lagi.');
      }
    } finally { if (!controller.signal.aborted) setLoadingOlder(false); }
  }

  async function send(event) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || body.length > 2000 || !canSend || !ready || sendingLock.current) return;
    sendingLock.current = true;
    setSending(true); setSendError('');
    const controller = new AbortController();
    sendController.current = controller;
    try {
      if (pending.current?.body !== body) pending.current = { body, client_id: clientId() };
      const message = await sendChatMessage(id, pending.current, controller.signal);
      if (controller.signal.aborted) return;
      pending.current = null;
      setDraft('');
      nearBottom.current = true;
      wantScroll.current = true;
      setMessages(previous => mergeChatMessages(previous, [message]));
      // Do not advance the polling cursor from POST: intervening messages may exist.
      refresh.current?.();
    } catch (reason) {
      if (controller.signal.aborted) return;
      if (blocked(reason)) { setMessages([]); setReady(false); setCanSend(false); }
      if (reason?.response?.status === 409) refresh.current?.();
      setSendError('Pesan belum dapat dikonfirmasi. Coba kirim lagi.');
    } finally {
      sendingLock.current = false;
      if (alive.current) setSending(false);
    }
  }
  const atEnd = event => {
    const node = event.currentTarget;
    nearBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight < 70;
  };
  const date = value => new Intl.DateTimeFormat(locale, { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short', hour12: false }).format(new Date(value));
  const readable = trip.status === 'active' && canSend;
  const close = () => onBack ? onBack() : setOpen(false);
  const openTrip = () => {
    if (sendingLock.current || !onOpenTrip) return;
    // This is an explicit navigation, not the normal Back to chat list action.
    setOpen(false);
    onOpenTrip(id);
  };
  return <>
    {!initialOpen && <><IconButton label={t('Buka grup chat')} className="relative shrink-0" onClick={() => setOpen(true)} icon={<><MessageCircle size={21}/>{unread > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[var(--primary)] px-1 text-xs font-bold text-[var(--on-primary)]">{unread > 99 ? '99+' : unread}</span>}</>} aria-describedby={unread > 0 ? `chat-unread-${id}` : undefined}/>
    {unread > 0 && <span id={`chat-unread-${id}`} className="sr-only">{unread} {t('pesan belum dibaca')}</span>}</>}
    <Modal open={open} layout="chat" title={t('Grup chat perjalanan')} closeDisabled={sending} onClose={close}>
      <section className="flex h-full min-h-0 min-w-0 flex-col gap-3">
        {onBack && <Button variant="ghost" size="sm" className="self-start" disabled={sending} onClick={close}><ArrowLeft size={16} aria-hidden="true"/>{t('Kembali ke daftar chat')}</Button>}
        <header className="border-b border-[var(--border)] pb-3">
          <h3 className="min-w-0 break-words font-bold">{onOpenTrip ? <button type="button" onClick={openTrip} disabled={sending} title={t(`Buka detail ${trip.title}`)} className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg text-left hover:underline focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50">
            <span className="min-w-0 flex-1 break-words">{trip.title}</span>
          </button> : trip.title}</h3>
          <p className="text-xs text-[var(--muted)]">{trip.member_count} {t('anggota')}</p>
        </header>
        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{t(error)}</span><Button variant="outline" size="sm" onClick={() => setRetry(value => value + 1)}>{t('Coba lagi')}</Button></div>}
        <div ref={viewport} onScroll={atEnd} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1" role="log" aria-label={t('Pesan grup')} aria-live="polite">
          {older && <div className="text-center"><Button size="sm" variant="ghost" disabled={loadingOlder} onClick={loadOlder}>{t('Muat pesan sebelumnya')}</Button></div>}
          {loading && <p className="text-center text-sm text-[var(--muted)]">{t('Memuat pesan…')}</p>}
          {!loading && ready && messages.length === 0 && <p className="pt-8 text-center text-sm text-[var(--muted)]">{t('Belum ada pesan. Mulai percakapan bersama anggota perjalanan.')}</p>}
          {messages.map(message => <div key={message.id} className={`flex ${message.is_mine ? 'justify-end' : 'justify-start'}`}>
            <article className={`min-w-0 max-w-[85%] rounded-2xl px-3 py-2 ${message.is_mine ? 'bg-[var(--primary)] text-[var(--on-primary)]' : 'bg-[var(--surface-muted)] text-[var(--text)]'}`}>
              {!message.is_mine && <p className="break-words text-xs font-bold">{message.sender_name}</p>}
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.body}</p>
              <p className="mt-1 text-right text-[10px] opacity-70">{date(message.sent_at)} WIB</p>
            </article>
          </div>)}
        </div>
        {!readable ? <p className="border-t border-[var(--border)] pt-3 text-sm text-[var(--muted)]">{t(trip.status === 'ended' ? 'Perjalanan berakhir. Chat hanya dapat dibaca.' : 'Pengiriman pesan tidak tersedia.')}</p> : <form onSubmit={send} className="space-y-2 border-t border-[var(--border)] pt-3 pb-[env(safe-area-inset-bottom)]">
          {sendError && <p role="alert" className="text-sm">{t(sendError)}</p>}
          <div className="flex items-end gap-2"><textarea aria-label={t('Tulis pesan')} placeholder={t('Tulis pesan…')} rows={2} maxLength={2000} value={draft} disabled={sending || !ready} onChange={event => setDraft(event.target.value)} className="min-w-0 flex-1 resize-none rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base"/>
            <IconButton important type="submit" label={t('Kirim pesan')} icon={<Send size={20}/>} className="shrink-0 bg-[var(--primary)] !text-[var(--on-primary)]" disabled={!ready || sending || !draft.trim()}/></div>
          <p className="text-right text-xs text-[var(--muted)]">{draft.length}/2000</p>
        </form>}
      </section>
    </Modal>
  </>;
}
