import { Component } from '@angular/core';

interface AxessRide {
  timestamp: string;
  liftId: string | null;
  liftName: string | null;
  verticalMetres: number | null;
  durationSeconds: number | null;
}
interface AxessDay {
  date: string;
  rides: AxessRide[];
  totalVerticalMetres: number;
  detailStatus: 'parsed' | 'no-rides-found' | 'fetch-failed';
}
interface AxessProxyResponse {
  upstreamStatus?: number;
  contentType?: string | null;
  overviewRecordCount?: number;
  days?: AxessDay[];
  truncated?: boolean;
  html?: string;
  htmlPreview?: string;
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
        @if (days.length > 0) {
          <h3>{{ days.length }} Skitage gefunden</h3>
          <p class="hint">Aus {{ overviewRecordCount }} Axess-Übersichtszeilen ermittelt.</p>
          @if (truncated) { <p class="hint">Anzeige auf 120 Skitage begrenzt.</p> }
          @for (day of days; track day.date) {
            <article class="day-result">
              <h3>{{ formatDate(day.date) }}</h3>
              <p>{{ day.rides.length }} Liftfahrten · {{ day.totalVerticalMetres.toLocaleString('de-AT') }} Höhenmeter</p>
              @if (day.detailStatus !== 'parsed') {
                <p class="hint">Detailseite nicht auswertbar – vorläufiger Wert aus der Übersicht.</p>
              }
              @for (ride of day.rides; track $index) {
                <div class="ride-result">
                  <span>{{ ride.timestamp.slice(11, 16) }} · {{ ride.liftName ?? 'Unbekannter Lift' }}</span>
                  <span>{{ ride.verticalMetres === null ? '—' : ride.verticalMetres.toLocaleString('de-AT') + ' hm' }}</span>
                </div>
              }
            </article>
          }
        }
        @if (response) { <pre>{{ response }}</pre> }
      </section>
    </main>
  `
})
export class AppComponent {
  workerUrl = 'https://saisy-axess-proxy.mathias-neyer.workers.dev';
  wtpCombined = '';
  private readonly wtpStorageKey = 'saisy.axess.wtp';
  loading = false;
  days: AxessDay[] = [];
  overviewRecordCount = 0;
  truncated = false;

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

  formatDate(value: string): string {
    const [year, month, day] = value.split('-');
    return `${day}.${month}.${year}`;
  }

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
    this.days = [];
    this.overviewRecordCount = 0;
    this.truncated = false;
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
      if (method === 'POST') {
        if (!Array.isArray(payload.days)) throw new Error(payload.error ?? 'Keine Skitage vom Backend erhalten.');
        this.days = payload.days;
        this.overviewRecordCount = payload.overviewRecordCount ?? 0;
        this.truncated = payload.truncated ?? false;
        this.status = `Axess erfolgreich gelesen · HTTP ${payload.upstreamStatus ?? 'unbekannt'}`;
        const parsed = this.days.filter(day => day.detailStatus === 'parsed').length;
        this.details = `${parsed} von ${this.days.length} Tagesdetailseiten vollständig ausgewertet.`;
        if (!parsed) this.response = payload.error ?? 'Die Detailseiten konnten noch nicht anhand ihrer Tabellenstruktur ausgewertet werden.';
      } else {
        if (typeof payload.html !== 'string') throw new Error('Das Backend hat keine HTML-Seite zurückgegeben.');
        this.status = `Backend erreichbar · Axess HTTP ${payload.upstreamStatus ?? 'unbekannt'}`;
        this.details = `${payload.contentType ?? 'Content-Type unbekannt'} · ${payload.html.length.toLocaleString()} Zeichen HTML`;
        this.response = payload.html.slice(0, 5000) + (payload.html.length > 5000 ? '\\n\\n… Ausgabe gekürzt …' : '');
      }
    } catch (error) {
      this.status = 'Fehler beim Abruf';
      this.response = error instanceof Error ? error.message : String(error);
    } finally {
      this.loading = false;
    }
  }
}
