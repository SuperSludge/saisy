interface Env {
  FRONTEND_ORIGIN?: string;
}

const AXESS_SEARCH_URL = 'https://kv.axess-ag.at/golm/de/search.php';

function corsHeaders(origin: string, allowedOrigin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin === allowedOrigin ? origin : 'null',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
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

    return Response.json({ error: 'Not found.' }, { status: 404, headers });
  }
};
