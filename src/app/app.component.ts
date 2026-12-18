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
        <label for="worker-url">Cloudflare-Worker-URL</label>
        <input id="worker-url" type="url" inputmode="url" autocomplete="url"
          [value]="workerUrl" (input)="workerUrl = $any($event.target).value">
        <button (click)="loadAxessPage()" [disabled]="loading">Axess-Seite testen</button>
      </section>
      <section>
        <h2>Axess-Zugang</h2>
        <p class="hint">Die drei WTP-Felder werden getrennt übertragen und nicht im Repository gespeichert.</p>
        <label for="wtp1">WTP-Feld 1</label>
        <input id="wtp1" type="text" maxlength="8" autocomplete="off" [value]="wtp1"
          (input)="wtp1 = $any($event.target).value">
        <label for="wtp2">WTP-Feld 2</label>
        <input id="wtp2" type="text" maxlength="3" autocomplete="off" [value]="wtp2"
          (input)="wtp2 = $any($event.target).value">
        <label for="wtp3">WTP-Feld 3</label>
        <input id="wtp3" type="text" maxlength="3" autocomplete="off" [value]="wtp3"
          (input)="wtp3 = $any($event.target).value">
        <button (click)="searchAxess()" [disabled]="loading">
          {{ loading ? 'Suche läuft ...' : 'Axess-Ticket suchen' }}
        </button>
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
  workerUrl = 'https://saisy-axess-proxy.mathias-neyer.workers.dev';
  wtp1 = '';
  wtp2 = '';
  wtp3 = '';
  loading = false;
  status = 'Noch keine Anfrage durchgeführt.';
  details = '';
  response = '';

  async loadAxessPage(): Promise<void> {
    await this.requestAxess('GET');
  }

  async searchAxess(): Promise<void> {
    if (!this.wtp1.trim() || !this.wtp2.trim() || !this.wtp3.trim()) {
      this.status = 'WTP-Daten unvollständig';
      this.details = 'Bitte alle drei Felder ausfüllen.';
      return;
    }
    await this.requestAxess('POST');
  }

  private async requestAxess(method: 'GET' | 'POST'): Promise<void> {
    const baseUrl = this.workerUrl.trim().replace(/\/+$/, '');
    try {
      if (new URL(baseUrl).protocol !== 'https:') throw new Error();
    } catch {
      this.status = 'Ungültige Worker-URL';
      this.details = 'Bitte eine vollständige https://-Adresse eintragen.';
      return;
    }

    this.loading = true;
    this.status = method === 'POST' ? 'Suche bei Axess läuft ...' : 'Rufe Axess-Seite ab ...';
    this.details = '';
    this.response = '';
    try {
      const result = await fetch(`${baseUrl}/api/axess/golm/search`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {})
        },
        ...(method === 'POST' ? {
          body: JSON.stringify({ chipId: this.wtp1, chipIdCrc: this.wtp2, acceptId: this.wtp3 })
        } : {})
      });
      const payload = await result.json() as AxessProxyResponse;
      if (!result.ok) throw new Error(payload.error ?? `Backend HTTP ${result.status}`);
      if (typeof payload.html !== 'string') throw new Error('Das Backend hat keine HTML-Seite zurückgegeben.');

      const title = payload.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, ' ').trim();
      this.status = `Backend erreichbar · Axess HTTP ${payload.upstreamStatus ?? 'unbekannt'}`;
      this.details = [
        payload.upstreamStatusText ?? '',
        payload.contentType ?? 'Content-Type unbekannt',
        `${payload.html.length.toLocaleString()} Zeichen HTML`,
        title ? `Seitentitel: ${title}` : ''
      ].filter(Boolean).join(' · ');
      this.response = payload.html.slice(0, 5000) + (payload.html.length > 5000 ? '\n\n… Ausgabe gekürzt …' : '');
    } catch (error) {
      this.status = 'Fehler beim Abruf';
      this.response = error instanceof Error ? error.message : String(error);
    } finally {
      this.loading = false;
    }
  }
}
