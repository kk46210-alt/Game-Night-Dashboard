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
 * Formats an ISO date string ("2026-01-02") into a readable date like "Fri, Jan 2".
 * Also handles fallback weekday names or freeform date text cleanly.
 */
export function formatDateDisplay(rawDate?: string | null, fallbackDay?: string | null): string | null {
  const trimmed = (rawDate ?? '').trim();
  if (trimmed) {
    const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) {
      const year = Number(isoMatch[1]);
      const month = Number(isoMatch[2]) - 1;
      const day = Number(isoMatch[3]);
      const localDate = new Date(year, month, day);
      if (!Number.isNaN(localDate.getTime())) {
        return localDate.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
      }
    }
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) {
      const d = new Date(parsed);
      return d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
    }
    return trimmed;
  }

  const normalized = normalizeDay(fallbackDay);
  if (normalized) return normalized;
  return (fallbackDay ?? '').trim() || null;
}

/**
 * Converts a date string into "YYYY-MM-DD" for <input type="date">.
 */
export function toDateInputValue(rawDate?: string | null): string {
  const trimmed = (rawDate ?? '').trim();
  if (!trimmed) return '';
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return '';
}

/**
 * Parses 24-hour ("20:00", "08:30:00"), 12-hour ("8:15 PM", "8pm"),
 * or ISO datetime strings into minutes since midnight.
 */
export function parseTimeToMinutes(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes('T') && !Number.isNaN(Date.parse(trimmed))) {
    const parsedDate = new Date(trimmed);
    const hours = parsedDate.getHours();
    const minutes = parsedDate.getMinutes();
    if (!Number.isNaN(hours) && !Number.isNaN(minutes)) {
      return hours * 60 + minutes;
    }
  }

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

export function formatParticipantDateTime(
  preferredDate?: string | null,
  preferredTime?: string | null,
  preferredDay?: string | null
): string | null {
  const dateLabel = formatDateDisplay(preferredDate, preferredDay);
  const timeLabel = formatTimeDisplay(preferredTime);
  if (dateLabel && timeLabel) return `${dateLabel} · ${timeLabel}`;
  if (dateLabel) return dateLabel;
  if (timeLabel) return timeLabel;
  return null;
}

export interface ScheduleSlotOption {
  key: string;
  dateLabel: string | null;
  timeLabel: string | null;
  fullLabel: string;
  sortKey: string;
  participants: { id: string; username: string; status: Participant['status'] }[];
  count: number;
  isUnanimous: boolean;
}

export interface ChosenSchedulesSummary {
  slots: ScheduleSlotOption[];
  topSlots: ScheduleSlotOption[];
  unanimousSlot: ScheduleSlotOption | null;
  totalRespondentsWithSchedule: number;
  totalParticipants: number;
}

/**
 * Aggregates every date and time slot chosen by participants,
 * ranking slots by how many participants chose each exact date & time
 * and identifying whether everyone picked the same slot.
 */
export function computeChosenSchedules(
  participants: Participant[]
): ChosenSchedulesSummary {
  const slotMap = new Map<string, ScheduleSlotOption>();
  let totalRespondentsWithSchedule = 0;

  for (const participant of participants) {
    const dateLabel = formatDateDisplay(
      participant.preferredDate,
      participant.preferredDay
    );
    const timeLabel = formatTimeDisplay(participant.preferredTime);

    if (!dateLabel && !timeLabel) {
      continue;
    }

    totalRespondentsWithSchedule += 1;

    const normalizedDateKey =
      toDateInputValue(participant.preferredDate) ||
      (dateLabel ? dateLabel.toLowerCase() : 'no-date');
    const mins = parseTimeToMinutes(participant.preferredTime);
    const normalizedTimeKey =
      mins !== null ? String(mins).padStart(4, '0') : (timeLabel?.toLowerCase() ?? 'no-time');

    const key = `${normalizedDateKey}__${normalizedTimeKey}`;
    const fullLabel =
      dateLabel && timeLabel
        ? `${dateLabel} · ${timeLabel}`
        : dateLabel ?? timeLabel ?? '';

    const existing = slotMap.get(key);
    if (existing) {
      existing.participants.push({
        id: participant.id,
        username: participant.username,
        status: participant.status,
      });
      existing.count = existing.participants.length;
    } else {
      slotMap.set(key, {
        key,
        dateLabel,
        timeLabel,
        fullLabel,
        sortKey: `${normalizedDateKey}_${normalizedTimeKey}`,
        participants: [
          {
            id: participant.id,
            username: participant.username,
            status: participant.status,
          },
        ],
        count: 1,
        isUnanimous: false,
      });
    }
  }

  const slots = Array.from(slotMap.values())
    .map((slot) => ({
      ...slot,
      isUnanimous:
        totalRespondentsWithSchedule > 0 &&
        slot.count === totalRespondentsWithSchedule &&
        slotMap.size === 1,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.sortKey.localeCompare(b.sortKey);
    });

  const maxCount = slots.length > 0 ? slots[0].count : 0;
  const topSlots = maxCount > 0 ? slots.filter((s) => s.count === maxCount) : [];
  const unanimousSlot =
    slots.length === 1 && totalRespondentsWithSchedule > 0 ? slots[0] : null;

  return {
    slots,
    topSlots,
    unanimousSlot,
    totalRespondentsWithSchedule,
    totalParticipants: participants.length,
  };
}
