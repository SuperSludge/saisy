import type { LiftRide, SkiDay, SkiAreaVisit } from '../models/lift-ride';

export interface AxessOverviewRecord {
  readonly date: string;
  readonly detailUrl: string;
  readonly liftCode: string | null;
  readonly liftName: string;
  readonly time: string;
  readonly verticalMetres: number | null;
  readonly durationSeconds: number | null;
}

export interface ParsedAxessDay extends SkiDay {
  readonly detailUrl: string;
  readonly detailStatus: 'parsed' | 'no-rides-found' | 'fetch-failed';
}

function decodeHtml(value: string): string {
  return value
    .replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&bull;/gi, '•').replace(/&ouml;/gi, 'ö').replace(/&Ouml;/gi, 'Ö')
    .replace(/&auml;/gi, 'ä').replace(/&Auml;/gi, 'Ä')
    .replace(/&uuml;/gi, 'ü').replace(/&Uuml;/gi, 'Ü').replace(/&szlig;/gi, 'ß')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)));
}

function textOf(html: string): string {
  return decodeHtml(html.replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ').trim();
}

function cellsOf(rowHtml: string): string[] {
  return [...rowHtml.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(match => textOf(match[1]));
}

function dateToIso(value: string): string | null {
  const match = value.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/);
  return match ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : null;
}

function numberFrom(value: string): number | null {
  const match = value.replace(/\s/g, '').match(/-?[\d.]+(?:,\d+)?/);
  if (!match) return null;
  const normalized = match[0].includes(',') ? match[0].replace(/\./g, '').replace(',', '.') : match[0].replace(/\./g, '');
  const result = Number(normalized);
  return Number.isFinite(result) ? result : null;
}

function durationFrom(value: string): number | null {
  const match = value.match(/^(\d{1,3}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  return match[3] ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : Number(match[1]) * 60 + Number(match[2]);
}

function liftParts(value: string): { code: string | null; name: string } {
  const match = value.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  return { code: match?.[2] ?? null, name: (match?.[1] ?? value).trim() };
}

function rideFromCells(cells: string[], date: string, indexes: { lift: number; time: number; vertical: number; duration: number }): LiftRide | null {
  const lift = cells[indexes.lift] ?? '';
  const time = cells[indexes.time] ?? '';
  if (!lift || !/^\d{1,2}:\d{2}(?::\d{2})?$/.test(time)) return null;
  const parts = liftParts(lift);
  return {
    timestamp: `${date}T${time.length === 5 ? time + ':00' : time}`,
    liftCode: parts.code,
    liftName: parts.name || lift,
    verticalMetres: numberFrom(cells[indexes.vertical] ?? ''),
    durationSeconds: durationFrom(cells[indexes.duration] ?? '')
  };
}

/** Axess overview: one row and detail link for each recorded ski day. */
export function parseOverview(html: string, baseUrl: string): readonly AxessOverviewRecord[] {
  const records: AxessOverviewRecord[] = [];
  for (const row of html.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi)) {
    if (!/\blhi\b/i.test(row[1])) continue;
    const cells = cellsOf(row[2]);
    if (cells.length < 6) continue;
    const date = dateToIso(cells[1]);
    const time = cells[3].match(/\b\d{1,2}:\d{2}(?::\d{2})?\b/)?.[0];
    const href = row[2].match(/href\s*=\s*["']([^"']*detail\.php\?[^"']*)["']/i)?.[1];
    if (!date || !time || !href) continue;
    const lift = liftParts(cells[2]);
    records.push({
      date,
      detailUrl: new URL(href.replace(/&amp;/g, '&'), baseUrl).toString(),
      liftCode: lift.code,
      liftName: lift.name,
      time,
      verticalMetres: numberFrom(cells[4]),
      durationSeconds: durationFrom(cells[5])
    });
  }
  return records;
}

/** Detail parser uses column headings when present, with the observed Axess table layout as fallback. */
export function parseDayDetails(html: string, expectedDate: string): readonly LiftRide[] {
  const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
  let indexes = { lift: 1, time: 2, vertical: 3, duration: 4 };
  let headerIndex = -1;
  rows.forEach((row, index) => {
    const labels = cellsOf(row[1]).map(value => value.toLocaleLowerCase());
    const lift = labels.findIndex(value => /lift|anlage|bahn/.test(value));
    const time = labels.findIndex(value => /uhrzeit|zeit|time/.test(value));
    const vertical = labels.findIndex(value => /höhenmeter|hoehenmeter|vertical|meter/.test(value));
    const duration = labels.findIndex(value => /fahrzeit|dauer|duration/.test(value));
    if (lift >= 0 && time >= 0) {
      indexes = { lift, time, vertical: vertical >= 0 ? vertical : Math.max(lift, time) + 1,
        duration: duration >= 0 ? duration : Math.max(lift, time, vertical) + 1 };
      headerIndex = index;
    }
  });
  const rides: LiftRide[] = [];
  rows.forEach((row, index) => {
    if (index === headerIndex) return;
    const ride = rideFromCells(cellsOf(row[1]), expectedDate, indexes);
    if (ride) rides.push(ride);
  });
  return rides;
}

export function toSkiDay(date: string, rides: readonly LiftRide[], skiAreaId = 'golm'): SkiDay {
  const visit: SkiAreaVisit = {
    skiAreaId,
    rides,
    totalVerticalMetres: rides.reduce((sum, ride) => sum + (ride.verticalMetres ?? 0), 0)
  };
  return { date, visits: [visit] };
}
