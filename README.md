# saisy

Ski Cost Optimizer — compare ski-day lift usage with the cheapest valid ticket.

## Current status

- Angular frontend is hosted on GitHub Pages.
- Axess access is being moved behind a small Cloudflare Worker to avoid browser CORS restrictions.
- The Worker currently performs a read-only fetch of the Golm Axess search page.
- WTP fields remain separate in the UI and are deliberately not transmitted yet.
- Axess HTML parsing and tariff calculation are not implemented until real page fixtures and the resort's exact ticket-validity rules are available.

## Frontend

The GitHub Pages app is published from `main` by `.github/workflows/deploy.yml`.

After deploying the Worker, open the app and enter its `https://...workers.dev` URL in the backend field.

## Cloudflare Worker

See [backend/cloudflare/README.md](backend/cloudflare/README.md).

The Worker exposes:

- `GET /health`
- `GET /api/axess/golm/search`

The second endpoint returns the upstream Axess status, content type and HTML. It is a diagnostic fetch, not yet an authenticated WTP request.

## Architecture

Domain types and parsing contracts live under `src/core`. Keep them independent of Angular, Cloudflare and browser APIs. The hosting adapter should only handle HTTP transport and pass HTML to the pure parser.

## Safety and privacy

Do not commit WTP values, session cookies, or personal Axess data. Do not log access credentials. The current Worker does not accept or persist WTP values.
