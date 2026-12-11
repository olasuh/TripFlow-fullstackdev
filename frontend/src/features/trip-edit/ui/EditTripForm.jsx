import { useLanguage } from "../../../shared/lib/i18n/language";
import { useEffect, useState } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { updateTrip } from '../../../entities/trip/api/trips';
import { TripCoverPicker } from '../../../entities/trip/ui/TripCoverPicker';
import { todayWib } from '../../../entities/trip/model/types';
import { describeHttpError } from '../../../shared/api/client';
import { useUnsavedChangesGuard } from '../../../shared/lib/useUnsavedChangesGuard';
import { Button, buttonStyles } from '../../../shared/ui/atoms/Button';
import { Input } from '../../../shared/ui/atoms/Input';
import { DateInput } from '../../../shared/ui/atoms/DateInput';
import { formatIsoDate, parseDateDraft } from '../../../shared/lib/dateInput';
import { FormField } from '../../../shared/ui/molecules/FormField';
function fromTrip(trip) {
    return { cover_preset: trip.cover_preset ?? null, title: trip.title, destination: trip.destination ?? '', description: trip.description ?? '', start_date: formatIsoDate(trip.start_date), end_date: formatIsoDate(trip.end_date) };
}
export function EditTripForm({ trip }) {
  const { t: tr } = useLanguage();
    const navigate = useNavigate();
    const [form, setForm] = useState(() => fromTrip(trip));
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const dirty = JSON.stringify(form) !== JSON.stringify(fromTrip(trip));
    const today = todayWib();
    const startDate = parseDateDraft(form.start_date);
    const endDate = parseDateDraft(form.end_date);
    const detail = `/app/trips/${trip.id}`;
    useUnsavedChangesGuard(!saved && (dirty || saving));
    useEffect(() => {
        if (saved)
            navigate(detail, { replace: true });
    }, [saved, navigate, detail]);
    function set(key, value) {
        setForm(current => ({ ...current, [key]: value }));
        setErrors(current => ({ ...current, [key]: '' }));
        setMessage('');
    }
    async function submit(event) {
        event.preventDefault();
        if (!dirty || saving || saved)
            return;
        const issues = {};
        if (!form.title.trim())
            issues.title = 'Nama perjalanan wajib diisi.';
        if (form.title.trim().length > 160)
            issues.title = 'Nama maksimal 160 karakter.';
        if ((form.destination ?? '').trim().length > 255)
            issues.destination = 'Tujuan maksimal 255 karakter.';
        if ((form.description ?? '').trim().length > 2000)
            issues.description = 'Deskripsi maksimal 2000 karakter.';
        if (startDate.status === 'invalid')
            issues.start_date = 'Tanggal mulai tidak valid. Periksa tanggal, bulan, dan tahun.';
        else if (startDate.status === 'empty')
            issues.start_date = 'Tanggal mulai wajib diisi.';
        else if (startDate.iso !== trip.start_date && startDate.iso < today)
            issues.start_date = 'Tanggal mulai baru tidak boleh sebelum hari ini (WIB).';

        if (endDate.status === 'invalid')
            issues.end_date = 'Tanggal selesai tidak valid. Periksa tanggal, bulan, dan tahun.';
        else if (endDate.status === 'empty')
            issues.end_date = 'Tanggal selesai wajib diisi.';
        else if (startDate.status === 'valid' && endDate.iso < startDate.iso)
            issues.end_date = 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
        if (Object.keys(issues).length) {
            setErrors(issues);
            return;
        }
        setSaving(true);
        try {
            await updateTrip(trip.id, { ...form, start_date: startDate.iso, end_date: endDate.iso, title: form.title.trim(), destination: form.destination?.trim() || null, description: form.description?.trim() || null });
            setSaved(true);
        }
        catch (reason) {
            const failure = describeHttpError(reason, 'Gagal memperbarui informasi perjalanan.');
            setErrors(failure.errors);
            setMessage(failure.status === 409 ? 'Perjalanan sudah berakhir. Informasi tidak dapat diubah; kembali ke detail untuk melihat status terbaru.' : failure.message);
        }
        finally {
            setSaving(false);
        }
    }
    const textareaClass = 'min-h-28 w-full min-w-0 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] p-3 text-sm text-[var(--text)] focus-visible:outline-2 focus-visible:outline-[var(--focus)]';
    return <form aria-label={tr("Form edit perjalanan")} onSubmit={submit} noValidate className="space-y-4">
    <FormField id="edit-trip-title" label={tr("Nama perjalanan")} required error={errors.title}>
      <Input id="edit-trip-title" value={form.title} maxLength={160} invalid={Boolean(errors.title)} disabled={saving} onChange={e => set('title', e.target.value)}/>
    </FormField>
    <FormField id="edit-trip-destination" label={tr("Tujuan")} error={errors.destination} helper={tr("Opsional.")}>
      <Input id="edit-trip-destination" value={form.destination ?? ''} maxLength={255} invalid={Boolean(errors.destination)} disabled={saving} onChange={e => set('destination', e.target.value)}/>
    </FormField>
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField id="edit-trip-start" label={tr("Tanggal mulai")} required error={errors.start_date}>
        <DateInput
            id="edit-trip-start"
            value={form.start_date}
            min={startDate.iso === trip.start_date ? undefined : today}
            invalid={Boolean(errors.start_date)}
            disabled={saving}
            onValueChange={(value) => set('start_date', value)}
            calendarLabel={tr("Pilih tanggal")}
        />
      </FormField>
      <FormField id="edit-trip-end" label={tr("Tanggal selesai")} required error={errors.end_date}>
        <DateInput
            id="edit-trip-end"
            value={form.end_date}
            min={startDate.iso || undefined}
            invalid={Boolean(errors.end_date)}
            disabled={saving}
            onValueChange={(value) => set('end_date', value)}
            calendarLabel={tr("Pilih tanggal")}
        />
      </FormField>
    </div>
    <p className="text-xs leading-6 text-[var(--muted)]">{tr("Tanggal menggunakan WIB. Tanggal mulai historis boleh dipertahankan tanpa diubah; rentang tidak boleh mengecualikan aktivitas itinerary yang sudah tersimpan.")}</p>
    <TripCoverPicker value={form.cover_preset} onChange={value => set('cover_preset', value)} disabled={saving}/>
    <FormField id="edit-trip-description" label={tr("Deskripsi")} error={errors.description} helper={tr("Opsional, maksimal 2000 karakter.")}>
      <textarea id="edit-trip-description" value={form.description ?? ''} maxLength={2000} disabled={saving} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? 'edit-trip-description-error' : undefined} className={textareaClass} onChange={e => set('description', e.target.value)}/>
    </FormField>
    <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm">{tr("Jenis perjalanan, pemilik, kode undangan, dan status tidak dapat diubah melalui formulir ini.")}</p>
    {message && <p role="alert" className="rounded-xl border border-red-600/30 bg-red-600/10 p-4 text-sm text-red-700 dark:text-red-300">{tr(message)}</p>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
      <Link to={detail} className={buttonStyles({ variant: 'ghost' })}><ArrowLeft size={16}/>{" " + tr("Batal")}</Link>
      <Button type="submit" loading={saving} disabled={!dirty || saved}><Save size={16}/>{" " + tr("Simpan perubahan")}</Button>
    </div>
  </form>;
}
