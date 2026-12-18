interface Env {
  FRONTEND_ORIGIN?: string;
}

const AXESS_SEARCH_URL = 'https://kv.axess-ag.at/golm/de/search.php';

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

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    if (origin && origin !== allowedOrigin) {
      return Response.json({ error: 'Origin not allowed.' }, { status: 403, headers });
    }

    if (url.pathname === '/health' && request.method === 'GET') {
      return Response.json({ status: 'ok' }, { headers });
    }

    if (url.pathname === '/api/axess/golm/search' && request.method === 'GET') {
      return proxySearchPage(headers);
    }

    if (url.pathname === '/api/axess/golm/search' && request.method === 'POST') {
      return searchByWtp(request, headers);
    }

    return Response.json({ error: 'Not found.' }, { status: 404, headers });
  }
};

async function proxySearchPage(headers: Record<string, string>): Promise<Response> {
  try {
    const upstream = await fetch(AXESS_SEARCH_URL, {
      headers: { Accept: 'text/html' },
      redirect: 'follow'
    });
    const html = await upstream.text();

    return Response.json({
      upstreamStatus: upstream.status,
      upstreamStatusText: upstream.statusText,
      contentType: upstream.headers.get('content-type'),
      html
    }, {
      headers: { ...headers, 'Cache-Control': 'no-store' }
    });
  } catch {
    return Response.json(
      { error: 'Axess could not be reached by the backend.' },
      { status: 502, headers }
    );
  }
}

async function searchByWtp(
  request: Request,
  headers: Record<string, string>
): Promise<Response> {
  try {
    const body = await request.json() as {
      chipId?: unknown;
      chipIdCrc?: unknown;
      acceptId?: unknown;
    };

    const chipId = validateField(body.chipId, 8);
    const chipIdCrc = validateField(body.chipIdCrc, 3);
    const acceptId = validateField(body.acceptId, 3);

    if (!chipId || !chipIdCrc || !acceptId) {
      return Response.json(
        { error: 'Bitte alle drei WTP-Felder vollständig ausfüllen.' },
        { status: 400, headers }
      );
    }

    // Fetch the form first. This also establishes a session if Axess requires one.
    const landing = await fetch(AXESS_SEARCH_URL, {
      headers: { Accept: 'text/html' },
      redirect: 'follow'
    });
    const cookieHeader = landing.headers.get('set-cookie');
    const cookie = cookieHeader?.split(';', 1)[0];

    const form = new URLSearchParams({
      search: 'wtp',
      szChipID: chipId,
      szChipIDCRC: chipIdCrc,
      szAcceptID: acceptId
    });

    const upstream = await fetch(AXESS_SEARCH_URL, {
      method: 'POST',
      headers: {
        Accept: 'text/html',
        'Content-Type': 'application/x-www-form-urlencoded',
        ...(cookie ? { Cookie: cookie } : {})
      },
      body: form.toString(),
      redirect: 'follow'
    });
    const html = await upstream.text();

    return Response.json({
      upstreamStatus: upstream.status,
      upstreamStatusText: upstream.statusText,
      contentType: upstream.headers.get('content-type'),
      html
    }, {
      headers: { ...headers, 'Cache-Control': 'no-store' }
    });
  } catch {
    return Response.json(
      { error: 'Die Axess-Suche konnte nicht ausgeführt werden.' },
      { status: 502, headers }
    );
  }
}

function validateField(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) return null;
  return normalized;
}
