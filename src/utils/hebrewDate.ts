import { HDate, HebrewCalendar, gematriya } from '@hebcal/core';

const HEBREW_MONTHS: Record<string, string> = {
  Nisan: 'ניסן',
  Iyyar: 'אייר',
  Sivan: 'סיוון',
  Tamuz: 'תמוז',
  Av: 'אב',
  Elul: 'אלול',
  Tishrei: 'תשרי',
  Cheshvan: 'חשוון',
  Kislev: 'כסלו',
  Tevet: 'טבת',
  "Sh'vat": 'שבט',
  Adar: 'אדר',
  'Adar I': 'אדר א׳',
  'Adar II': 'אדר ב׳',
};

export const HEBREW_DAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳'];

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getHebrewDayNumber(date: Date): string {
  const hd = new HDate(date);
  return gematriya(hd.getDate());
}

export function formatFullHebrewDate(date: Date): string {
  const hd = new HDate(date);
  const dayStr = gematriya(hd.getDate());
  const monthStr = HEBREW_MONTHS[hd.getMonthName()] || hd.getMonthName();
  const yearStr = gematriya(hd.getFullYear() % 1000);
  return `${dayStr} ${monthStr} ${yearStr}`;
}

export function getHolidayBadge(date: Date): string | null {
  const events = HebrewCalendar.getHolidaysOnDate(new HDate(date), true);
  if (!events || events.length === 0) return null;
  return events.map((ev) => ev.render('he')).join(', ');
}

export function getSundayOfWeek(baseDate: Date, weekOffset = 0): Date {
  const d = new Date(baseDate);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  d.setDate(d.getDate() - day + weekOffset * 7);
  return d;
}

export function getWorkWeekDays(sundayDate: Date) {
  return Array.from({ length: 5 }, (_, idx) => {
    const d = new Date(sundayDate);
    d.setDate(sundayDate.getDate() + idx);
    return {
      date: d,
      iso: toISODate(d),
      dayLabel: HEBREW_DAYS_SHORT[idx],
      hebrewDayNum: getHebrewDayNumber(d),
      fullHebrew: formatFullHebrewDate(d),
      holiday: getHolidayBadge(d),
    };
  });
}

export function getWeekRangeTitle(sundayDate: Date): string {
  const thursday = new Date(sundayDate);
  thursday.setDate(sundayDate.getDate() + 4);
  return `${formatFullHebrewDate(sundayDate)} – ${formatFullHebrewDate(thursday)}`;
}