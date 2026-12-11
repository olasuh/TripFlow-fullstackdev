import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Luggage, UsersRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { createTrip } from '../../../entities/trip/api/trips';
import { TripCoverPicker } from '../../../entities/trip/ui/TripCoverPicker';
import { todayWib } from '../../../entities/trip/model/types';
import { describeHttpError } from '../../../shared/api/client';
import { useUnsavedChangesGuard } from '../../../shared/lib/useUnsavedChangesGuard';
import { Button, buttonStyles } from '../../../shared/ui/atoms/Button';
import { Input } from '../../../shared/ui/atoms/Input';
import { DateInput } from '../../../shared/ui/atoms/DateInput';
import { parseDateDraft } from '../../../shared/lib/dateInput';
import { FormField } from '../../../shared/ui/molecules/FormField';
import { useToast } from '../../../shared/ui/organisms/ToastProvider';
const initial = { title: '', destination: '', description: '', trip_type: 'personal', start_date: '', end_date: '', cover_preset: null };
export function CreateTripForm() {
  const { t: tr } = useLanguage();
    const navigate = useNavigate();
    const { notify } = useToast();
    const [form, setForm] = useState(initial);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const [created, setCreated] = useState(null);
    const minimum = todayWib();
    const startDate = parseDateDraft(form.start_date);
    const endDate = parseDateDraft(form.end_date);
    const dirty = JSON.stringify(form) !== JSON.stringify(initial);
    useUnsavedChangesGuard(!created && (dirty || saving));
    // Navigate after the guard has been disabled in the rendered tree.
    useEffect(() => {
        if (created)
            navigate(`/app/trips/${created.id}`, { replace: true, state: { justCreated: created.group } });
    }, [created, navigate]);
    function set(field, value) {
        setForm((current) => ({ ...current, [field]: value }));
        setErrors((current) => ({ ...current, [field]: '' }));
        setMessage('');
    }
    async function submit(event) {
        event.preventDefault();
        if (saving || created)
            return;
        const next = {};
        if (!form.title.trim())
            next.title = 'Nama perjalanan wajib diisi.';
        if (form.title.trim().length > 160)
            next.title = 'Nama maksimal 160 karakter.';
        if ((form.destination ?? '').trim().length > 255)
            next.destination = 'Tujuan maksimal 255 karakter.';
        if ((form.description ?? '').trim().length > 2000)
            next.description = 'Deskripsi maksimal 2000 karakter.';
        if (startDate.status === 'empty')
            next.start_date = 'Tanggal mulai wajib diisi.';
        else if (startDate.status === 'invalid')
            next.start_date = 'Tanggal mulai tidak valid. Periksa tanggal, bulan, dan tahun.';
        else if (startDate.iso < minimum)
            next.start_date = 'Tanggal mulai tidak boleh sebelum hari ini (WIB).';

        if (endDate.status === 'empty')
            next.end_date = 'Tanggal selesai wajib diisi.';
        else if (endDate.status === 'invalid')
            next.end_date = 'Tanggal selesai tidak valid. Periksa tanggal, bulan, dan tahun.';
        else if (startDate.status === 'valid' && endDate.iso < startDate.iso)
            next.end_date = 'Tanggal selesai harus sama atau setelah tanggal mulai.';
        if (Object.keys(next).length) {
            setErrors(next);
            return;
        }
        setSaving(true);
        try {
            const trip = await createTrip({
                ...form,
                start_date: startDate.iso,
                end_date: endDate.iso,
                title: form.title.trim(),
                destination: form.destination?.trim() || null,
                description: form.description?.trim() || null,
            });
            notify('Perjalanan berhasil dibuat.', 'success');
            setCreated({ id: trip.id, group: trip.trip_type === 'group' });
        }
        catch (error) {
            const result = describeHttpError(error, 'Gagal membuat perjalanan. Silakan coba lagi.');
            setErrors(result.errors);
            setMessage(result.message);
        }
        finally {
            setSaving(false);
        }
    }
    const inputClass = 'min-h-11 w-full min-w-0 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3.5 py-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50';
    return (<form onSubmit={submit} noValidate className="space-y-5" aria-label={tr("Form buat perjalanan")}>
      <fieldset disabled={saving || Boolean(created)} className="space-y-3">
        <legend className="text-sm font-semibold">{tr("Jenis perjalanan") + " "}<span className="text-red-600">*</span></legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {([
            { type: 'personal', name: 'Pribadi', desc: 'Atur perjalanan untuk diri sendiri.', icon: Luggage },
            { type: 'group', name: 'Kelompok', desc: 'Rencanakan bersama anggota.', icon: UsersRound },
        ]).map(({ type, name, desc, icon: Icon }) => (<label key={type} className={`flex min-w-0 cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors focus-within:outline-2 focus-within:outline-[var(--focus)] ${form.trip_type === type ? 'border-[var(--primary)] bg-[var(--surface-muted)]' : 'border-[var(--border)] bg-[var(--surface)]'}`}>
              <input className="mt-1 shrink-0 accent-[var(--primary)]" type="radio" name="trip_type" value={type} checked={form.trip_type === type} onChange={() => set('trip_type', type)}/>
              <Icon className="mt-0.5 shrink-0" size={21} aria-hidden="true"/>
              <span className="min-w-0"><strong className="block text-sm font-semibold">{tr(name)}</strong><span className="mt-1 block text-xs leading-5 text-[var(--muted)]">{tr(desc)}</span></span>
            </label>))}
        </div>
      </fieldset>
      <div className="grid gap-4">
        <FormField id="trip-title" label={tr("Nama perjalanan")} required error={errors.title}>
          <Input id="trip-title" value={form.title} maxLength={160} onChange={(e) => set('title', e.target.value)} placeholder={tr("Contoh: Jelajah Bandung")} invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'trip-title-error' : undefined} disabled={saving || Boolean(created)}/>
        </FormField>
        <FormField id="trip-destination" label={tr("Tujuan")} error={errors.destination} helper={tr("Opsional. Tulis kota atau destinasi utama.")}>
          <Input id="trip-destination" value={form.destination ?? ''} maxLength={255} onChange={(e) => set('destination', e.target.value)} placeholder={tr("Contoh: Bandung, Jawa Barat")} invalid={Boolean(errors.destination)} disabled={saving || Boolean(created)}/>
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="trip-start" label={tr("Tanggal mulai")} required error={errors.start_date}>
            <DateInput
                id="trip-start"
                min={minimum}
                value={form.start_date}
                onValueChange={(value) => set('start_date', value)}
                invalid={Boolean(errors.start_date)}
                disabled={saving || Boolean(created)}
                calendarLabel={tr("Pilih tanggal")}
            />
          </FormField>
          <FormField id="trip-end" label={tr("Tanggal selesai")} required error={errors.end_date}>
            <DateInput
                id="trip-end"
                min={startDate.iso || minimum}
                value={form.end_date}
                onValueChange={(value) => set('end_date', value)}
                invalid={Boolean(errors.end_date)}
                disabled={saving || Boolean(created)}
                calendarLabel={tr("Pilih tanggal")}
            />
          </FormField>
        </div>
        <p className="-mt-2 flex items-center gap-2 text-xs text-[var(--muted)]"><CalendarDays size={14} aria-hidden="true"/>{" " + tr("Tanggal menggunakan WIB (Asia/Jakarta). Tanggal mulai paling awal hari ini.")}</p>
        <TripCoverPicker value={form.cover_preset} onChange={value => set('cover_preset', value)} disabled={saving || Boolean(created)}/>
        <FormField id="trip-description" label={tr("Deskripsi")} error={errors.description} helper={tr("Opsional, maksimal 2000 karakter.")}>
          <textarea id="trip-description" className={inputClass} rows={4} value={form.description ?? ''} maxLength={2000} onChange={(e) => set('description', e.target.value)} placeholder={tr("Apa yang ingin kamu lakukan selama perjalanan?")} disabled={saving || Boolean(created)} aria-invalid={Boolean(errors.description)}/>
        </FormField>
      </div>
      {message && <p role="alert" className="rounded-xl border border-red-600/30 bg-red-600/10 p-3 text-sm text-red-700 dark:text-red-300">{tr(message)}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
        <Link to="/app/trips" className={buttonStyles({ variant: 'ghost' })}><ArrowLeft size={16}/>{" " + tr("Kembali")}</Link>
        <Button type="submit" loading={saving} disabled={Boolean(created)}>{tr("Buat perjalanan") + " "}<ArrowRight size={16}/></Button>
      </div>
    </form>);
}
