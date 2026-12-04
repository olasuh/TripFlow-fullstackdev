import { useLanguage } from "../../../shared/lib/i18n/language";
import { useState } from 'react';
import { ITINERARY_CATEGORIES, itineraryCategory } from '../../../entities/itinerary/model/categories';
import { Button } from '../../../shared/ui/atoms/Button';
import { Input } from '../../../shared/ui/atoms/Input';
import { DateInput } from '../../../shared/ui/atoms/DateInput';
import { formatIsoDate, parseDateDraft } from '../../../shared/lib/dateInput';
import { FormField } from '../../../shared/ui/molecules/FormField';
import { Time24Picker } from '../../../shared/ui/molecules/Time24Picker';
import { Modal } from '../../../shared/ui/organisms/Modal';
import { describeHttpError } from '../../../shared/api/client';
import { useUnsavedChangesGuard } from '../../../shared/lib/useUnsavedChangesGuard';

function initialValues(item, date) {
  return {
    title: item?.title ?? '',
    category: item?.category ?? 'other',
    location: item?.location ?? '',
    activity_date: formatIsoDate(item?.activity_date ?? date),
    start_time: item?.start_time?.slice(0, 5) ?? '08:00',
    end_time: item?.end_time?.slice(0, 5) ?? '',
    estimated_cost_idr: item?.estimated_cost_idr ?? '',
    notes: item?.notes ?? '',
  };
}

export function ActivityForm({ trip, selectedDate, item, onClose, onSave }) {
  const { t: tr } = useLanguage();
  const [fields, setFields] = useState(() => initialValues(item, selectedDate));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const original = initialValues(item, selectedDate);
  const dirty = JSON.stringify(fields) !== JSON.stringify(original);
  useUnsavedChangesGuard(dirty && !saving, 'Perubahan kegiatan belum disimpan. Tinggalkan halaman ini?');

  function close() {
    if (!saving && (!dirty || window.confirm(tr('Perubahan aktivitas belum disimpan. Tutup formulir?')))) onClose();
  }
  function update(key, value) {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }
  async function submit(event) {
    event.preventDefault();
    const issues = {};
    if (!fields.title.trim()) issues.title = 'Nama kegiatan wajib diisi.';
    if (!ITINERARY_CATEGORIES.some(({ value }) => value === fields.category)) issues.category = 'Pilih jenis kegiatan.';
    const activityDate = parseDateDraft(fields.activity_date);

    if (activityDate.status === 'empty')
      issues.activity_date = 'Tanggal kegiatan wajib diisi.';
    else if (activityDate.status === 'invalid')
      issues.activity_date = 'Tanggal kegiatan tidak valid. Periksa tanggal, bulan, dan tahun.';
    else if (activityDate.iso < trip.start_date || activityDate.iso > trip.end_date)
      issues.activity_date = 'Tanggal harus dalam periode perjalanan.';
    if (!fields.start_time) issues.start_time = 'Jam mulai wajib diisi.';
    if (fields.end_time && fields.end_time <= fields.start_time) issues.end_time = 'Jam selesai harus setelah jam mulai pada hari yang sama.';
    if (fields.estimated_cost_idr !== '' && !/^(0|[1-9][0-9]*)$/.test(String(fields.estimated_cost_idr))) issues.estimated_cost_idr = 'Isi nominal rupiah bulat minimal 0.';
    if (Object.keys(issues).length > 0) { setErrors(issues); return; }
    setSaving(true);
    setError('');
    const payload = {
      ...fields,
      activity_date: activityDate.iso,
      title: fields.title.trim(),
      location: fields.location.trim() || null,
      notes: fields.notes.trim() || null,
      end_time: fields.end_time || null,
      estimated_cost_idr: fields.estimated_cost_idr === '' ? null : String(fields.estimated_cost_idr),
    };
    try { await onSave(payload); }
    catch (reason) {
      const result = describeHttpError(reason, 'Kegiatan gagal disimpan.');
      setError(result.message);
      setErrors(result.errors);
    }
    finally { setSaving(false); }
  }
  const selectedCategory = itineraryCategory(fields.category);
  const inputProps = (name) => ({
    id: `itinerary-${name}`,
    value: fields[name],
    invalid: Boolean(errors[name]),
    'aria-describedby': errors[name] ? `itinerary-${name}-error` : undefined,
    onChange: (event) => update(name, event.target.value),
  });
  return <Modal open onClose={close} title={item ? tr('Ubah kegiatan') : tr('Tambah kegiatan')} description={tr("Atur satu kegiatan pada tanggal perjalanan. Waktu mengikuti WIB.")}>
    <form onSubmit={submit} className="min-w-0 space-y-3" noValidate>
      {error && <p role="alert" className="rounded-lg border border-red-600/30 p-3 text-sm text-red-700 dark:text-red-300">{tr(error)}</p>}
      <fieldset className="space-y-2" aria-describedby="itinerary-category-help" aria-invalid={Boolean(errors.category)}>
        <legend className="text-sm font-semibold text-[var(--text)]">{tr("Jenis kegiatan")}</legend>
        <p id="itinerary-category-help" className="text-xs leading-5 text-[var(--muted)]">{tr("Pilih kategori yang paling sesuai. Lainnya digunakan sebagai pilihan awal dan untuk kegiatan lama.")}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ITINERARY_CATEGORIES.map(({ value, label, Icon }) => <label key={value} className={`flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-sm font-medium sm:flex-col sm:justify-center sm:gap-1 sm:text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus)] ${fields.category === value ? 'border-[var(--primary)] bg-[var(--surface-muted)] text-[var(--text)]' : 'border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-muted)]'}`}>
            <input type="radio" name="itinerary-category" value={value} checked={fields.category === value} onChange={() => update('category', value)} className="sr-only" />
            <Icon size={17} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{tr(label)}</span>
          </label>)}
        </div>
        {errors.category && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{tr(errors.category)}</p>}
      </fieldset>
      <FormField id="itinerary-title" label={tr("Nama kegiatan / tempat")} required error={errors.title} helper={tr(`Contoh ${selectedCategory.label.toLowerCase()}: ${selectedCategory.example}`)}>
        <Input {...inputProps('title')} maxLength={160} placeholder={`Contoh: ${selectedCategory.example}`} />
      </FormField>
      <FormField id="itinerary-location" label={tr("Alamat / lokasi")} error={errors.location} helper={tr("Opsional. Isi alamat, area, atau titik temu bila diketahui.")}>
        <Input {...inputProps('location')} maxLength={255} placeholder={tr("Contoh: Jl. Pantai Padang, Padang")} />
      </FormField>
      <FormField id="itinerary-notes" label={tr("Keterangan aktivitas")} error={errors.notes} helper={tr("Opsional. Jelaskan tujuan kunjungan, misalnya makan siang atau melihat pameran.")}>
        <textarea id="itinerary-notes" rows={3} maxLength={5000} value={fields.notes} onChange={(event) => update('notes', event.target.value)} aria-invalid={Boolean(errors.notes)} aria-describedby={errors.notes ? 'itinerary-notes-error' : 'itinerary-notes-help'} className="min-h-24 w-full min-w-0 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] p-3 text-sm focus-visible:outline-2 focus-visible:outline-[var(--focus)]" placeholder={`Contoh: ${selectedCategory.detail}`} />
      </FormField>
      <FormField id="itinerary-activity_date" label={tr("Tanggal kegiatan")} required error={errors.activity_date}><DateInput
          id="itinerary-activity_date"
          min={trip.start_date}
          max={trip.end_date}
          value={fields.activity_date}
          onValueChange={(value) => update('activity_date', value)}
          invalid={Boolean(errors.activity_date)}
          disabled={saving}
          calendarLabel={tr("Pilih tanggal")}
        /></FormField>
      <div className="grid gap-3">
        <FormField id="itinerary-start_time" label={tr("Jam mulai (WIB)")} required error={errors.start_time} helper={tr("Format 24 jam (00:00–23:59), tanpa AM/PM.")}>
          <Time24Picker id="itinerary-start_time" label={tr("Jam mulai (WIB)")} value={fields.start_time} onChange={(value) => update('start_time', value)} invalid={Boolean(errors.start_time)} describedBy={errors.start_time ? 'itinerary-start_time-error' : 'itinerary-start_time-help'} />
        </FormField>
        <FormField id="itinerary-end_time" label={tr("Jam selesai (opsional)")} error={errors.end_time} helper={tr("Opsional. Pilih 'Tidak ditentukan' jika jam selesai fleksibel.")}>
          <Time24Picker id="itinerary-end_time" label={tr("Jam selesai (opsional)")} value={fields.end_time} onChange={(value) => update('end_time', value)} optional invalid={Boolean(errors.end_time)} describedBy={errors.end_time ? 'itinerary-end_time-error' : 'itinerary-end_time-help'} />
        </FormField>
      </div>
      <FormField id="itinerary-estimated_cost_idr" label={tr("Estimasi biaya (Rp)")} error={errors.estimated_cost_idr} helper={tr("Opsional, termasuk Rp0. Gunakan angka tanpa titik.")}><Input type="text" inputMode="numeric" {...inputProps('estimated_cost_idr')} placeholder={tr("Contoh: 50000")} /></FormField>
      <div className="flex flex-col-reverse justify-end gap-2 border-t border-[var(--border)] pt-4 sm:flex-row">
        <Button variant="ghost" disabled={saving} onClick={close}>{tr("Batal")}</Button>
        <Button type="submit" loading={saving} disabled={saving}>{item ? tr('Simpan perubahan') : tr('Tambah kegiatan')}</Button>
      </div>
    </form>
  </Modal>;
}
