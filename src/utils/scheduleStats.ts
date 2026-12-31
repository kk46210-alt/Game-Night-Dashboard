import { Participant } from '../types';

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

const DAY_TO_NUM: Record<DayOfWeek, number> = {
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
  Sunday: 7,
};

const NUM_TO_DAY: Record<number, DayOfWeek> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

const DAY_SHORT: Record<DayOfWeek, string> = {
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
  Sunday: 'Sun',
};

export function normalizeDay(raw?: string | null): DayOfWeek | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;

  if (cleaned.startsWith('mon')) return 'Monday';
  if (cleaned.startsWith('tue')) return 'Tuesday';
  if (cleaned.startsWith('wed')) return 'Wednesday';
  if (cleaned.startsWith('thu')) return 'Thursday';
  if (cleaned.startsWith('fri')) return 'Friday';
  if (cleaned.startsWith('sat')) return 'Saturday';
  if (cleaned.startsWith('sun')) return 'Sunday';

  return null;
}

export function formatDayShort(raw?: string | null): string | null {
  const day = normalizeDay(raw);
  return day ? DAY_SHORT[day] : null;
}

/**
 * Parses 24-hour ("20:00", "08:30:00"), 12-hour ("8:15 PM", "8pm"),
 * or ISO datetime strings (such as Google Sheets time cells) into minutes since midnight.
 */
export function parseTimeToMinutes(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Handle ISO timestamp strings exported from Google Sheets time cells
  if (trimmed.includes('T') && !Number.isNaN(Date.parse(trimmed))) {
    const parsedDate = new Date(trimmed);
    const hours = parsedDate.getHours();
    const minutes = parsedDate.getMinutes();
    if (!Number.isNaN(hours) && !Number.isNaN(minutes)) {
      return hours * 60 + minutes;
    }
  }

  // Match 12-hour time like "8:15 PM", "8 PM", "12:30am"
  const twelveHourMatch = trimmed.match(
    /^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)$/i
  );
  if (twelveHourMatch) {
    let hours = Number(twelveHourMatch[1]);
    const minutes = twelveHourMatch[2] ? Number(twelveHourMatch[2]) : 0;
    const meridiem = twelveHourMatch[3].toLowerCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      return null;
    }
    if (meridiem === 'am') {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
    return hours * 60 + minutes;
  }

  // Match 24-hour time like "20:00", "8:30", "20:15:00"
  const twentyFourHourMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (twentyFourHourMatch) {
    const hours = Number(twentyFourHourMatch[1]);
    const minutes = Number(twentyFourHourMatch[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return null;
    }
    return hours * 60 + minutes;
  }

  return null;
}

export function formatMinutesTo12Hour(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hours24 = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const meridiem = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const paddedMinutes = minutes.toString().padStart(2, '0');
  return `${hours12}:${paddedMinutes} ${meridiem}`;
}

export function formatTimeDisplay(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const mins = parseTimeToMinutes(raw);
  if (mins === null) return raw.trim();
  return formatMinutesTo12Hour(mins);
}

/**
 * Converts a stored time string ("8:00 PM" or "20:00") into "HH:MM" for <input type="time">.
 */
export function toTimeInputValue(raw?: string | null): string {
  const mins = parseTimeToMinutes(raw);
  if (mins === null) return '';
  const hours = Math.floor(mins / 60)
    .toString()
    .padStart(2, '0');
  const minutes = (mins % 60).toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

export interface ScheduleSummary {
  medianDay: DayOfWeek | null;
  medianDayShort: string | null;
  mostPopularDay: DayOfWeek | null;
  mostPopularDayCount: number;
  medianTimeMinutes: number | null;
  medianTimeFormatted: string | null;
  dayCount: number;
  timeCount: number;
  responseCount: number;
}

export function computeScheduleSummary(
  participants: Participant[]
): ScheduleSummary {
  const dayNumbers: number[] = [];
  const dayFrequency = new Map<DayOfWeek, number>();
  const timeMinutes: number[] = [];
  let responseCount = 0;

  for (const participant of participants) {
    const day = normalizeDay(participant.preferredDay);
    const mins = parseTimeToMinutes(participant.preferredTime);

    if (day || mins !== null) {
      responseCount += 1;
    }

    if (day) {
      dayNumbers.push(DAY_TO_NUM[day]);
      dayFrequency.set(day, (dayFrequency.get(day) ?? 0) + 1);
    }

    if (mins !== null) {
      timeMinutes.push(mins);
    }
  }

  // Median Day (Mon = 1 .. Sun = 7)
  let medianDay: DayOfWeek | null = null;
  if (dayNumbers.length > 0) {
    dayNumbers.sort((a, b) => a - b);
    const mid = Math.floor(dayNumbers.length / 2);
    const medianNum =
      dayNumbers.length % 2 === 1
        ? dayNumbers[mid]
        : Math.floor((dayNumbers[mid - 1] + dayNumbers[mid]) / 2);
    medianDay = NUM_TO_DAY[medianNum] ?? null;
  }

  // Most Popular Day (mode)
  let mostPopularDay: DayOfWeek | null = null;
  let mostPopularDayCount = 0;
  for (const day of DAYS_OF_WEEK) {
    const count = dayFrequency.get(day) ?? 0;
    if (count > mostPopularDayCount) {
      mostPopularDayCount = count;
      mostPopularDay = day;
    } else if (
      count === mostPopularDayCount &&
      count > 0 &&
      day === medianDay
    ) {
      // If tied for most popular and medianDay is one of the tied leaders, avoid noisy mismatch
      mostPopularDay = day;
    }
  }

  // Median Time (minutes since midnight)
  let medianTimeMinutes: number | null = null;
  let medianTimeFormatted: string | null = null;
  if (timeMinutes.length > 0) {
    timeMinutes.sort((a, b) => a - b);
    const mid = Math.floor(timeMinutes.length / 2);
    medianTimeMinutes =
      timeMinutes.length % 2 === 1
        ? timeMinutes[mid]
        : Math.round((timeMinutes[mid - 1] + timeMinutes[mid]) / 2);
    medianTimeFormatted = formatMinutesTo12Hour(medianTimeMinutes);
  }

  return {
    medianDay,
    medianDayShort: medianDay ? DAY_SHORT[medianDay] : null,
    mostPopularDay,
    mostPopularDayCount,
    medianTimeMinutes,
    medianTimeFormatted,
    dayCount: dayNumbers.length,
    timeCount: timeMinutes.length,
    responseCount,
  };
}
