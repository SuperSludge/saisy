import { Component } from '@angular/core';

interface AxessProxyResponse {
  upstreamStatus?: number;
  upstreamStatusText?: string;
  contentType?: string | null;
  html?: string;
  error?: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  template: `
    <main class="container">
      <h1>saisy</h1>
      <p class="subtitle">Ski Cost Optimizer</p>

      <section>
        <h2>Backend-Verbindung</h2>
        <p class="hint">
          Der Axess-Abruf läuft über einen Cloudflare Worker. Trage hier nach
          dessen Veröffentlichung die Worker-Adresse ein.
        </p>

        <label for="worker-url">Cloudflare-Worker-URL</label>
        <input
          id="worker-url"
          type="url"
          inputmode="url"
          autocomplete="url"
          placeholder="https://saisy-axess-proxy.DEIN-NAME.workers.dev"
          [value]="workerUrl"
          (input)="workerUrl = $any($event.target).value">

        <button (click)="loadAxessPage()" [disabled]="loading">
          {{ loading ? 'Lade ...' : 'Axess über Backend abrufen' }}
        </button>
      </section>

      <section>
        <h2>Axess-Zugang</h2>
        <p class="hint">
          Die drei WTP-Felder bleiben getrennt. Sie werden derzeit noch nicht
          übertragen, weil wir zuerst das tatsächliche Axess-Formular und den
          erforderlichen Session-Ablauf prüfen müssen.
        </p>
        <label for="wtp1">WTP-Feld 1</label>
        <input id="wtp1" type="text" autocomplete="off" [value]="wtp1"
          (input)="wtp1 = $any($event.target).value">
        <label for="wtp2">WTP-Feld 2</label>
        <input id="wtp2" type="text" autocomplete="off" [value]="wtp2"
          (input)="wtp2 = $any($event.target).value">
        <label for="wtp3">WTP-Feld 3</label>
        <input id="wtp3" type="text" autocomplete="off" [value]="wtp3"
          (input)="wtp3 = $any($event.target).value">
      </section>

      <section>
        <h2>Ergebnis</h2>
        <p>{{ status }}</p>
        <p class="hint" [hidden]="!details">{{ details }}</p>
        <pre>{{ response }}</pre>
      </section>
    </main>
  `
})
export class AppComponent {
  workerUrl = '';
  wtp1 = '';
  wtp2 = '';
  wtp3 = '';

  loading = false;
  status = 'Noch keine Anfrage durchgeführt.';
  details = '';
  response = '';

  async loadAxessPage(): Promise<void> {
    const baseUrl = this.workerUrl.trim().replace(/\/+$/, '');
    if (!baseUrl) {
      this.status = 'Worker-URL fehlt';
      this.details = 'Bitte zuerst die workers.dev-Adresse eintragen.';
      return;
    }

    try {
      new URL(baseUrl);
    } catch {
      this.status = 'Ungültige Worker-URL';
      this.details = 'Bitte eine vollständige https://-Adresse eintragen.';
      return;
    }

    this.loading = true;
    this.status = 'Rufe Axess über den Worker ab ...';
    this.details = '';
    this.response = '';

    try {
      const result = await fetch(`${baseUrl}/api/axess/golm/search`, {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });
      const payload = await result.json() as AxessProxyResponse;

      if (!result.ok) {
        throw new Error(payload.error ?? `Backend HTTP ${result.status}`);
      }

      if (typeof payload.html !== 'string') {
        throw new Error('Das Backend hat keine HTML-Seite zurückgegeben.');
      }

      const title = payload.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
        ?.replace(/\s+/g, ' ')
        .trim();

      this.status = `Backend erreichbar · Axess HTTP ${payload.upstreamStatus ?? 'unbekannt'}`;
      this.details = [
        payload.upstreamStatusText ?? '',
        payload.contentType ?? 'Content-Type unbekannt',
        `${payload.html.length.toLocaleString()} Zeichen HTML`,
        title ? `Seitentitel: ${title}` : ''
      ].filter(Boolean).join(' · ');
      this.response = payload.html.slice(0, 2500)
        + (payload.html.length > 2500 ? '\n\n… Ausgabe gekürzt …' : '');
    } catch (error) {
      this.status = 'Fehler beim Abruf';
      this.response = error instanceof Error ? error.message : String(error);
    } finally {
      this.loading = false;
    }
  }
}
