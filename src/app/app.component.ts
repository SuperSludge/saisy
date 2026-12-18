import { Component } from '@angular/core';
import { calculateDayPrice, cheapestDayPrice, type TariffQuote } from '../core/pricing/price-calculator';
import { WILD_PASS_AREAS } from '../core/pricing/tariff-catalog';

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
        <h2>WildPass-Tarifkatalog</h2>
        <p class="hint">Tarife Winter 2026/27. Nur offiziell veröffentlichte Festpreise werden in die Berechnung übernommen. Dynamische Shoppreise und nicht verifizierte Preise bleiben offen.</p>
        @for (area of skiAreas; track area.id) {
          <article class="day-result">
            <h3>{{ area.name }}</h3>
            @if (area.note) { <p class="hint">{{ area.note }}</p> }
            @for (ticket of area.tickets; track ticket.kind) {
              <div class="ride-result">
                <span>{{ ticket.label }}</span>
                <span>{{ ticket.price === null ? (ticket.status === 'dynamic' ? 'dynamischer Preis' : ticket.status === 'not-applicable' ? 'nicht als Skitarif anwendbar' : 'Preis nicht verifiziert') : formatPrice(ticket.price, 'EUR') }} <small>{{ ticket.status === 'published' ? 'offizielle Preisliste' : ticket.status === 'dynamic' ? 'Webshop – tagesabhängig' : ticket.status === 'not-applicable' ? 'kein Skipass' : 'kein verifizierter Preis' }}</small>
                <a [href]="ticket.sourceUrl" target="_blank" rel="noopener noreferrer">Quelle</a>
                @if (ticket.note) { <p class="hint">{{ ticket.note }}</p> }</span>
              </div>
            }
          </article>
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
  private readonly workerUrl = 'https://saisy-axess-proxy.mathias-neyer.workers.dev';
  wtpCombined = '';
  private readonly wtpStorageKey = 'saisy.axess.wtp';
  loading = false;
  days: AxessDay[] = [];
  overviewRecordCount = 0;
  truncated = false;
  readonly skiAreas = WILD_PASS_AREAS;
  private readonly tariffs = WILD_PASS_TARIFFS;

  constructor(private readonly tariffService: SkiTariffService) {
    try {
      this.wtpCombined = localStorage.getItem(this.wtpStorageKey) ?? '';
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

  quotesFor(day: AxessDay): readonly TariffQuote[] {
    // The current Axess adapter reads Golm only. Never compare a Golm day
    // against tariffs from a different WildPass area.
    return calculateDayPrice(day, this.tariffs.filter(tariff => tariff.skiArea.id === 'golm'));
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

  async searchAxess(): Promise<void> {
    const parts = this.wtpCombined.trim().split(/[-–—/|\\s]+/).filter(Boolean);
    if (parts.length !== 3 || parts[0].length > 8 || parts[1].length > 3 || parts[2].length > 3) {
      this.status = 'WTP-Nummer ungültig';
      this.details = 'Bitte die drei Teile in der Reihenfolge 8 – 3 – 3 Zeichen eingeben und mit Bindestrichen, Leerzeichen oder Schrägstrichen trennen.';
      return;
    }
    await this.requestAxess(parts);
  }

  private async requestAxess(wtpParts: string[]): Promise<void> {
    this.loading = true;
    this.status = 'Suche bei Axess läuft ...';
    this.details = '';
    this.response = '';
    this.days = [];
    this.overviewRecordCount = 0;
    this.truncated = false;
    try {
      const result = await fetch(`${this.workerUrl}/api/axess/golm/search`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ chipId: wtpParts[0], chipIdCrc: wtpParts[1], acceptId: wtpParts[2] })
      });
      const payload = await result.json() as AxessProxyResponse;
      if (!result.ok) throw new Error(payload.error ?? `Backend HTTP ${result.status}`);
      if (!Array.isArray(payload.days)) throw new Error(payload.error ?? 'Keine Skitage vom Backend erhalten.');
      this.days = payload.days;
      this.overviewRecordCount = payload.overviewRecordCount ?? 0;
      this.truncated = payload.truncated ?? false;
      this.status = `Axess erfolgreich gelesen · HTTP ${payload.upstreamStatus ?? 'unbekannt'}`;
      const parsed = this.days.filter(day => day.detailStatus === 'parsed').length;
      this.details = `${parsed} von ${this.days.length} Tagesdetailseiten vollständig ausgewertet.`;
      if (!parsed) this.response = payload.error ?? 'Die Detailseiten konnten noch nicht anhand ihrer Tabellenstruktur ausgewertet werden.';
    } catch (error) {
      this.status = 'Fehler beim Abruf';
      this.response = error instanceof Error ? error.message : String(error);
    } finally { this.loading = false; }
  }
}
