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
        <p class="hint">WTP-Nummer einmal vollständig eingeben, z. B. als drei Teile mit Bindestrichen getrennt. saisy merkt sie auf diesem Gerät im Browser. An Axess werden weiterhin drei getrennte Felder übertragen.</p>
        <label for="wtp">WTP-Nummer</label>
        <input id="wtp" name="wtp-number" type="text" inputmode="text" autocomplete="on"
          autocapitalize="off" spellcheck="false" placeholder="8 Zeichen – 3 Zeichen – 3 Zeichen"
          [value]="wtpCombined" (input)="updateWtp($any($event.target).value)">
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
  wtpCombined = '';
  private readonly wtpStorageKey = 'saisy.axess.wtp';
  loading = false;

  constructor() {
    try {
      this.wtpCombined = localStorage.getItem(this.wtpStorageKey) ?? '';
    } catch {
      // Browser storage may be unavailable; the input still works for this session.
    }
  }

  updateWtp(value: string): void {
    this.wtpCombined = value;
    try {
      if (value.trim()) localStorage.setItem(this.wtpStorageKey, value.trim());
      else localStorage.removeItem(this.wtpStorageKey);
    } catch {
      // Keep the value in memory if browser storage is unavailable.
    }
  }
  status = 'Noch keine Anfrage durchgeführt.';
  details = '';
  response = '';

  async loadAxessPage(): Promise<void> {
    await this.requestAxess('GET');
  }

  async searchAxess(): Promise<void> {
    const parts = this.wtpCombined.trim().split(/[-–—/|\s]+/).filter(Boolean);
    if (parts.length !== 3 || parts[0].length > 8 || parts[1].length > 3 || parts[2].length > 3) {
      this.status = 'WTP-Nummer ungültig';
      this.details = 'Bitte die drei Teile in der Reihenfolge 8 – 3 – 3 Zeichen eingeben und mit Bindestrichen, Leerzeichen oder Schrägstrichen trennen.';
      return;
    }
    await this.requestAxess('POST', parts);
  }

  private async requestAxess(method: 'GET' | 'POST', wtpParts?: string[]): Promise<void> {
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
          body: JSON.stringify({ chipId: wtpParts![0], chipIdCrc: wtpParts![1], acceptId: wtpParts![2] })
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
