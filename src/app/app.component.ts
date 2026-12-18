import { Component } from '@angular/core';
import { calculateDayPrice, cheapestDayPrice, type TariffQuote } from '../core/pricing/price-calculator';
import type { Tariff, TariffKind } from '../core/pricing/tariff';
import type { SkiArea } from '../core/models/ski-area';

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

const GOLM: SkiArea = { id: 'golm', name: 'Golm', countryCode: 'AT', currency: 'EUR' };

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
        <h2>Tarife für Golm</h2>
        <p class="hint">Trage verifizierte Preise und Gültigkeiten ein. Die Tarife werden nur lokal auf diesem Gerät gespeichert. Stunden- und Halbtagestickets benötigen eine Dauer in Minuten. Einzelfahrten werden pro erfasster Liftfahrt berechnet.</p>
        <label for="tariff-name">Tarifname</label>
        <input id="tariff-name" [value]="tariffName" (input)="tariffName = $any($event.target).value" placeholder="z. B. Tageskarte">
        <label for="tariff-kind">Tarifart</label>
        <select id="tariff-kind" [value]="tariffKind" (change)="tariffKind = $any($event.target).value">
          <option value="single-ride">Einzelfahrt</option>
          <option value="hourly">Stundenkarte</option>
          <option value="half-day">Halbtag</option>
          <option value="day">Tageskarte</option>
        </select>
        <label for="tariff-price">Preis in Euro</label>
        <input id="tariff-price" type="number" min="0" step="0.01" inputmode="decimal"
          [value]="tariffPrice" (input)="tariffPrice = $any($event.target).value" placeholder="0,00">
        @if (tariffKind === 'hourly' || tariffKind === 'half-day') {
          <label for="tariff-duration">Gültigkeitsdauer in Minuten</label>
          <input id="tariff-duration" type="number" min="1" step="1" inputmode="numeric"
            [value]="tariffDuration" (input)="tariffDuration = $any($event.target).value" placeholder="z. B. 180">
        }
        <label for="tariff-from">Gültig ab (optional)</label>
        <input id="tariff-from" type="date" [value]="tariffValidFrom" (input)="tariffValidFrom = $any($event.target).value">
        <label for="tariff-to">Gültig bis (optional)</label>
        <input id="tariff-to" type="date" [value]="tariffValidTo" (input)="tariffValidTo = $any($event.target).value">
        <button (click)="addTariff()">Tarif hinzufügen</button>
        @if (tariffs.length) {
          <h3>Hinterlegte Tarife</h3>
          @for (tariff of tariffs; track tariff.id) {
            <div class="ride-result">
              <span>{{ tariff.name }} · {{ tariff.price.toFixed(2) }} €</span>
              <button (click)="removeTariff(tariff.id)">Entfernen</button>
            </div>
          }
        } @else {
          <p class="hint">Noch keine Preise hinterlegt – deshalb kann noch kein Tagespreis berechnet werden.</p>
        }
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
              <p>{{ day.rides.length }} Liftfahrten · {{ day.totalVerticalMetres.toLocaleString('de-AT') }} gemeldete Höhenmeter (optional)</p>
              @if (day.detailStatus !== 'parsed') {
                <p class="hint">Detailseite nicht auswertbar – vorläufiger Wert aus der Übersicht. Preisberechnung daher nur vorläufig.</p>
              }
              @if (cheapestFor(day); as best) {
                <p><strong>Günstigster Tarif: {{ best.tariff.name }} · {{ formatPrice(best.totalPrice, best.currency) }}</strong></p>
              } @else {
                <p class="hint">Kein hinterlegter Tarif deckt diesen Skitag vollständig ab.</p>
              }
              @for (quote of quotesFor(day); track quote.tariff.id) {
                @if (quote.eligible) {
                  <div class="ride-result"><span>{{ quote.tariff.name }}</span><strong>{{ formatPrice(quote.totalPrice, quote.currency) }}</strong></div>
                } @else {
                  <p class="hint">{{ quote.tariff.name }}: {{ quote.reason }}</p>
                }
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
  private readonly tariffStorageKey = 'saisy.tariffs.golm';
  loading = false;
  days: AxessDay[] = [];
  overviewRecordCount = 0;
  truncated = false;
  tariffs: Tariff[] = [];
  tariffName = '';
  tariffKind: TariffKind = 'day';
  tariffPrice = '';
  tariffDuration = '';
  tariffValidFrom = '';
  tariffValidTo = '';

  constructor() {
    try {
      this.wtpCombined = localStorage.getItem(this.wtpStorageKey) ?? '';
      const saved = localStorage.getItem(this.tariffStorageKey);
      if (saved) this.tariffs = JSON.parse(saved) as Tariff[];
    } catch {
      // Browser storage may be unavailable; in-memory operation remains possible.
    }
  }

  updateWtp(value: string): void {
    this.wtpCombined = value;
    try {
      if (value.trim()) localStorage.setItem(this.wtpStorageKey, value.trim());
      else localStorage.removeItem(this.wtpStorageKey);
    } catch { /* Browser storage may be unavailable. */ }
  }

  addTariff(): void {
    const price = Number(this.tariffPrice.replace(',', '.'));
    const duration = this.tariffDuration.trim() ? Number(this.tariffDuration) : null;
    if (!this.tariffName.trim() || !Number.isFinite(price) || price < 0) {
      this.status = 'Tarif nicht gespeichert';
      this.details = 'Bitte Tarifname und einen gültigen Preis eingeben.';
      return;
    }
    if ((this.tariffKind === 'hourly' || this.tariffKind === 'half-day') &&
        (!duration || !Number.isInteger(duration) || duration < 1)) {
      this.status = 'Tarif nicht gespeichert';
      this.details = 'Für Stunden- und Halbtagestickets bitte eine gültige Dauer in Minuten eintragen.';
      return;
    }
    const tariff: Tariff = {
      id: `golm-${Date.now()}-${this.tariffs.length}`,
      skiArea: GOLM,
      name: this.tariffName.trim(),
      kind: this.tariffKind,
      price,
      currency: 'EUR',
      validFrom: this.tariffValidFrom || null,
      validTo: this.tariffValidTo || null,
      durationMinutes: duration,
      validFromTime: null,
      validToTime: null,
      coveredLiftIds: null
    };
    this.tariffs = [...this.tariffs, tariff];
    this.persistTariffs();
    this.tariffName = '';
    this.tariffPrice = '';
    this.tariffDuration = '';
    this.status = 'Tarif gespeichert';
    this.details = 'Der Tarif wird ab sofort bei allen geladenen Skitagen berücksichtigt.';
  }

  removeTariff(id: string): void {
    this.tariffs = this.tariffs.filter(tariff => tariff.id !== id);
    this.persistTariffs();
  }

  private persistTariffs(): void {
    try { localStorage.setItem(this.tariffStorageKey, JSON.stringify(this.tariffs)); }
    catch { this.status = 'Tarif nur für diese Sitzung gespeichert'; }
  }

  quotesFor(day: AxessDay): readonly TariffQuote[] {
    return calculateDayPrice(day, this.tariffs);
  }

  cheapestFor(day: AxessDay): TariffQuote | null {
    return cheapestDayPrice(this.quotesFor(day));
  }

  formatPrice(price: number, currency: string): string {
    return new Intl.NumberFormat('de-AT', { style: 'currency', currency }).format(price);
  }

  status = 'Noch keine Anfrage durchgeführt.';
  details = '';
  response = '';

  formatDate(value: string): string {
    const [year, month, day] = value.split('-');
    return `${day}.${month}.${year}`;
  }

  async loadAxessPage(): Promise<void> { await this.requestAxess('GET'); }

  async searchAxess(): Promise<void> {
    const parts = this.wtpCombined.trim().split(/[-–—/|\\s]+/).filter(Boolean);
    if (parts.length !== 3 || parts[0].length > 8 || parts[1].length > 3 || parts[2].length > 3) {
      this.status = 'WTP-Nummer ungültig';
      this.details = 'Bitte die drei Teile in der Reihenfolge 8 – 3 – 3 Zeichen eingeben und mit Bindestrichen, Leerzeichen oder Schrägstrichen trennen.';
      return;
    }
    await this.requestAxess('POST', parts);
  }

  private async requestAxess(method: 'GET' | 'POST', wtpParts?: string[]): Promise<void> {
    let baseUrl = this.workerUrl.trim();
    while (baseUrl.endsWith('/')) baseUrl = baseUrl.slice(0, -1);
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
        headers: { Accept: 'application/json', ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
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
        this.response = payload.html.slice(0, 5000) + (payload.html.length > 5000 ? ' [Ausgabe gekürzt]' : '');
      }
    } catch (error) {
      this.status = 'Fehler beim Abruf';
      this.response = error instanceof Error ? error.message : String(error);
    } finally { this.loading = false; }
  }
}
