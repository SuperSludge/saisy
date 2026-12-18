# Cloudflare Worker adapter

This folder contains the hosting-specific HTTP adapter. Domain models and
Axess parsing live under `src/core` and remain independent of Cloudflare.

## Deploy

1. Create a Cloudflare account and open Workers & Pages.
2. Create a Worker named `saisy-axess-proxy`.
3. Deploy this source with Wrangler or the Cloudflare dashboard.
4. Keep `FRONTEND_ORIGIN` set to `https://supersludge.github.io`.
5. The frontend uses the deployed Worker URL as a constant.

## Endpoint

- `POST /api/axess/golm/search` — submits the three WTP fields to Axess,
  reads the usage overview and fetches the individual ski-day details.
- `OPTIONS` — browser CORS preflight for the POST request.

The temporary GET endpoint that returned the Axess search page for manual
testing has been removed. The Worker does not persist WTP access values.
Never log access values.

## Local development

```sh
npx wrangler dev
```
