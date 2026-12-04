import { forwardRef, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Input } from './Input';
import {
    formatIsoDate,
    isIsoCalendarDate,
    parseDateDraft,
} from '../../lib/dateInput';

/**
 * Controlled date draft using DD/MM/YYYY.
 * Parent forms validate and convert the draft before API submission.
 * Min and max use ISO YYYY-MM-DD.
 */
export const DateInput = forwardRef(function DateInput({
    id,
    value = '',
    onValueChange,
    min,
    max,
    invalid,
    disabled = false,
    readOnly = false,
    calendarLabel = 'Pilih tanggal',
    className,
    ...props
}, ref) {
    const pickerRef = useRef(null);
    const [pickerUnavailable, setPickerUnavailable] = useState(false);

    const parsed = parseDateDraft(value);

    const minimum = isIsoCalendarDate(min) ? min : undefined;
    const maximum = isIsoCalendarDate(max) ? max : undefined;

    const supportsPicker =
        !pickerUnavailable &&
        typeof globalThis.HTMLInputElement?.prototype?.showPicker
            === 'function';

    const pickerValue =
        parsed.status === 'valid' &&
        (!minimum || parsed.iso >= minimum) &&
        (!maximum || parsed.iso <= maximum)
            ? parsed.iso
            : '';

    function openCalendar() {
        if (disabled || readOnly) {
            return;
        }

        try {
            pickerRef.current?.showPicker();
        } catch {
            setPickerUnavailable(true);
            document.getElementById(id)?.focus();
        }
    }

    return (
        <div className="relative min-w-0">
            <Input
                {...props}
                ref={ref}
                id={id}
                type="text"
                value={value ?? ''}
                placeholder="dd/mm/yyyy"
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                disabled={disabled}
                readOnly={readOnly}
                invalid={Boolean(
                    invalid ||
                    props['aria-invalid'] === true ||
                    props['aria-invalid'] === 'true'
                )}
                className={[
                    supportsPicker ? 'pr-12' : '',
                    className,
                ].filter(Boolean).join(' ')}
                onChange={event => {
                    onValueChange(event.target.value);
                }}
            />

            {supportsPicker && (
                <>
                    <input
                        ref={pickerRef}
                        type="date"
                        min={minimum}
                        max={maximum}
                        value={pickerValue}
                        disabled={disabled || readOnly}
                        tabIndex={-1}
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0 top-0 h-full w-11 opacity-0"
                        onChange={event => {
                            onValueChange(
                                formatIsoDate(event.target.value)
                            );
                        }}
                    />

                    <button
                        type="button"
                        disabled={disabled || readOnly}
                        aria-label={calendarLabel}
                        title={calendarLabel}
                        onClick={openCalendar}
                        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--focus)] disabled:opacity-50"
                    >
                        <CalendarDays size={18} aria-hidden="true"/>
                    </button>
                </>
            )}
        </div>
    );
});