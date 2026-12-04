import { useLanguage } from "../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, CircleUserRound } from 'lucide-react';
import { getAccount, updateAccount } from '../../entities/admin-account/api/accounts';
import { describeHttpError } from '../../shared/api/client';
import { useUnsavedChangesGuard } from '../../shared/lib/useUnsavedChangesGuard';
import { Button, buttonStyles } from '../../shared/ui/atoms/Button';
import { Input } from '../../shared/ui/atoms/Input';
import { FormField } from '../../shared/ui/molecules/FormField';
import { formatAccountDate } from './AdminAccountsPage';

function AccountEditor({ initialAccount }) {
  const { t: tr, locale } = useLanguage();
  const [account, setAccount] = useState(initialAccount);
  const [name, setName] = useState(initialAccount.name);
  const [email, setEmail] = useState(initialAccount.email);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const changed = name !== account.name || email !== account.email;
  useUnsavedChangesGuard(changed || saving, 'Perubahan akun belum disimpan. Tinggalkan halaman ini?');
  function discard() { setName(account.name); setEmail(account.email); setErrors({}); setMessage(''); setSuccess(false); }
  async function submit(event) {
    event.preventDefault();
    if (saving || !changed) return;
    setErrors({}); setMessage(''); setSuccess(false);
    const nextName = name.trim(), nextEmail = email.trim().toLowerCase();
    const fieldErrors = {};
    if (!nextName) fieldErrors.name = 'Nama wajib diisi.';
    else if (nextName.length > 120) fieldErrors.name = 'Nama maksimal 120 karakter.';
    if (!nextEmail) fieldErrors.email = 'Alamat email wajib diisi.';
    else if (nextEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) fieldErrors.email = 'Format alamat email tidak valid.';
    if (Object.keys(fieldErrors).length) { setErrors(fieldErrors); return; }
    setSaving(true);
    try {
      const updated = await updateAccount(account.id, { name: nextName, email: nextEmail });
      setAccount(updated); setName(updated.name); setEmail(updated.email); setSuccess(true);
    } catch (error) {
      const problem = describeHttpError(error, 'Informasi akun gagal diperbarui.');
      setErrors(problem.errors);
      if (!problem.errors.name && !problem.errors.email) setMessage(problem.message);
    } finally { setSaving(false); }
  }
  return <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
    <div className="flex min-w-0 items-center gap-3 border-b border-[var(--border)] pb-4"><span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--primary)]"><CircleUserRound size={24} aria-hidden="true"/></span><div className="min-w-0"><h2 className="break-words text-base font-semibold">{account.name}</h2><p className="mt-1 text-xs text-[var(--muted)]">{tr("Pengguna · Terdaftar") + " "}{formatAccountDate(account.created_at, locale)}</p></div></div>
    <form noValidate onSubmit={submit} className="space-y-4">
      {success && <p role="status" className="rounded-xl bg-[var(--surface-muted)] p-3 text-sm">{tr("Informasi akun berhasil diperbarui.")}</p>}
      {message && <p role="alert" className="rounded-xl border border-[var(--danger-ink)] bg-[var(--danger-surface)] px-3 py-2 text-sm text-[var(--danger-ink)]">{tr(message)}</p>}
      <FormField id="admin-account-name" label={tr("Nama lengkap")} required error={errors.name}><Input id="admin-account-name" value={name} maxLength={120} required disabled={saving} onChange={event => { setName(event.target.value); setErrors(old => ({ ...old, name: '' })); setSuccess(false); }}/></FormField>
      <FormField id="admin-account-email" label={tr("Alamat email")} required error={errors.email} helper={tr("Email baru digunakan pada login berikutnya.")}><Input id="admin-account-email" type="email" value={email} maxLength={254} required disabled={saving} onChange={event => { setEmail(event.target.value); setErrors(old => ({ ...old, email: '' })); setSuccess(false); }}/></FormField>
      <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border)] pt-4"><Button className="flex-1 basis-36 sm:flex-none" variant="ghost" onClick={discard} disabled={!changed || saving}>{tr("Batalkan perubahan")}</Button><Button className="flex-1 basis-36 sm:flex-none" type="submit" loading={saving} disabled={!changed}>{tr("Simpan perubahan")}</Button></div>
    </form>
  </div>;
}

export function AdminUserDetailPage() {
  const { t: tr, locale } = useLanguage();
  const { userId } = useParams();
  const [retry, setRetry] = useState(0);
  const key = `${userId}:${retry}`;
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    getAccount(userId, controller.signal).then(data => { if (active) setResult({ key, data }); }).catch(error => {
      if (active) {
        const problem = describeHttpError(error, 'Detail akun gagal dimuat.');
        setResult({ key, error: problem.status === 404 ? 'Akun pengguna tidak ditemukan.' : problem.message });
      }
    });
    return () => { active = false; controller.abort(); };
  }, [userId, key]);
  return <section className="mx-auto min-w-0 max-w-2xl space-y-4 sm:space-y-5">
    <Link to="/admin/users" className={buttonStyles({ variant: 'ghost', size: 'sm', className: 'text-[var(--primary)]!' })}><ArrowLeft size={16} aria-hidden="true"/>{tr("Kembali ke akun pengguna")}</Link>
    <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{tr("Detail akun")}</h1><p className="mt-2 text-sm text-[var(--muted)]">{tr("Hanya nama dan alamat email yang dapat diubah.")}</p></div>
    {result?.key !== key ? <p role="status">{tr("Memuat detail akun…")}</p> : result.error ? <div className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"><p role="alert" className="text-sm text-[var(--danger-ink)]">{tr(result.error)}</p><Button variant="outline" onClick={() => setRetry(n => n + 1)}>{tr("Coba lagi")}</Button></div> : <AccountEditor key={key} initialAccount={result.data}/>}
  </section>;
}
