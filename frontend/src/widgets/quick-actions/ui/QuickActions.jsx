import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, ChevronDown, ChevronUp, Luggage, Plus, ReceiptText, UsersRound, Wallet } from 'lucide-react';
import { useLanguage } from '../../../shared/lib/i18n/language';
import { Button } from '../../../shared/ui/atoms/Button';
import { getTrips } from '../../../entities/trip/api/trips';
import './quickActions.css';

const copy = {
  id: { add:'Tambah perjalanan', record:'Catat pengeluaran', create:'Buat perjalanan', join:'Gabung perjalanan', personal:'Pengeluaran pribadi', shared:'Pengeluaran bersama', pick:'Pilih perjalanan', loading:'Memuat perjalanan...', empty:'Tidak ada perjalanan yang dapat digunakan.', failed:'Gagal memuat perjalanan.', retry:'Coba lagi', back:'Kembali' },
  en: { add:'Add trip', record:'Record expense', create:'Create trip', join:'Join trip', personal:'Personal expense', shared:'Shared expense', pick:'Choose trip', loading:'Loading trips...', empty:'No eligible trips available.', failed:'Could not load trips.', retry:'Try again', back:'Back' },
};
const iconProps = { size:18, strokeWidth:1.75, 'aria-hidden':true, className:'shrink-0' };
const itemClass = 'flex min-h-11 w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium no-underline hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]';

export function eligibleExpenseTrips(rows, kind) {
  return Array.from(new Map(rows.filter(trip => trip && /^[1-9]\d*$/.test(String(trip.id)) && trip.status === 'active' && !trip.is_hidden && ((kind === 'shared' && trip.trip_type === 'group') || (kind === 'personal' && trip.trip_type === 'personal'))).map(trip => [String(trip.id),trip])).values());
}
export function expenseDestination(trip, kind) {
  const base = `/app/trips/${trip.id}/finance`;
  if (kind === 'shared' && trip.trip_type === 'group') return `${base}/shared`;
  if (kind === 'personal' && trip.trip_type === 'personal') return base;
  return null;
}

/** One disclosure group per page; use existing links and finance boards. */
export function QuickActions({ page = 'home' }) {
  const { language } = useLanguage();
  const labels = copy[language] || copy.id;
  const navigate = useNavigate();
  const uid = useId();
  const root = useRef(null), tripTrigger = useRef(null), expenseTrigger = useRef(null), panel = useRef(null);
  const [open, setOpen] = useState(null);
  const [kind, setKind] = useState(null);
  const [result, setResult] = useState({ state:'idle', rows:[] });
  const [retry, setRetry] = useState(0);
  const close = (restore = false) => {
    if (restore) (open === 'trip' ? tripTrigger : expenseTrigger).current?.focus();
    setOpen(null); setKind(null); setResult({state:'idle',rows:[]});
  };
  function toggle(next) {
    if (open === next) { close(); return; }
    setKind(null); setResult({state:'idle',rows:[]}); setOpen(next);
  }
  function chooseKind(next) {
    setResult({state:'loading',rows:[]}); setKind(next);
  }
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current?.contains(event.target)) { setOpen(null); setKind(null); setResult({state:'idle',rows:[]}); }
    }
    function escape(event) {
      if (event.key !== 'Escape' || !root.current?.contains(document.activeElement)) return;
      event.preventDefault();
      (open === 'trip' ? tripTrigger : expenseTrigger).current?.focus();
      setOpen(null); setKind(null); setResult({state:'idle',rows:[]});
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    return () => { document.removeEventListener('pointerdown',outside); document.removeEventListener('focusin',outside); document.removeEventListener('keydown',escape); };
  },[open]);
  useLayoutEffect(() => {
    if (!open) return;
    function fit() {
      const element = panel.current;
      if (!element) return;
      element.style.translate = '0px 0px';
      const rect = element.getBoundingClientRect();
      const shift = rect.left < 16 ? 16 - rect.left : rect.right > window.innerWidth - 16 ? window.innerWidth - 16 - rect.right : 0;
      element.style.translate = `${shift}px 0px`;
    }
    fit(); window.addEventListener('resize',fit);
    return () => window.removeEventListener('resize',fit);
  },[open,kind]);
  useEffect(() => {
    if (open) panel.current?.querySelector('button, a')?.focus();
  },[open,kind]);
  useEffect(() => {
    if (open !== 'expense' || !kind) return;
    const controller = new AbortController();
    setResult({state:'loading',rows:[]});
    async function load() {
      const rows = [];
      let last = 1;
      for (let page = 1; page <= last; page++) {
        const response = await getTrips({status:'active',page},controller.signal);
        if (controller.signal.aborted) return;
        if (!Array.isArray(response?.data)) throw new Error('Invalid trip response');
        rows.push(...response.data);
        if (page === 1) {
          last = Number(response.meta?.last_page ?? 1);
          if (!Number.isSafeInteger(last) || last < 1) throw new Error('Invalid pagination');
        }
      }
      if (!controller.signal.aborted) setResult({state:'ready',rows:eligibleExpenseTrips(rows,kind)});
    }
    load().catch(() => { if (!controller.signal.aborted) setResult({state:'error',rows:[]}); });
    return () => controller.abort();
  },[open,kind,retry]);
  function record(trip) {
    if (!eligibleExpenseTrips([trip],kind).length) return;
    const destination = expenseDestination(trip,kind);
    if (!destination) return;
    close();
    navigate(destination,{state:{quickExpense:kind}});
  }
  const trigger = (name, Icon, text, variant, ref) => <Button ref={ref} size="sm" variant={variant} className="w-full sm:w-auto gap-1.5" aria-label={text} aria-expanded={open===name} aria-controls={open===name?`${uid}-${name}`:undefined} onClick={()=>toggle(name)}><Icon {...iconProps}/><span className="min-w-0">
  {page === 'home' ? <>
    <span className="sm:hidden">{name === 'trip' ? (language === 'en' ? 'Trip' : 'Perjalanan') : (language === 'en' ? 'Expense' : 'Pengeluaran')}</span>
    <span className="hidden sm:inline">{text}</span>
  </> : text}
</span>{open===name?<ChevronUp size={14} aria-hidden="true" className="shrink-0"/>:<ChevronDown size={14} aria-hidden="true" className="shrink-0"/>}</Button>;
  const choice = (Icon, text, onClick) => <button type="button" className={itemClass} onClick={onClick}><Icon {...iconProps}/><span className="min-w-0 break-words">{text}</span></button>;
  const panelClass = 'quick-action-popover absolute top-full z-20 mt-2 w-[min(240px,calc(100vw-32px))] rounded-2xl border border-[var(--border)] p-1.5 text-[var(--text)]';
  const home = page==='home';
  const showTrip = page!=='finance';
  const showExpense = page!=='trips';
  return <div ref={root} className={home?'grid min-w-0 grid-cols-2 gap-2 max-[359px]:grid-cols-1 sm:flex sm:flex-wrap sm:items-center':'flex min-w-0 max-w-full flex-wrap gap-2'}>
    {showTrip && <div className="relative min-w-0">
      {trigger('trip',Plus,labels.add,'primary',tripTrigger)}
      {open==='trip' && <div ref={panel} id={`${uid}-trip`} role="group" aria-label={labels.add} className={`${panelClass} left-0 ${home?'':'sm:left-auto sm:right-0'}`}>
        <Link className={itemClass} to="/app/trips/new" onClick={()=>close()}><Plus {...iconProps}/>{labels.create}</Link>
        <Link className={itemClass} to="/app/trips/join" onClick={()=>close()}><UsersRound {...iconProps}/>{labels.join}</Link>
      </div>}
    </div>}
    {showExpense && <div className="relative min-w-0">
      {trigger('expense',ReceiptText,labels.record,home?'outline':'primary',expenseTrigger)}
      {open==='expense' && <div ref={panel} id={`${uid}-expense`} role="group" aria-label={labels.record} className={`${panelClass} ${home?'right-0':'left-0 sm:left-auto sm:right-0'}`}>
        {!kind ? <>{choice(Wallet,labels.personal,()=>chooseKind('personal'))}{choice(UsersRound,labels.shared,()=>chooseKind('shared'))}</> : <>
          {choice(ArrowLeft,labels.pick,()=>{setKind(null);setResult({state:'idle',rows:[]});})}
          <div className="max-h-[min(42vh,280px)] overflow-y-auto overscroll-contain">
            {result.state==='loading' && <p role="status" className="px-3 py-2 text-sm text-[var(--muted)]">{labels.loading}</p>}
            {result.state==='error' && <><p role="alert" className="px-3 py-2 text-sm">{labels.failed}</p>{choice(ReceiptText,labels.retry,()=>setRetry(n=>n+1))}</>}
            {result.state==='ready' && !result.rows.length && <p role="status" className="px-3 py-2 text-sm text-[var(--muted)]">{labels.empty}</p>}
            {result.rows.map(trip=><button key={trip.id} type="button" className={itemClass} onClick={()=>record(trip)}><Luggage {...iconProps}/><span className="min-w-0 break-words">{trip.title}</span></button>)}
          </div>
        </>}
      </div>}
    </div>}
  </div>;
}
