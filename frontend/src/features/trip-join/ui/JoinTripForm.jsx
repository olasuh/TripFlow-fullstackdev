import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { joinTrip } from '../../../entities/trip/api/trips';
import { describeHttpError } from '../../../shared/api/client';
import { useUnsavedChangesGuard } from '../../../shared/lib/useUnsavedChangesGuard';
import { Button, buttonStyles } from '../../../shared/ui/atoms/Button';
import { Input } from '../../../shared/ui/atoms/Input';
import { FormField } from '../../../shared/ui/molecules/FormField';
import { useToast } from '../../../shared/ui/organisms/ToastProvider';
export function JoinTripForm() {
  const { t: tr } = useLanguage();
    const navigate = useNavigate();
    const { notify } = useToast();
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const [joinedId, setJoinedId] = useState(null);
    useUnsavedChangesGuard(joinedId === null && (code.length > 0 || saving));
    // Disable the unsaved guard in the rendered tree before redirecting.
    useEffect(() => {
        if (joinedId !== null)
            navigate(`/app/trips/${joinedId}`, { replace: true, state: { justJoined: true } });
    }, [joinedId, navigate]);
    async function submit(event) {
        event.preventDefault();
        if (saving || joinedId !== null)
            return;
        const normalized = code.trim().toUpperCase();
        if (!/^[A-Z0-9]{8}$/.test(normalized)) {
            setError(normalized ? 'Kode undangan harus berisi 8 karakter huruf A–Z atau angka 0–9.' : 'Kode undangan wajib diisi.');
            setMessage('');
            return;
        }
        setSaving(true);
        setError('');
        setMessage('');
        try {
            const member = await joinTrip(normalized);
            notify('Berhasil bergabung ke perjalanan.', 'success');
            setJoinedId(member.trip_id);
        }
        catch (reason) {
            const response = describeHttpError(reason, 'Gagal bergabung ke perjalanan. Silakan coba lagi.');
            setError(response.errors.invitation_code ?? '');
            setMessage(response.message);
        }
        finally {
            setSaving(false);
        }
    }
    return <form onSubmit={submit} noValidate className="space-y-4" aria-label={tr("Form bergabung ke perjalanan")}>
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <div className="flex items-start gap-3"><KeyRound size={22} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--primary)]"/>
        <div><h2 className="font-semibold">{tr("Punya kode undangan?")}</h2>
          <p className="mt-1 text-sm leading-5 text-[var(--muted)]">{tr("Mintalah kode 8 karakter kepada pemilik perjalanan kelompok. Kode hanya berlaku saat perjalanan masih aktif.")}</p>
        </div>
      </div>
    </div>
    <FormField id="trip-join-code" label={tr("Kode undangan")} required error={error} helper={tr("Delapan huruf A–Z atau angka 0–9. Tidak perlu tanda hubung.")}>
      <Input id="trip-join-code" name="invitation_code" value={code} maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={saving || joinedId !== null} invalid={Boolean(error)} aria-describedby={error ? 'trip-join-code-error' : undefined} placeholder={tr("Contoh: ABCD1234")} className="font-mono text-lg font-semibold tracking-[0.14em] uppercase" onChange={(event) => { setCode(event.target.value.trim().toUpperCase()); setError(''); setMessage(''); }}/>
    </FormField>
    {message && <p role="alert" className="rounded-xl border border-red-600/30 bg-red-600/10 p-4 text-sm text-red-700 dark:text-red-300">{tr(message)}</p>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
      <Link className={buttonStyles({ variant: 'ghost' })} to="/app/trips"><ArrowLeft size={16}/>{" " + tr("Kembali")}</Link>
      <Button type="submit" loading={saving} disabled={joinedId !== null}>{tr("Gabung perjalanan") + " "}<ArrowRight size={16}/></Button>
    </div>
  </form>;
}
