import { Component } from '@angular/core';
import type { LiftRide, SkiAreaVisit, SkiDay } from '../core/models/lift-ride';
import { SkiTariffService } from '../core/pricing/ski-tariff.service';
import { SkiAreaResolver } from '../core/axess/ski-area-resolver';
import type { SkiAreaVisitResult, SkiDayResult } from '../core/pricing/ski-area-tariff-calculator';

interface AxessDay extends SkiDay {
  readonly detailStatus: 'parsed' | 'no-rides-found' | 'fetch-failed';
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
interface PricedVisit {
  readonly skiAreaId: string;
  readonly rides: readonly LiftRide[];
  readonly pricing: SkiAreaVisitResult;
}

@Component({
  selector: 'app-root',
  standalone: true,
  template: `
    <main class="container">
      <h1>saisy</h1>
      <p class="subtitle">Ski Cost Optimizer</p>
      <section>
        <h2>Saisonkarte</h2>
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
          <article class="season-dashboard">
            <h3>Saisonkosten</h3>
            <p class="season-total">{{ formatPrice(seasonTotal, 'EUR') }}</p>
            <p class="hint">Summe aller vollständig berechenbaren Skitage · {{ fullyPricedDayCount }} von {{ days.length }} Tagen</p>
            @if (unpricedDayCount > 0) {
              <p class="hint">{{ unpricedDayCount }} Skitage sind noch nicht vollständig berechenbar und daher nicht in der Summe enthalten.</p>
            }
          </article>
          <h3>Kosten nach Skitag</h3>
          @for (day of days; track day.date) {
            <article class="day-result">
              <h3>{{ formatDate(day.date) }}</h3>
              @if (dayResultFor(day).totalPrice !== null) {
                <p><strong>Tagessumme: {{ formatPrice(dayResultFor(day).totalPrice!, 'EUR') }}</strong></p>
              } @else {
                <p class="hint">Tagessumme nicht vollständig berechenbar.</p>
              }
              @if (day.detailStatus !== 'parsed') {
                <p class="hint">Detailseite nicht auswertbar – vorläufiger Wert aus der Übersicht. Preisberechnung daher nur vorläufig.</p>
              }
              @for (visit of pricedVisitsFor(day); track visit.skiAreaId) {
                <h4>{{ areaName(visit.skiAreaId) }}</h4>
                <p>{{ visit.rides.length }} erfasste Axess-Einträge</p>
                @if (visit.pricing.quotes.length === 0) {
                  <p class="hint">Für dieses Skigebiet ist kein berechenbarer Tarif hinterlegt.</p>
                }
                @for (quote of visit.pricing.quotes; track quote.tariff.id) {
                  <div class="ride-result">
                    <span>
                      {{ quote.tariff.name }}
                      @if (visit.pricing.cheapest && quote.tariff.id === visit.pricing.cheapest.tariff.id) {
                        <strong> · Gewählt</strong>
                      }
                      {{ quote.reason ? ' · ' + quote.reason : '' }}
                    </span>
                    <strong>{{ formatPrice(quote.totalPrice, quote.currency) }}</strong>
                  </div>
                }
                @for (ride of visit.rides; track $index) {
                  <div class="ride-result">
                    <span>{{ ride.timestamp.slice(11, 16) }} · {{ ride.liftName ?? 'Unbekannter Lift' }} ({{ ride.liftCode ?? 'ohne Code' }})</span>
                    <span>{{ ride.verticalMetres === null ? '—' : ride.verticalMetres.toLocaleString('de-AT') + ' hm' }}</span>
                  </div>
                }
              }
            </article>
          }
        }
        @if (response) { <pre>{{ response }}</pre> }
      </section>
      <details class="tariff-details">
        <summary>Tarifmodell und Berechnungsgrundlagen</summary>
        <h2>Tarifmodell</h2>
        <p class="hint">Silvretta Montafon: vereinfachte Modellpreise (Mittelwert plus 5 €). Der historische Preissnapshot wird nicht für die Berechnung verwendet.</p>
        <div class="ride-result"><span>1-Tageskarte</span><strong>75,60 €</strong></div>
        <div class="ride-result"><span>Nachmittagskarte ab 11:30</span><strong>73,81 €</strong></div>
        <div class="ride-result"><span>Nachmittagskarte ab 12:30</span><strong>53,16 €</strong></div>
        <div class="ride-result"><span>Stundenkarte vor Rückerstattung</span><strong>87,96 €</strong></div>
        <p class="hint">Stundenkarte: ab zwei Axess-Einträgen. Rückgabe wird mit 30 Minuten nach dem letzten Eintrag geschätzt; die Rückerstattung wird abhängig von der geschätzten Nutzungsdauer abgezogen.</p>
      </details>
    </main>
  `
})
export class AppComponent {
  private readonly workerUrl = 'https://saisy-axess-proxy.mathias-neyer.workers.dev';
  private readonly wtpStorageKey = 'saisy.axess.wtp';
  wtpCombined = '';
  loading = false;
  days: AxessDay[] = [];
  overviewRecordCount = 0;
  truncated = false;
  status = 'Noch keine Anfrage durchgeführt.';
  details = '';
  response = '';
  private readonly skiAreaResolver = new SkiAreaResolver();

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

  private visitsFor(day: AxessDay): SkiAreaVisit[] {
    const grouped = new Map<string, LiftRide[]>();
    for (const visit of day.visits) {
      for (const ride of visit.rides) {
        const skiAreaId = this.skiAreaResolver.resolve(ride.liftName) ?? 'unknown';
        const rides = grouped.get(skiAreaId) ?? [];
        rides.push(ride);
        grouped.set(skiAreaId, rides);
      }
    }
    return [...grouped.entries()].map(([skiAreaId, rides]) => ({
      skiAreaId,
      rides,
      totalVerticalMetres: rides.reduce((sum, ride) => sum + (ride.verticalMetres ?? 0), 0)
    }));
  }

  dayResultFor(day: AxessDay): SkiDayResult {
    const skiDay: SkiDay = { date: day.date, visits: this.visitsFor(day) };
    return this.tariffService.calculateDay(skiDay);
  }

  pricedVisitsFor(day: AxessDay): PricedVisit[] {
    const skiDay: SkiDay = { date: day.date, visits: this.visitsFor(day) };
    const result = this.tariffService.calculateDay(skiDay);
    return skiDay.visits.map((visit, index) => ({
      skiAreaId: visit.skiAreaId,
      rides: visit.rides,
      pricing: result.visits[index]
    }));
  }

  areaName(skiAreaId: string): string {
    switch (skiAreaId) {
      case 'silvretta-montafon': return 'Silvretta Montafon';
      case 'golm': return 'Golm';
      case 'brandnertal': return 'Brandnertal';
      case 'muttersberg': return 'Muttersberg';
      case 'unknown': return 'Unbekanntes Skigebiet';
      default: return skiAreaId;
    }
  }

  get fullyPricedDayCount(): number {
    return this.days.filter(day => this.dayResultFor(day).totalPrice !== null).length;
  }

  get unpricedDayCount(): number {
    return this.days.length - this.fullyPricedDayCount;
  }

  get seasonTotal(): number {
    return this.days.reduce((sum, day) => {
      const total = this.dayResultFor(day).totalPrice;
      return total === null ? sum : sum + total;
    }, 0);
  }

  formatPrice(price: number, currency: string): string {
    return new Intl.NumberFormat('de-AT', { style: 'currency', currency }).format(price);
  }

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
