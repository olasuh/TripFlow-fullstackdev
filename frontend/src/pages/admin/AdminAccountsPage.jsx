import { useLanguage } from "../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Search, UserRound, UsersRound } from 'lucide-react';
import { listAccounts } from '../../entities/admin-account/api/accounts';
import { describeHttpError } from '../../shared/api/client';
import { Button, buttonStyles } from '../../shared/ui/atoms/Button';
import { Input } from '../../shared/ui/atoms/Input';
import { EmptyState } from '../../shared/ui/molecules/EmptyState';
import { SystemStatusPanel } from '../../widgets/admin-system-status/ui/SystemStatusPanel';

const panel = 'rounded-2xl border border-[var(--border)] bg-[var(--surface)]';

function useAccounts(search, page) {
  const [retry, setRetry] = useState(0);
  const key = JSON.stringify([search, page, retry]);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    listAccounts(search, page, controller.signal).then(data => {
      if (active) setResult({ key, data });
    }).catch(error => {
      if (active) setResult({ key, error: describeHttpError(error, 'Daftar akun gagal dimuat.').message });
    });
    return () => { active = false; controller.abort(); };
  }, [search, page, key]);
  return { ...(result?.key === key ? result : { loading: true }), reload: () => setRetry(n => n + 1) };
}

function AccountState({ result, children }) {
  const { t: tr, locale } = useLanguage();
  if (result.loading) return <p role="status" className="py-8 text-sm text-[var(--muted)]">{tr("Memuat akun pengguna…")}</p>;
  if (result.error) return <div className={`${panel} space-y-3 p-4 sm:p-5`}><p role="alert" className="text-sm text-[var(--danger-ink)]">{tr(result.error)}</p><Button variant="outline" onClick={result.reload}>{tr("Coba lagi")}</Button></div>;
  return children(result.data);
}

export function formatAccountDate(value, locale = 'id-ID') {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }) : '—';
}

function AccountTable({ accounts }) {
  const { t: tr, locale } = useLanguage();
  return <div className={`${panel} overflow-hidden`}>
    <table className="w-full table-fixed text-left text-sm" aria-label={tr("Daftar akun pengguna")}>
      <thead className="bg-[var(--surface-muted)] text-[var(--muted)]"><tr>
        <th scope="col" className="px-3 py-2.5 font-medium sm:px-4">{tr("Pengguna")}</th>
        <th scope="col" className="hidden w-36 px-4 py-2.5 font-medium md:table-cell">{tr("Terdaftar")}</th>
        <th scope="col" className="w-[5.5rem] px-2 py-2.5 text-right font-medium sm:w-28 sm:px-3">{tr("Aksi")}</th>
      </tr></thead>
      <tbody>{accounts.map(account => <tr key={account.id} className="border-t border-[var(--border)] hover:bg-[var(--surface-muted)]/60">
        <td className="px-3 py-3 sm:px-4"><div className="flex min-w-0 items-center gap-2 sm:gap-3"><span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--primary)] min-[360px]:flex"><UserRound size={18} aria-hidden="true"/></span><div className="min-w-0"><p className="break-words font-medium">{account.name}</p><p className="mt-1 break-all text-xs text-[var(--muted)]">{account.email}</p><p className="mt-1 text-xs text-[var(--muted)] md:hidden">{formatAccountDate(account.created_at, locale)}</p></div></div></td>
        <td className="hidden px-4 py-3 text-[var(--muted)] md:table-cell">{formatAccountDate(account.created_at, locale)}</td>
        <td className="px-2 py-3 text-right sm:px-3"><Link to={`/admin/users/${account.id}`} aria-label={tr(`Lihat detail ${account.name}`)} className={buttonStyles({ variant: 'ghost', size: 'sm', className: 'w-full gap-1' })}>{tr("Detail")}</Link></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

export function AdminDashboardPage() {
  const { t: tr, locale } = useLanguage();
  const result = useAccounts('', 1);
  return <section className="min-w-0 space-y-4 sm:space-y-5">
    <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{tr("Dashboard Admin")}</h1><p className="mt-2 text-sm text-[var(--muted)]">{tr("Kelola akun pengguna TripFlow.")}</p></div>
    <SystemStatusPanel/>
    <AccountState result={result}>{data => <>
      <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5`} aria-label={tr("Ringkasan akun")}>
        <div className="flex min-w-0 flex-1 basis-40 items-center gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--primary)]"><UsersRound size={22} aria-hidden="true"/></span><div className="min-w-0"><p className="text-sm text-[var(--muted)]">{tr("Total pengguna terdaftar")}</p><p className="mt-1 break-words text-2xl font-semibold tabular-nums">{data.summary.total_users.toLocaleString('id-ID')}</p></div></div>
        <Link to="/admin/users" className={buttonStyles({ variant: 'primary' })}>{tr("Kelola akun") + " "}<ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
      <div className="space-y-3"><h2 className="text-lg font-semibold tracking-tight">{tr("Pengguna terbaru")}</h2>{data.data.length ? <AccountTable accounts={data.data.slice(0, 5)}/> : <EmptyState title={tr("Belum ada akun pengguna")} description={tr("Akun pengguna yang terdaftar akan muncul di sini.")} compact/>}</div>
    </>}</AccountState>
    <p className="text-xs text-[var(--muted)]">{tr("Akses Admin terbatas pada informasi akun, bukan perjalanan atau keuangan pribadi pengguna.")}</p>
  </section>;
}

export function AdminUsersPage() {
  const { t: tr, locale } = useLanguage();
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const result = useAccounts(search, page);
  function applySearch(event) { event.preventDefault(); setSearch(draft.trim()); setPage(1); }
  function clearSearch() { setDraft(''); setSearch(''); setPage(1); }
  return <section className="min-w-0 space-y-4 sm:space-y-5">
    <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{tr("Akun Pengguna")}</h1><p className="mt-2 text-sm text-[var(--muted)]">{tr("Lihat akun dan perbarui nama atau alamat email pengguna.")}</p></div>
    <form onSubmit={applySearch} className={`${panel} flex flex-wrap items-end gap-2 p-3 sm:p-4`}>
      <div className="min-w-0 flex-1 basis-48"><label htmlFor="account-search" className="mb-2 block text-sm font-medium">{tr("Cari pengguna")}</label><div className="relative"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden="true"/><Input id="account-search" className="pl-10!" value={draft} onChange={event => setDraft(event.target.value)} placeholder={tr("Nama atau email")} maxLength={254}/></div></div>
      <Button type="submit">{tr("Cari")}</Button>{(draft || search) && <Button onClick={clearSearch} variant="ghost">Reset</Button>}
    </form>
    <AccountState result={result}>{data => <>
      <p className="text-sm text-[var(--muted)]" role="status">{data.pagination.total.toLocaleString('id-ID')}{" " + tr("akun ditemukan")}</p>
      {data.data.length ? <AccountTable accounts={data.data}/> : <EmptyState title={search ? tr('Akun tidak ditemukan') : tr('Belum ada akun pengguna')} description={search ? tr('Coba nama atau alamat email yang lain.') : tr('Akun pengguna yang terdaftar akan muncul di sini.')} compact/>}
      {(data.pagination.last_page > 1 || page > 1) && <nav aria-label={tr("Paginasi akun")} className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(n => n - 1)}>{tr("Sebelumnya")}</Button><span className="text-xs text-[var(--muted)]">{tr("Halaman") + " "}{data.pagination.current_page}{" " + tr("dari") + " "}{data.pagination.last_page}</span><Button variant="ghost" disabled={page >= data.pagination.last_page} onClick={() => setPage(n => n + 1)}>{tr("Berikutnya")}</Button>
      </nav>}
    </>}</AccountState>
  </section>;
}
