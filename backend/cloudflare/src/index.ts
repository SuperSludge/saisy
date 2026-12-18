import { parseDayDetails, parseOverview, toSkiDay, type ParsedAxessDay } from '../../../src/core/axess/axess-parser';

interface Env { FRONTEND_ORIGIN?: string; }
const AXESS_SEARCH_URL = 'https://kv.axess-ag.at/golm/de/search.php';
const MAX_DAYS_PER_REQUEST = 120;

function corsHeaders(origin: string, allowedOrigin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin === allowedOrigin ? origin : 'null',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
    'Vary': 'Origin'
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') ?? '';
    const allowedOrigin = env.FRONTEND_ORIGIN ?? 'https://supersludge.github.io';
    const headers = corsHeaders(origin, allowedOrigin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (origin && origin !== allowedOrigin) return Response.json({ error: 'Origin not allowed.' }, { status: 403, headers });
    if (url.pathname === '/health' && request.method === 'GET') return Response.json({ status: 'ok' }, { headers });
    if (url.pathname === '/api/axess/golm/search' && request.method === 'GET') return proxySearchPage(headers);
    if (url.pathname === '/api/axess/golm/search' && request.method === 'POST') return searchByWtp(request, headers);
    return Response.json({ error: 'Not found.' }, { status: 404, headers });
  }
};

async function proxySearchPage(headers: Record<string, string>): Promise<Response> {
  try {
    const upstream = await fetch(AXESS_SEARCH_URL, { headers: { Accept: 'text/html' }, redirect: 'follow' });
    const html = await upstream.text();
    return Response.json({ upstreamStatus: upstream.status, contentType: upstream.headers.get('content-type'), html },
      { headers: { ...headers, 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Axess konnte nicht erreicht werden.' }, { status: 502, headers });
  }
}

async function searchByWtp(request: Request, headers: Record<string, string>): Promise<Response> {
  try {
    const body = await request.json() as { chipId?: unknown; chipIdCrc?: unknown; acceptId?: unknown };
    const chipId = validateField(body.chipId, 8);
    const chipIdCrc = validateField(body.chipIdCrc, 3);
    const acceptId = validateField(body.acceptId, 3);
    if (!chipId || !chipIdCrc || !acceptId) {
      return Response.json({ error: 'Bitte alle drei WTP-Felder vollständig ausfüllen.' }, { status: 400, headers });
    }

    const landing = await fetch(AXESS_SEARCH_URL, { headers: { Accept: 'text/html' }, redirect: 'follow' });
    const cookieHeader = landing.headers.get('set-cookie');
    const cookie = cookieHeader?.split(/,(?=\s*[^;,]+=)/).map(part => part.split(';', 1)[0]).join('; ');
    const form = new URLSearchParams({ search: 'wtp', szChipID: chipId, szChipIDCRC: chipIdCrc, szAcceptID: acceptId });
    const upstream = await fetch(AXESS_SEARCH_URL, {
      method: 'POST',
      headers: { Accept: 'text/html', 'Content-Type': 'application/x-www-form-urlencoded', ...(cookie ? { Cookie: cookie } : {}) },
      body: form.toString(),
      redirect: 'follow'
    });
    const html = await upstream.text();
    if (!upstream.ok) return Response.json({ error: `Axess antwortete mit HTTP ${upstream.status}.` }, { status: 502, headers });

    const overview = parseOverview(html, AXESS_SEARCH_URL);
    if (!overview.length) {
      return Response.json({ error: 'Axess antwortete, aber es wurden keine Tageszeilen erkannt.', upstreamStatus: upstream.status,
        htmlPreview: html.slice(0, 3500) }, { status: 422, headers: { ...headers, 'Cache-Control': 'no-store' } });
    }

    const uniqueDays = [...new Map(overview.map(record => [record.date, record])).values()].slice(0, MAX_DAYS_PER_REQUEST);
    const days: ParsedAxessDay[] = await Promise.all(uniqueDays.map(async record => {
      try {
        const detail = await fetch(record.detailUrl, {
          headers: { Accept: 'text/html', ...(cookie ? { Cookie: cookie } : {}) },
          redirect: 'follow'
        });
        if (!detail.ok) return fallbackDay(record, 'fetch-failed');
        const detailHtml = await detail.text();
        const rides = parseDayDetails(detailHtml, record.date);
        if (!rides.length) return fallbackDay(record, 'no-rides-found');
        return { ...toSkiDay(record.date, rides), detailUrl: record.detailUrl, detailStatus: 'parsed' };
      } catch {
        return fallbackDay(record, 'fetch-failed');
      }
    }));

    return Response.json({
      upstreamStatus: upstream.status,
      contentType: upstream.headers.get('content-type'),
      overviewRecordCount: overview.length,
      days,
      truncated: overview.length > MAX_DAYS_PER_REQUEST
    }, { headers: { ...headers, 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Die Axess-Suche oder das Auslesen der Tagesdetails ist fehlgeschlagen.' }, { status: 502, headers });
  }
}

function fallbackDay(record: ReturnType<typeof parseOverview>[number], detailStatus: 'no-rides-found' | 'fetch-failed'): ParsedAxessDay {
  const timestamp = `${record.date}T${record.time.length === 5 ? record.time + ':00' : record.time}`;
  return {
    date: record.date,
    detailUrl: record.detailUrl,
    rides: [{ timestamp, liftId: record.liftId, liftName: record.liftName,
      verticalMetres: record.verticalMetres, durationSeconds: record.durationSeconds }],
    totalVerticalMetres: record.verticalMetres ?? 0,
    detailStatus
  };
}

function validateField(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized && normalized.length <= maxLength ? normalized : null;
}
