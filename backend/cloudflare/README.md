# Cloudflare Worker adapter

This folder contains the hosting-specific HTTP adapter. Domain models and
Axess parsing live under `src/core` and remain independent of Cloudflare.

## Deploy

1. Create a Cloudflare account and open Workers & Pages.
2. Create a Worker named `saisy-axess-proxy`.
3. Deploy this source with Wrangler or the Cloudflare dashboard.
4. Keep `FRONTEND_ORIGIN` set to `https://supersludge.github.io`.
5. Configure the Worker URL in the Angular frontend.

## Endpoints

- `GET /health` — health check.
- `GET /api/axess/golm/search` — fetches the Axess search page server-side
  and returns its HTML inside JSON to avoid browser CORS restrictions.

The endpoint is read-only for now. The three WTP fields are not transmitted
or stored until the real Axess form and session behavior have been inspected.
Never log access values.

## Local development

```sh
npx wrangler dev
```
