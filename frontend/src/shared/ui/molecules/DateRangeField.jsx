import { useLanguage } from "../../lib/i18n/language";
import { useId } from "react";
import { DateInput } from "../atoms/DateInput";
import { parseDateDraft } from "../../lib/dateInput";
import { Label } from "../atoms/Label";
export function DateRangeField({ start, end, onStartChange, onEndChange, disabled = false, }) {
  const { t: tr } = useLanguage();
    const id = useId();
    const startDate = parseDateDraft(start);
    const endDate = parseDateDraft(end);

    const invalidStart = startDate.status === 'invalid';
    const invalidEnd = endDate.status === 'invalid';

    const invalid = startDate.status === 'valid' &&
        endDate.status === 'valid' &&
        endDate.iso < startDate.iso;

    const startError = invalidStart
        ? 'Tanggal mulai tidak valid. Periksa tanggal, bulan, dan tahun.'
        : '';

    const endError = invalidEnd
        ? 'Tanggal selesai tidak valid. Periksa tanggal, bulan, dan tahun.'
        : invalid
            ? 'Tanggal selesai tidak boleh sebelum tanggal mulai.'
            : '';
    return (<fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold">{tr("Rentang tanggal")}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-start`}>{tr("Mulai")}</Label>
          <DateInput
            id={`${id}-start`}
            value={start}
            onValueChange={onStartChange}
            disabled={disabled}
            invalid={invalidStart}
            aria-describedby={startError ? `${id}-start-error` : undefined}
            calendarLabel={tr("Pilih tanggal")}
          />
          {startError && (
            <p role="alert" id={`${id}-start-error`} className="text-xs text-red-300">
              {tr(startError)}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-end`}>{tr("Selesai")}</Label>
          <DateInput
            id={`${id}-end`}
            min={startDate.iso || undefined}
            value={end}
            onValueChange={onEndChange}
            invalid={Boolean(endError)}
            aria-describedby={endError ? `${id}-error` : undefined}
            disabled={disabled}
            calendarLabel={tr("Pilih tanggal")}
          />
        </div>
      </div>
      {endError && (
        <p role="alert" id={`${id}-error`} className="text-xs text-red-300">
          {tr(endError)}
        </p>
      )}
      <p className="text-xs text-[var(--muted)]">{tr("Tanggal perjalanan menggunakan WIB (Asia/Jakarta).")}</p>
    </fieldset>);
}
