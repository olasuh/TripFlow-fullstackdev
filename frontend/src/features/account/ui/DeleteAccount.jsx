import { useRef, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useAuth } from '../../../entities/session/model/AuthProvider';
import { describeHttpError } from '../../../shared/api/client';
import { useLanguage } from '../../../shared/lib/i18n/language';
import { Button } from '../../../shared/ui/atoms/Button';
import { Input } from '../../../shared/ui/atoms/Input';
import { FormField } from '../../../shared/ui/molecules/FormField';
import { Modal } from '../../../shared/ui/organisms/Modal';

export function DeleteAccount({ disabled = false }) {
  const { t } = useLanguage();
  const { deleteAccount } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  function close() {
    if (pending.current) return;
    setOpen(false); setPassword(''); setChecked(false); setError(''); setPasswordError('');
  }
  async function submit(event) {
    event.preventDefault();
    if (!checked || !password || pending.current || disabled) return;
    pending.current = true; setBusy(true); setError(''); setPasswordError('');
    try {
      await deleteAccount({ password, confirm: true });
      setPassword(''); setChecked(false); setOpen(false);
    } catch (e) {
      const result = describeHttpError(e, 'Akun gagal dihapus. Silakan coba lagi.');
      setPasswordError(result.errors.password || '');
      if (!result.errors.password) setError(result.errors.confirm || result.message);
    } finally {
      pending.current = false; setBusy(false);
    }
  }
  return <section className="rounded-2xl border border-[var(--danger-ink)]/45 bg-[var(--surface)] p-4 sm:p-5 space-y-2">
    <h2 className="flex items-center gap-2 font-semibold text-[var(--danger-ink)]"><AlertTriangle size={18} aria-hidden="true" className="shrink-0"/> {t('Hapus akun')}</h2>
    <p className="text-sm leading-6 text-[var(--muted)]">{t('Hapus akun TripFlow secara permanen. Tindakan ini tidak dapat dibatalkan.')}</p>
    {disabled && <p className="text-sm text-[var(--muted)]">{t('Simpan atau batalkan perubahan profil sebelum menghapus akun.')}</p>}
    <Button variant="dangerGhost" disabled={disabled} onClick={() => setOpen(true)}><Trash2 size={16} aria-hidden="true"/> {t('Hapus akun saya')}</Button>
    <Modal open={open} onClose={close} closeDisabled={busy} title="Hapus akun secara permanen?" description="Perjalanan dan keuangan pribadi akan dihapus. Riwayat kelompok, chat, dan bukti pembayaran bersama tetap disimpan dengan identitas akun pengganti.">
      <form className="min-w-0 space-y-4" onSubmit={submit}>
        <p className="text-sm leading-6 text-[var(--muted)]">{t('Seluruh perjalanan kelompok harus diakhiri dan kewajiban pembayaran harus selesai sebelum akun dapat dihapus.')}</p>
        {error && <p role="alert" className="rounded-xl border border-[var(--danger-ink)] bg-[var(--danger-surface)] p-3 text-sm text-[var(--danger-ink)]">{t(error)}</p>}
        <FormField id="delete-account-password" label={t('Kata sandi saat ini')} required error={passwordError ? t(passwordError) : undefined}>
          <Input id="delete-account-password" type="password" autoComplete="current-password" required value={password} maxLength={1024} disabled={busy} invalid={Boolean(passwordError)} aria-describedby={passwordError ? 'delete-account-password-error' : undefined} onChange={e => {setPassword(e.target.value); setPasswordError('');}} />
        </FormField>
        <label className="flex gap-3 items-start text-sm leading-6">
          <input type="checkbox" className="mt-1 shrink-0 size-5 accent-[var(--primary)]" checked={checked} disabled={busy} onChange={e => setChecked(e.target.checked)}/>
          <span>{t('Saya memahami bahwa akun tidak dapat dipulihkan.')}</span>
        </label>
        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border)] pt-3">
          <Button variant="ghost" disabled={busy} onClick={close}>{t('Batalkan')}</Button>
          <Button type="submit" variant="danger" loading={busy} disabled={!checked || !password || disabled}>{t('Hapus permanen')}</Button>
        </div>
      </form>
    </Modal>
  </section>;
}
