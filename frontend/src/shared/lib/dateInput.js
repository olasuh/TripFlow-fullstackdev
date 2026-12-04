export function isIsoCalendarDate(value) {
    if (typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const [year, month, day] = value.split('-').map(Number);

    if (year < 1 || year > 9999 ||
        month < 1 || month > 12 || day < 1) {
        return false;
    }

    const leapYear =
        year % 4 === 0 &&
        (year % 100 !== 0 || year % 400 === 0);

    const daysInMonth = [
        31, leapYear ? 29 : 28, 31, 30,
        31, 30, 31, 31, 30, 31, 30, 31
    ];

    return day <= daysInMonth[month - 1];
}

export function formatIsoDate(value) {
    if (!isIsoCalendarDate(value)) {
        return '';
    }

    const [year, month, day] = value.split('-');

    return `${day}/${month}/${year}`;
}

export function parseDateDraft(value) {
    const text = String(value ?? '').trim();

    if (!text) {
        return { status: 'empty', iso: null };
    }

    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) {
        return { status: 'invalid', iso: null };
    }

    const [day, month, year] = text.split('/');
    const iso = `${year}-${month}-${day}`;

    if (!isIsoCalendarDate(iso)) {
        return { status: 'invalid', iso: null };
    }

    return { status: 'valid', iso };
}