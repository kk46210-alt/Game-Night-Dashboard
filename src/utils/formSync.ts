import { RsvpStatus } from '../types';
import { normalizeDay, toDateInputValue, toTimeInputValue } from './scheduleStats';

export interface ImportedParticipant {
  username: string;
  status: RsvpStatus;
  games: string[];
  notes: string;
  preferredDate: string;
  preferredDay: string;
  preferredTime: string;
}

export function isValidHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function syncGamesToGoogleForm(
  webAppUrl: string,
  gameNames: string[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  const trimmed = webAppUrl.trim();
  if (!isValidHttpUrl(trimmed)) {
    return { ok: false, error: 'Please enter a valid http(s) Web App URL.' };
  }

  try {
    await fetch(trimmed, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({ games: gameNames }),
    });
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Network error while reaching Google Apps Script.';
    return { ok: false, error: message };
  }
}

function findFieldValue(
  row: Record<string, unknown>,
  candidateKeys: string[]
): unknown {
  const entries = Object.entries(row);
  for (const candidate of candidateKeys) {
    const normalizedCandidate = candidate.toLowerCase();
    const exact = entries.find(
      ([key]) => key.trim().toLowerCase() === normalizedCandidate
    );
    if (
      exact &&
      exact[1] !== undefined &&
      exact[1] !== null &&
      String(exact[1]).trim() !== ''
    ) {
      return exact[1];
    }
  }
  for (const candidate of candidateKeys) {
    const normalizedCandidate = candidate.toLowerCase();
    const partial = entries.find(([key]) =>
      key.trim().toLowerCase().includes(normalizedCandidate)
    );
    if (
      partial &&
      partial[1] !== undefined &&
      partial[1] !== null &&
      String(partial[1]).trim() !== ''
    ) {
      return partial[1];
    }
  }
  return undefined;
}

function parseStatus(raw: unknown): RsvpStatus {
  const text = String(raw ?? '').trim().toLowerCase();
  if (
    text.includes('interest') ||
    text.includes('maybe') ||
    text.includes('tentative')
  ) {
    return 'interested';
  }
  return 'attending';
}

function parseGames(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  const text = String(raw ?? '').trim();
  if (!text) return [];
  return text
    .split(/[,;\n]+/)
    .map((g) => g.trim())
    .filter(Boolean);
}

export async function fetchResponsesFromGoogleSheet(
  webAppUrl: string
): Promise<
  | { ok: true; participants: ImportedParticipant[] }
  | { ok: false; error: string }
> {
  const trimmed = webAppUrl.trim();
  if (!isValidHttpUrl(trimmed)) {
    return { ok: false, error: 'Please enter a valid http(s) Web App URL.' };
  }

  try {
    const response = await fetch(trimmed, {
      method: 'GET',
      redirect: 'follow',
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Endpoint returned HTTP ${response.status}. Check Web App deployment access.`,
      };
    }

    const data: unknown = await response.json();

    let rows: unknown[] = [];
    if (Array.isArray(data)) {
      rows = data;
    } else if (data && typeof data === 'object') {
      const obj = data as Record<string, unknown>;
      const candidate =
        obj.responses ?? obj.participants ?? obj.rows ?? obj.data ?? obj.items;
      if (Array.isArray(candidate)) {
        rows = candidate;
      }
    }

    const participants: ImportedParticipant[] = [];
    for (const item of rows) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;

      const rawUser = findFieldValue(row, [
        'Discord Username',
        'Discord Handle',
        'Username',
        'Discord',
        'Name',
      ]);
      const username = String(rawUser ?? '').trim();
      if (!username) continue;

      const rawStatus = findFieldValue(row, [
        'RSVP Status',
        'Status',
        'RSVP',
        'Attending',
      ]);
      const rawGames = findFieldValue(row, [
        'Suggested Games',
        'Chosen Games',
        'Game Poll',
        'Games',
        'Game',
      ]);
      const rawDate = findFieldValue(row, [
        'Preferred Date',
        'Best Date',
        'preferredDate',
        'Date',
      ]);
      const rawDay = findFieldValue(row, [
        'Preferred Day',
        'Best Day',
        'preferredDay',
        'Day',
      ]);
      const rawTime = findFieldValue(row, [
        'Preferred Start Time',
        'Preferred Time',
        'Start Time',
        'preferredTime',
        'Time',
      ]);
      const rawNotes = findFieldValue(row, [
        'Notes',
        'Additional Notes',
        'Comments',
        'Platform',
      ]);

      const rawDateStr = String(rawDate ?? '').trim();
      const parsedDate = toDateInputValue(rawDateStr) || rawDateStr;
      const parsedDay = normalizeDay(String(rawDay ?? '')) ?? String(rawDay ?? '').trim();
      const rawTimeStr = String(rawTime ?? '').trim();
      const normalizedTime = toTimeInputValue(rawTimeStr) || rawTimeStr;

      participants.push({
        username,
        status: parseStatus(rawStatus),
        games: parseGames(rawGames),
        notes: String(rawNotes ?? '').trim(),
        preferredDate: parsedDate,
        preferredDay: parsedDay,
        preferredTime: normalizedTime,
      });
    }

    return { ok: true, participants };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to fetch responses. Ensure your Apps Script Web App is deployed with access set to Anyone.';
    return { ok: false, error: message };
  }
}

export const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var payload = JSON.parse(e.postData.contents);
  var games = payload.games || [];
  var form = FormApp.openById('YOUR_GOOGLE_FORM_ID');
  var items = form.getItems(FormApp.ItemType.CHECKBOX);

  if (items.length > 0 && games.length > 0) {
    items[0].asCheckboxItem().setChoiceValues(games);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ status: 'ok', count: games.length }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  var sheet = SpreadsheetApp.openById('YOUR_GOOGLE_SHEET_ID').getSheets()[0];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    return ContentService
      .createTextOutput(JSON.stringify({ responses: [] }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  var headers = values[0];
  var responses = values.slice(1).map(function (row) {
    var entry = {};
    headers.forEach(function (header, idx) {
      var val = row[idx];
      if (val instanceof Date) {
        var h = String(header).toLowerCase();
        entry[String(header).trim()] = h.indexOf('time') !== -1
          ? Utilities.formatDate(val, Session.getScriptTimeZone(), 'HH:mm')
          : Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      } else {
        entry[String(header).trim()] = val;
      }
    });
    return entry;
  });

  return ContentService
    .createTextOutput(JSON.stringify({ responses: responses }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
