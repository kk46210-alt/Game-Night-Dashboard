import { RsvpStatus } from '../types';
import {
  normalizeDay,
  parseTimeToMinutes,
  toDateInputValue,
  toTimeInputValue,
} from './scheduleStats';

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

export function isGoogleFormUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      (parsed.hostname === 'docs.google.com' &&
        parsed.pathname.startsWith('/forms/')) ||
      parsed.hostname === 'forms.gle'
    );
  } catch {
    return false;
  }
}

export function extractGoogleSheetCsvUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.hostname !== 'docs.google.com') return null;

    // Already a published CSV or gviz CSV URL
    if (
      parsed.pathname.includes('/spreadsheets/') &&
      (parsed.searchParams.get('output') === 'csv' ||
        parsed.searchParams.get('tqx')?.includes('csv'))
    ) {
      return parsed.toString();
    }

    const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!match) return null;

    const sheetId = match[1];
    const hashGid = parsed.hash.match(/gid=(\d+)/)?.[1];
    const gid = parsed.searchParams.get('gid') || hashGid;
    const gidQuery = gid ? `&gid=${encodeURIComponent(gid)}` : '';
    return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv${gidQuery}`;
  } catch {
    return null;
  }
}

function isAppsScriptDevUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.endsWith('/dev')
    );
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

  if (isGoogleFormUrl(trimmed)) {
    return {
      ok: false,
      error:
        'Pushing games requires a Google Apps Script Web App (/exec) URL, not the Google Form link.',
    };
  }

  if (extractGoogleSheetCsvUrl(trimmed)) {
    return {
      ok: false,
      error:
        'Google Sheet links can pull responses, but pushing poll games requires an Apps Script Web App (/exec) URL.',
    };
  }

  if (isAppsScriptDevUrl(trimmed)) {
    return {
      ok: false,
      error:
        'Use the deployed /exec Web App URL (from Deploy → New deployment), not the /dev test URL.',
    };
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
      err instanceof Error
        ? err.message
        : 'Network error while reaching Google Apps Script.';
    return { ok: false, error: message };
  }
}

/**
 * RFC-4180 compliant CSV parser that handles quoted fields, commas inside quotes,
 * escaped double quotes (""), and multiline cells.
 */
function parseCsvToObjects(csvText: string): Record<string, string>[] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const cleaned = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (char === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  const objects: Record<string, string>[] = [];

  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    if (values.every((v) => v.trim() === '')) continue;
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      if (!header) return;
      obj[header] = (values[idx] ?? '').trim();
    });
    objects.push(obj);
  }

  return objects;
}

function isTimestampKey(key: string): boolean {
  const lower = key.trim().toLowerCase();
  return (
    lower === 'timestamp' ||
    lower === 'submitted at' ||
    lower === 'submission time' ||
    lower === 'response time'
  );
}

function findFieldMatch(
  row: Record<string, unknown>,
  candidateKeys: string[],
  options?: { excludeTimestamp?: boolean }
): { key: string; value: unknown } | null {
  const entries = Object.entries(row).filter(([key]) =>
    options?.excludeTimestamp ? !isTimestampKey(key) : true
  );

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
      return { key: exact[0], value: exact[1] };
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
      return { key: partial[0], value: partial[1] };
    }
  }

  return null;
}

function parseStatus(raw: unknown): RsvpStatus {
  const text = String(raw ?? '').trim().toLowerCase();
  if (
    text.includes('interest') ||
    text.includes('maybe') ||
    text.includes('tentative') ||
    text.includes('unsure')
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

function extractDateAndTimeFromCombined(
  rawValue: string
): { date: string; time: string } {
  const trimmed = rawValue.trim();
  if (!trimmed) return { date: '', time: '' };

  // Handle "YYYY-MM-DD HH:MM" or "YYYY-MM-DDTHH:MM"
  const isoDateTime = trimmed.match(
    /^(\d{4}-\d{1,2}-\d{1,2})[T\s]+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:am|pm))?)/i
  );
  if (isoDateTime) {
    return {
      date: toDateInputValue(isoDateTime[1]),
      time: toTimeInputValue(isoDateTime[2]),
    };
  }

  // Handle "MM/DD/YYYY HH:MM AM/PM"
  const slashDateTime = trimmed.match(
    /^(\d{1,2}\/\d{1,2}\/\d{2,4})\s+(\d{1,2}(?::\d{2})?(?::\d{2})?\s*(?:am|pm)?)/i
  );
  if (slashDateTime) {
    return {
      date: toDateInputValue(slashDateTime[1]),
      time: toTimeInputValue(slashDateTime[2]),
    };
  }

  return { date: '', time: '' };
}

function mapRowsToParticipants(rows: unknown[]): ImportedParticipant[] {
  const participants: ImportedParticipant[] = [];

  for (let idx = 0; idx < rows.length; idx++) {
    const item = rows[idx];
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;

    const userMatch = findFieldMatch(
      row,
      [
        'Discord Username',
        'Discord Handle',
        'Discord Tag',
        'Discord Name',
        'Discord',
        'Username',
        'Gamertag',
        'Gamer Tag',
        'Handle',
        'Player',
        'Your Name',
        'Name',
        'Email Address',
        'Email',
      ],
      { excludeTimestamp: true }
    );

    const statusMatch = findFieldMatch(
      row,
      ['RSVP Status', 'RSVP', 'Status', 'Attending', 'Are you attending', 'Going'],
      { excludeTimestamp: true }
    );
    const gamesMatch = findFieldMatch(
      row,
      [
        'Suggested Games',
        'Chosen Games',
        'Game Poll',
        'Which games',
        'What games',
        'Games',
        'Game',
      ],
      { excludeTimestamp: true }
    );
    const dateMatch = findFieldMatch(
      row,
      [
        'Preferred Date',
        'Best Date',
        'preferredDate',
        'Date and Time',
        'Date & Time',
        'Date',
      ],
      { excludeTimestamp: true }
    );
    const dayMatch = findFieldMatch(
      row,
      ['Preferred Day', 'Best Day', 'preferredDay', 'Day of Week', 'Day'],
      { excludeTimestamp: true }
    );
    const timeMatch = findFieldMatch(
      row,
      [
        'Preferred Start Time',
        'Preferred Time',
        'Start Time',
        'Best Time',
        'preferredTime',
        'What time',
        'Time',
      ],
      { excludeTimestamp: true }
    );
    const notesMatch = findFieldMatch(
      row,
      ['Notes', 'Additional Notes', 'Comments', 'Platform', 'Anything else'],
      { excludeTimestamp: true }
    );

    const usedKeys = new Set<string>(
      [
        userMatch?.key,
        statusMatch?.key,
        gamesMatch?.key,
        dateMatch?.key,
        dayMatch?.key,
        timeMatch?.key,
        notesMatch?.key,
      ].filter((k): k is string => Boolean(k))
    );

    let username = String(userMatch?.value ?? '').trim();
    if (!username) {
      // Fallback: pick first non-empty non-timestamp column not already mapped
      const fallbackEntry = Object.entries(row).find(
        ([key, val]) =>
          !isTimestampKey(key) &&
          !usedKeys.has(key) &&
          val !== undefined &&
          val !== null &&
          String(val).trim() !== ''
      );
      if (fallbackEntry) {
        username = String(fallbackEntry[1]).trim();
      }
    }

    const rawDateStr = String(dateMatch?.value ?? '').trim();
    const rawDayStr = String(dayMatch?.value ?? '').trim();
    const rawTimeStr = String(timeMatch?.value ?? '').trim();

    let parsedDate = '';
    let parsedTime = '';

    // Check if the date field actually contains both date and time
    const combinedFromDate = extractDateAndTimeFromCombined(rawDateStr);
    if (combinedFromDate.date) {
      parsedDate = combinedFromDate.date;
      if (!rawTimeStr && combinedFromDate.time) {
        parsedTime = combinedFromDate.time;
      }
    } else {
      parsedDate = toDateInputValue(rawDateStr) || rawDateStr;
    }

    if (!parsedTime && rawTimeStr) {
      const combinedFromTime = extractDateAndTimeFromCombined(rawTimeStr);
      if (combinedFromTime.time) {
        parsedTime = combinedFromTime.time;
        if (!parsedDate && combinedFromTime.date) {
          parsedDate = combinedFromTime.date;
        }
      } else {
        parsedTime =
          parseTimeToMinutes(rawTimeStr) !== null
            ? toTimeInputValue(rawTimeStr)
            : rawTimeStr;
      }
    }

    const parsedDay = normalizeDay(rawDayStr) ?? rawDayStr;
    const games = parseGames(gamesMatch?.value);
    const notes = String(notesMatch?.value ?? '').trim();
    const status = parseStatus(statusMatch?.value);

    // If a row is completely empty except timestamp, skip it
    if (
      !username &&
      games.length === 0 &&
      !parsedDate &&
      !parsedDay &&
      !parsedTime &&
      !notes
    ) {
      continue;
    }

    participants.push({
      username: username || `Response #${idx + 1}`,
      status,
      games,
      notes,
      preferredDate: parsedDate,
      preferredDay: parsedDay,
      preferredTime: parsedTime,
    });
  }

  return participants;
}

export async function fetchResponsesFromGoogleSheet(
  syncUrl: string
): Promise<
  | { ok: true; participants: ImportedParticipant[] }
  | { ok: false; error: string }
> {
  const trimmed = syncUrl.trim();
  if (!isValidHttpUrl(trimmed)) {
    return {
      ok: false,
      error:
        'Please enter a valid Apps Script Web App (/exec) URL or shared Google Sheet URL.',
    };
  }

  if (isGoogleFormUrl(trimmed)) {
    return {
      ok: false,
      error:
        'That is a Google Form link — paste it in the top "Google Form URL" box instead. To pull responses, paste your Apps Script (/exec) URL or your linked Google Sheet URL here.',
    };
  }

  if (isAppsScriptDevUrl(trimmed)) {
    return {
      ok: false,
      error:
        'That is an Apps Script test (/dev) URL, which cannot be accessed externally. In Apps Script, click Deploy → New deployment and copy the URL ending in /exec.',
    };
  }

  // Path 1: Direct Google Sheet link (shared as "Anyone with the link can view")
  const sheetCsvUrl = extractGoogleSheetCsvUrl(trimmed);
  if (sheetCsvUrl) {
    try {
      const response = await fetch(sheetCsvUrl, {
        method: 'GET',
        redirect: 'follow',
        credentials: 'omit',
      });

      if (!response.ok) {
        return {
          ok: false,
          error: `Google Sheet returned HTTP ${response.status}. Make sure the Sheet is shared as "Anyone with the link" (Viewer).`,
        };
      }

      const text = await response.text();
      const trimmedBody = text.trimStart();
      if (
        trimmedBody.startsWith('<!DOCTYPE') ||
        trimmedBody.startsWith('<html') ||
        trimmedBody.includes('accounts.google.com/ServiceLogin')
      ) {
        return {
          ok: false,
          error:
            'That Google Sheet is private. Open the Sheet → Share → General access → "Anyone with the link" (Viewer), then try Sync Responses again.',
        };
      }

      const rows = parseCsvToObjects(text);
      return { ok: true, participants: mapRowsToParticipants(rows) };
    } catch {
      return {
        ok: false,
        error:
          'Could not read the Google Sheet. Make sure Share → General access is set to "Anyone with the link" (Viewer).',
      };
    }
  }

  // Path 2: Google Apps Script Web App (/exec) or custom JSON endpoint
  try {
    const requestUrl = new URL(trimmed);
    requestUrl.searchParams.set('_t', String(Date.now()));

    const response = await fetch(requestUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      credentials: 'omit',
    });

    const rawText = await response.text();

    if (!response.ok) {
      return {
        ok: false,
        error: `Endpoint returned HTTP ${response.status}. Check your Apps Script deployment access is set to "Anyone".`,
      };
    }

    const bodyStart = rawText.trimStart();
    if (bodyStart.startsWith('<')) {
      const lower = rawText.toLowerCase();
      if (lower.includes('servicelogin') || lower.includes('accounts.google.com')) {
        return {
          ok: false,
          error:
            'Your Apps Script requires Google sign-in. In Apps Script click Deploy → Manage deployments → Edit → set "Who has access" to "Anyone" → Deploy.',
        };
      }
      if (lower.includes('doget')) {
        return {
          ok: false,
          error:
            'Your Apps Script is missing the doGet() function. Copy the updated script template below, paste it into Apps Script, and deploy a New version.',
        };
      }
      return {
        ok: false,
        error:
          'Apps Script returned an error page instead of JSON. Paste the updated script template below, save, and create a New version under Deploy → Manage deployments.',
      };
    }

    let data: unknown;
    try {
      data = JSON.parse(rawText);
    } catch {
      return {
        ok: false,
        error:
          'The sync URL did not return valid JSON. Make sure you deployed the Apps Script template below as a Web App.',
      };
    }

    if (
      data &&
      typeof data === 'object' &&
      'error' in data &&
      (data as Record<string, unknown>).error
    ) {
      return {
        ok: false,
        error: `Apps Script error: ${String((data as Record<string, unknown>).error)}`,
      };
    }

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

    return { ok: true, participants: mapRowsToParticipants(rows) };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const isCorsOrNetwork =
      rawMsg.toLowerCase().includes('failed to fetch') ||
      rawMsg.toLowerCase().includes('load failed') ||
      rawMsg.toLowerCase().includes('networkerror');

    if (isCorsOrNetwork) {
      return {
        ok: false,
        error:
          'Blocked by Google Apps Script (CORS or script crash). Check that: (1) "Who has access" is set to "Anyone", (2) you pasted the updated script with doGet() and saved a New version under Deploy → Manage deployments, and (3) no placeholder IDs remain.',
      };
    }

    return {
      ok: false,
      error:
        rawMsg ||
        'Unable to fetch responses. Ensure your Apps Script Web App is deployed with access set to Anyone.',
    };
  }
}

export const APPS_SCRIPT_SNIPPET = `// Leave FORM_ID blank if you opened Apps Script from inside your Google Form (⋮ → Apps Script).
// If you opened script.google.com separately, paste your Form ID between the quotes.
var FORM_ID = '';

function getForm_() {
  if (FORM_ID && FORM_ID !== 'YOUR_GOOGLE_FORM_ID') {
    return FormApp.openById(FORM_ID);
  }
  var activeForm = FormApp.getActiveForm();
  if (activeForm) return activeForm;
  throw new Error('Set FORM_ID at the top of the script to your Google Form ID.');
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Push poll games from dashboard -> Google Form
function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var games = payload.games || [];
    if (!games.length) return jsonResponse_({ status: 'ok', count: 0 });

    var form = getForm_();
    var allItems = form.getItems();
    var target = null;

    for (var i = 0; i < allItems.length; i++) {
      var item = allItems[i];
      var type = item.getType();
      var isChoice =
        type === FormApp.ItemType.CHECKBOX ||
        type === FormApp.ItemType.MULTIPLE_CHOICE ||
        type === FormApp.ItemType.LIST;
      if (!isChoice) continue;
      if (!target) target = item;
      if (item.getTitle().toLowerCase().indexOf('game') !== -1) {
        target = item;
        break;
      }
    }

    if (target) {
      var t = target.getType();
      if (t === FormApp.ItemType.CHECKBOX) target.asCheckboxItem().setChoiceValues(games);
      else if (t === FormApp.ItemType.MULTIPLE_CHOICE) target.asMultipleChoiceItem().setChoiceValues(games);
      else if (t === FormApp.ItemType.LIST) target.asListItem().setChoiceValues(games);
    }

    return jsonResponse_({ status: 'ok', count: games.length });
  } catch (err) {
    return jsonResponse_({ error: String(err) });
  }
}

// Pull responses directly from your Google Form -> dashboard (no Sheet ID needed!)
function doGet() {
  try {
    var form = getForm_();
    var formResponses = form.getResponses();
    var responses = formResponses.map(function (resp) {
      var entry = { Timestamp: resp.getTimestamp().toISOString() };
      var email = resp.getRespondentEmail();
      if (email) entry['Email'] = email;

      resp.getItemResponses().forEach(function (ir) {
        var title = String(ir.getItem().getTitle() || '').trim();
        if (!title) return;
        var val = ir.getResponse();
        entry[title] = Array.isArray(val) ? val.join(', ') : String(val || '');
      });
      return entry;
    });

    return jsonResponse_({ responses: responses });
  } catch (err) {
    return jsonResponse_({ error: String(err) });
  }
}`;
