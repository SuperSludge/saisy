import { Component } from '@angular/core';
import type { LiftRide, SkiAreaVisit, SkiDay } from '../core/models/lift-ride';
import type { AxessDay } from '../core/axess/axess-parser';
import { SkiTariffService } from '../core/pricing/ski-tariff.service';
import { SkiAreaResolver } from '../core/axess/ski-area-resolver';
import type { SkiAreaVisitResult, SkiDayResult } from '../core/pricing/ski-area-tariff-calculator';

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

interface AxessCacheEntry {
  readonly fetchedAt: string;
  readonly days: AxessDay[];
  readonly overviewRecordCount: number;
  readonly truncated: boolean;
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
        @if (savedWtpEntries.length > 0) {
          <label for="saved-wtp">Gespeicherte WTP-Nummern</label>
          <select id="saved-wtp" [value]="selectedSavedWtp" (change)="selectSavedWtp($any($event.target).value)">
            <option value="">Neue Nummer eingeben ...</option>
            @for (entry of savedWtpEntries; track entry.number) {
              <option [value]="entry.number">{{ entry.number }}{{ entry.comment ? ' · ' + entry.comment : '' }}</option>
            }
          </select>
        }
        <label for="wtp">WTP-Nummer</label>
        <input id="wtp" name="wtp-number" type="text" inputmode="text" autocomplete="on"
          autocapitalize="off" spellcheck="false" placeholder="8 Zeichen – 3 Zeichen – 3 Zeichen"
          [value]="wtpCombined" (input)="updateWtp($any($event.target).value)">
        @if (selectedSavedWtp) {
          <label for="wtp-comment">Kommentar zur gespeicherten Nummer</label>
          <input id="wtp-comment" type="text" maxlength="100" placeholder="z. B. Mathias · Saisonkarte 2026/27"
            [value]="selectedWtpComment" (input)="updateWtpComment($any($event.target).value)">
        }
        <button (click)="searchAxess()" [disabled]="loading">
          {{ loading ? 'Lade ...' : 'Auswertung laden' }}
        </button>
        @if (hasCachedResult) {
          <button (click)="refreshAxess()" [disabled]="loading">
            Auswertung erneut von Axess laden
          </button>
        }
      </section>
      <section class="results-section">
        <h2>Ergebnis</h2>
        <p>{{ status }}</p>
        @if (errorMessage) {
          <div class="error-panel" role="alert">
            <strong>{{ errorMessage }}</strong>
            @if (response) {
              <details>
                <summary>Technische Details</summary>
                <pre>{{ response }}</pre>
              </details>
            }
          </div>
        }
        @if (fetchedAt) {
          <p class="hint">{{ dataSource === 'cache' ? 'Aus lokalem Cache geladen' : 'Zuletzt direkt von Axess geladen' }} · {{ formatFetchedAt(fetchedAt) }}</p>
        }
        @if (days.length > 0) {
          @if (truncated) { <p class="hint">Anzeige auf 120 Skitage begrenzt.</p> }
          <article class="season-dashboard">
            <h3>Saisonkosten</h3>
            <p class="season-total">{{ formatPrice(seasonTotal, 'EUR') }}</p>
            <p class="hint">Summe aller vollständig berechenbaren Skitage</p>
            <div class="season-stats">
              <div class="stat"><strong>{{ days.length }}</strong><span>Skitage erkannt</span></div>
              <div class="stat"><strong>{{ fullyPricedDayCount }}</strong><span>Berechenbar</span></div>
              <div class="stat"><strong>{{ unpricedDayCount }}</strong><span>Nicht berechenbar</span></div>
              <div class="stat"><strong>{{ parsedDayCount }}/{{ days.length }}</strong><span>Details ausgewertet</span></div>
            </div>
            @if (unpricedDayCount > 0) {
              <p class="hint">{{ unpricedDayCount }} Skitage sind noch nicht vollständig berechenbar und daher nicht in der Saison-Summe enthalten.</p>
            }
            @if (overviewRecordCount > 0) {
              <p class="hint">{{ overviewRecordCount }} Axess-Übersichtszeilen ausgewertet.</p>
            }
          </article>
          <h3>Kosten nach Skitag</h3>
          <div class="day-list">
            @for (day of days; track day.date) {
              <details class="day-result">
                <summary>
                  <span class="day-summary-main">
                    <strong>{{ formatDate(day.date) }}</strong>
                    <span class="hint">{{ areaSummaryFor(day) }} · {{ rideCountFor(day) }} Axess-Einträge</span>
                  </span>
                  <strong class="day-total" [class.unpriced]="dayResultFor(day).totalPrice === null">
                    {{ dayResultFor(day).totalPrice === null ? 'Nicht berechenbar' : formatPrice(dayResultFor(day).totalPrice!, 'EUR') }}
                  </strong>
                </summary>
                <div class="day-details">
                  @if (day.detailStatus !== 'parsed') {
                    <p class="hint">Detailseite nicht vollständig auswertbar – die Fahrten und Preisberechnung können unvollständig sein.</p>
                  }
                  @for (visit of pricedVisitsFor(day); track visit.skiAreaId) {
                    @if (visit.pricing.cheapest; as cheapest) {
                      <div class="chosen-tariff">
                        <div>
                          <strong>{{ cheapest.tariff.name }}</strong>
                          <span class="hint">Gewählter günstigster Tarif</span>
                        </div>
                        <strong>{{ formatPrice(cheapest.totalPrice, cheapest.currency) }}</strong>
                      </div>
                    } @else {
                      <p class="hint">Für {{ areaName(visit.skiAreaId) }} konnte kein passender Tarif berechnet werden.</p>
                    }
                    @for (ride of visit.rides; track $index) {
                      <div class="ride-result">
                        <span>{{ ride.timestamp.slice(11, 16) }} · {{ ride.liftName ?? 'Unbekannter Lift' }} ({{ ride.liftCode ?? 'ohne Code' }})</span>
                        <span>{{ ride.verticalMetres === null ? '—' : ride.verticalMetres.toLocaleString('de-AT') + ' hm' }}</span>
                      </div>
                    }
                  }
                </div>
              </details>
            }
          </div>
        }
      </section>
      <details class="tariff-details">
        <summary>Tarifmodell und Berechnungsgrundlagen</summary>

        <h2>Allgemeine Berechnungslogik</h2>
        <ul>
          <li>Die Axess-Einträge werden nach Datum und Skigebiet gruppiert. Pro Skigebiet und Kalendertag entsteht genau ein Besuch.</li>
          <li>Jedes Skigebiet wird mit einem eigenen Tarifrechner berechnet. Tickets verschiedener Skigebiete werden nicht miteinander kombiniert.</li>
          <li>Für jeden Besuch werden die im jeweiligen Rechner hinterlegten Tarifoptionen geprüft. Der günstigste anwendbare Tarif wird für die Tages- und Saison-Summe verwendet.</li>
          <li>Bei mehreren Skigebieten am selben Tag werden die günstigsten Besuchspreise addiert. Ist auch nur ein Besuch nicht berechenbar, bleibt die Tagessumme offen.</li>
          <li>Höhenmeter und Fahrtdauer aus Axess werden nicht als Preisgrundlage verwendet. Entscheidend sind je nach Skigebiet Anzahl, Liftname und Zeitstempel der Einträge.</li>
        </ul>

        <h2>Silvretta Bielerhöhe</h2>
        <div class="ride-result"><span>Skitourenkarte (Vermuntbahn, Tunnelbus, einmal Schlepplift)</span><strong>45,80 €</strong></div>
        <div class="ride-result"><span>Silvretta-Tageskarte (inkl. Schlepplift ganztägig)</span><strong>53,50 €</strong></div>
        <div class="ride-result"><span>Schlepplift-Tageskarte Silvrettasee</span><strong>31,00 €</strong></div>
        <div class="ride-result"><span>Schlepplift-Nachmittagskarte ab 13:00</span><strong>19,80 €</strong></div>
        <p>Der Rechner ordnet Axess-Einträge anhand der Liftbezeichnungen zu. Vermuntbahn plus genau ein Schlepplift-Eintrag ergibt die Skitourenkarte. Bei mehreren Schlepplift-Einträgen wird die Silvretta-Tageskarte angesetzt. Ausschließlich Schlepplift-Einträge werden mit Tages- und Nachmittagskarte verglichen.</p>
        <p class="hint">Preise gemäß Wintertarif 2025/26. Der Tunnelbus wird nicht als Axess-Liftfahrt erfasst.</p>

        <h2>Silvretta Montafon</h2>
        <p>Axess bildet dort nicht jede Liftfahrt ab. Deshalb wird nicht nach Liftanzahl oder Punkten gerechnet, sondern mit Modellpreisen und Zeitstempeln.</p>
        <div class="ride-result"><span>Tageskarte (Modellpreis)</span><strong>75,60 €</strong></div>
        <div class="ride-result"><span>Nachmittagskarte ab 11:30</span><strong>73,81 €</strong></div>
        <div class="ride-result"><span>Nachmittagskarte ab 12:30</span><strong>53,16 €</strong></div>
        <div class="ride-result"><span>Stundenkarte vor Rückerstattung</span><strong>87,96 €</strong></div>
        <p>Nachmittagskarten sind anwendbar, wenn der erste erfasste Eintrag frühestens zur jeweiligen Startzeit liegt. Die Stundenkarte wird ab zwei Einträgen geprüft. Als Rückgabezeit gelten geschätzt 30 Minuten nach dem letzten Eintrag. Daraus wird die Nutzungsdauer berechnet: bis 2 Stunden 22,50 € Rückerstattung, bis 3 Stunden 15,50 €, bis 4 Stunden 9,50 €, darüber keine Rückerstattung.</p>
        <p class="hint">Modellpreise; tatsächliche dynamische Shoppreise können abweichen. Die Rückgabezeit ist eine Schätzung, keine gemessene Ausfahrt.</p>

        <h2>Golm</h2>
        <div class="ride-result"><span>Tageskarte</span><strong>70,00 €</strong></div>
        <div class="ride-result"><span>Vormittagskarte (3 Stunden)</span><strong>58,00 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 11:30</span><strong>65,00 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 12:30</span><strong>58,00 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 13:30</span><strong>50,00 €</strong></div>
        <p>Die Nachmittagskarten richten sich nach dem ersten Axess-Eintrag. Die 3-Stunden-Karte ist anwendbar, wenn erster und letzter Eintrag höchstens 180 Minuten auseinanderliegen.</p>
        <p><strong>Punktekarte:</strong> 50 Punkte kosten 81,00 €. Ein Punkt wird daher mit 1,62 € bewertet. Die Punkte aller erfassten Liftzugänge werden addiert und mit 1,62 € multipliziert. Die Option wird nur berechnet, wenn jeder Liftname einer bekannten Punktezahl zugeordnet werden kann.</p>
        <p>Zuordnung nach Axess-Liftname: GSL-Vandans 10, GSL-Latschau 6, GSL-MAT 3, GSL-Matschwitz 4, GSL-RÄT 4, GSL-AG 3, GSL-SÜ 1, GSL-SL Innerb. 1 und GSL-HKB 4 Punkte. Die Axess-Codes werden für die Punkteberechnung nicht verwendet.</p>

        <h2>Gargellen</h2>
        <div class="ride-result"><span>Tageskarte</span><strong>75,00 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 11:30</span><strong>65,00 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 12:30</span><strong>58,00 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 13:30</span><strong>50,00 €</strong></div>
        <div class="ride-result"><span>Stundenkarte vor Rückerstattung</span><strong>85,00 €</strong></div>
        <p>Nachmittagskarten setzen voraus, dass der erste erfasste Eintrag frühestens zur jeweiligen Startzeit liegt. Die Stundenkarte wird ab zwei Einträgen geprüft. Die Rückgabe wird 30 Minuten nach dem letzten Eintrag angenommen. Rückerstattung: bis 2,5 Stunden 16,50 €, bis 3 Stunden 14,50 €, bis 3,5 Stunden 12,50 €, darüber 0 €.</p>
        <p class="hint">Die Nutzungsdauer der Stundenkarte ist wegen der geschätzten Rückgabezeit nur ein Näherungswert.</p>

        <h2>Brandnertal</h2>
        <div class="ride-result"><span>Tageskarte (Modellpreis)</span><strong>64,75 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 11:00</span><strong>55,25 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 12:00</span><strong>50,50 €</strong></div>
        <div class="ride-result"><span>Tageskarte ab 13:00</span><strong>44,75 €</strong></div>
        <div class="ride-result"><span>Morgenkarte (3 Stunden)</span><strong>58,25 €</strong></div>
        <p>Die Nachmittagskarte richtet sich nach dem ersten Eintrag. Die 3-Stunden-Karte gilt rechnerisch, wenn erster und letzter Eintrag höchstens 180 Minuten auseinanderliegen.</p>
        <p><strong>Zubringer-Sondertarif:</strong> Er gilt ausschließlich, wenn alle erfassten Fahrten auf Palüdbahn, Dorfbahn oder Panoramabahn stattfinden: 1 Fahrt 13,00 €, 2 Fahrten 25,00 €, ab 3 Fahrten 32,50 €. Sobald ein anderer Lift erfasst ist, ist dieser Sondertarif nicht anwendbar.</p>
        <p class="hint">Die dynamischen Shoppreise wurden als Modellwerte aus den verfügbaren Preisbereichen abgeleitet; sie sind keine garantierten Tagespreise.</p>

        <h2>Muttersberg</h2>
        <p>Die Berechnung richtet sich nach der Anzahl der Axess-Einträge: 0 Einträge = 0,00 €, 1 Eintrag = 13,70 €, 2 Einträge (Berg- und Talfahrt) = 25,00 €. Jeder weitere Eintrag kostet zusätzlich 13,70 €. Es wird kein Tages- oder Stundenticket angenommen.</p>

        <h2>Schnifis</h2>
        <p>Die Liftbezeichnungen werden exakt ausgewertet. Bergfahrten und Talfahrten werden paarweise zu Retourfahrten zusammengefasst: jede Berg- und Talfahrt kostet 21,00 €. Nicht gepaarte einzelne Fahrten kosten jeweils 14,90 €. Zusätzlich wird eine Tageskarte um 23,00 € verglichen; der günstigere Betrag wird gewählt.</p>
        <p class="hint">Der Rechner verwendet derzeit die normalen Erwachsenentarife, nicht die ermäßigten Preise.</p>

        <h2>Grenzen und nicht berechenbare Fälle</h2>
        <ul>
          <li>Unbekannte Skigebiets- oder Liftzuordnungen werden nicht geraten.</li>
          <li>Für Golm kann die Punktekarte nicht berechnet werden, sobald ein Liftname unbekannt ist. Andere Tarifoptionen bleiben davon unberührt.</li>
          <li>Für Schnifis führen unbekannte Liftbezeichnungen dazu, dass der Besuch als nicht unterstützt ausgewiesen wird.</li>
          <li>Kristberg, Gurtis und Bazora haben derzeit keinen aktiven Besuchsrechner.</li>
          <li>Alle Beträge sind Euro. Modellwerte und geschätzte Zeiträume sind keine Abrechnung eines tatsächlich gekauften Tickets.</li>
        </ul>
      </details>
    </main>
  `
})
export class AppComponent {
  private readonly workerUrl = 'https://saisy-axess-proxy.mathias-neyer.workers.dev';
  private readonly wtpStorageKey = 'saisy.axess.wtp';
  private readonly savedWtpStorageKey = 'saisy.axess.saved-wtps';
  private readonly cacheKeyPrefix = 'saisy.axess.result.';
  savedWtpEntries: { number: string; comment: string }[] = [];
  wtpCombined = '';
  selectedSavedWtp = '';
  selectedWtpComment = '';
  hasCachedResult = false;
  fetchedAt = '';
  dataSource: 'cache' | 'axess' | '' = '';
  private activeCacheKey = '';
  loading = false;
  days: AxessDay[] = [];
  overviewRecordCount = 0;
  truncated = false;
  status = 'Noch keine Anfrage durchgeführt.';
  details = '';
  response = '';
  errorMessage = '';
  private readonly skiAreaResolver = new SkiAreaResolver();

  constructor(private readonly tariffService: SkiTariffService) {
    try {
      const stored = localStorage.getItem(this.savedWtpStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as unknown;
        if (Array.isArray(parsed)) {
          this.savedWtpEntries = parsed.filter((item): item is { number: string; comment: string } =>
            !!item && typeof item.number === 'string' && typeof item.comment === 'string'
          );
        }
      }

      // Migrate the previously stored single WTP number without losing it.
      const legacyWtp = localStorage.getItem(this.wtpStorageKey)?.trim();
      if (legacyWtp && !this.savedWtpEntries.some(entry => entry.number === legacyWtp)) {
        this.savedWtpEntries.unshift({ number: legacyWtp, comment: '' });
        this.persistSavedWtpEntries();
      }
      this.wtpCombined = legacyWtp ?? '';
      if (this.wtpCombined && this.savedWtpEntries.some(entry => entry.number === this.wtpCombined)) {
        this.selectedSavedWtp = this.wtpCombined;
        this.selectedWtpComment = this.savedWtpEntries.find(entry => entry.number === this.wtpCombined)?.comment ?? '';
      }
      this.updateCacheAvailability();
    } catch {
      // Browser storage may be unavailable; in-memory operation remains possible.
    }
  }

  updateWtp(value: string): void {
    this.wtpCombined = value;
    this.selectedSavedWtp = '';
    this.selectedWtpComment = '';
    this.updateCacheAvailability();
    try {
      if (value.trim()) localStorage.setItem(this.wtpStorageKey, value.trim());
      else localStorage.removeItem(this.wtpStorageKey);
    } catch { /* Browser storage may be unavailable. */ }
  }

  selectSavedWtp(value: string): void {
    this.selectedSavedWtp = value;
    this.wtpCombined = value;
    this.selectedWtpComment = this.savedWtpEntries.find(entry => entry.number === value)?.comment ?? '';
    this.updateCacheAvailability();
    try {
      if (value) localStorage.setItem(this.wtpStorageKey, value);
    } catch { /* Browser storage may be unavailable. */ }
  }

  updateWtpComment(value: string): void {
    this.selectedWtpComment = value;
    this.savedWtpEntries = this.savedWtpEntries.map(entry =>
      entry.number === this.selectedSavedWtp ? { ...entry, comment: value } : entry
    );
    this.persistSavedWtpEntries();
  }

  private persistSavedWtpEntries(): void {
    try {
      localStorage.setItem(this.savedWtpStorageKey, JSON.stringify(this.savedWtpEntries));
    } catch { /* Browser storage may be unavailable. */ }
  }

  private saveSuccessfulWtp(parts: string[]): void {
    const number = parts.join('-');
    const existing = this.savedWtpEntries.find(entry => entry.number === number);
    if (!existing) this.savedWtpEntries = [...this.savedWtpEntries, { number, comment: '' }];
    this.selectedSavedWtp = number;
    this.wtpCombined = number;
    this.selectedWtpComment = existing?.comment ?? '';
    this.persistSavedWtpEntries();
    try { localStorage.setItem(this.wtpStorageKey, number); } catch { /* Browser storage may be unavailable. */ }
  }

  private visitsFor(day: AxessDay): SkiAreaVisit[] {
    const grouped = new Map<string, LiftRide[]>();
    for (const ride of day.rides) {
      const skiAreaId = this.skiAreaResolver.resolve(ride.liftName) ?? 'unknown';
      const rides = grouped.get(skiAreaId) ?? [];
      rides.push(ride);
      grouped.set(skiAreaId, rides);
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

  areaSummaryFor(day: AxessDay): string {
    return [...new Set(this.visitsFor(day).map(visit => this.areaName(visit.skiAreaId)))].join(' · ');
  }

  rideCountFor(day: AxessDay): number {
    return this.visitsFor(day).reduce((sum, visit) => sum + visit.rides.length, 0);
  }

  get parsedDayCount(): number {
    return this.days.filter(day => day.detailStatus === 'parsed').length;
  }

  areaName(skiAreaId: string): string {
    switch (skiAreaId) {
      case 'silvretta-montafon': return 'Silvretta Montafon';
      case 'silvretta-bielerhoehe': return 'Silvretta Bielerhöhe';
      case 'golm': return 'Golm';
      case 'gargellen': return 'Gargellen';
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
      this.errorMessage = 'Bitte die drei Teile in der Reihenfolge 8 – 3 – 3 Zeichen eingeben und mit Bindestrichen, Leerzeichen oder Schrägstrichen trennen.';
      this.response = '';
      this.details = this.errorMessage;
      return;
    }

    const cached = this.readCache(parts);
    if (cached) {
      this.applyCache(cached, 'cache');
      this.saveSuccessfulWtp(parts);
      this.status = `Auswertung aus lokalem Cache geladen · ${this.days.length} Skitage · ${this.days.reduce((sum, day) => sum + day.rides.length, 0)} Fahrten`;
      this.errorMessage = '';
      return;
    }
    await this.requestAxess(parts);
  }

  async refreshAxess(): Promise<void> {
    const parts = this.wtpCombined.trim().split(/[-–—/|\\s]+/).filter(Boolean);
    if (parts.length !== 3 || parts[0].length > 8 || parts[1].length > 3 || parts[2].length > 3) {
      this.status = 'WTP-Nummer ungültig';
      this.errorMessage = 'Bitte die drei Teile in der Reihenfolge 8 – 3 – 3 Zeichen eingeben und mit Bindestrichen, Leerzeichen oder Schrägstrichen trennen.';
      this.response = '';
      this.details = this.errorMessage;
      return;
    }
    await this.requestAxess(parts);
  }

  private cacheStorageKey(parts: string[]): string {
    return this.cacheKeyPrefix + parts.join('-');
  }

  private readCache(parts: string[]): AxessCacheEntry | null {
    try {
      const stored = localStorage.getItem(this.cacheStorageKey(parts));
      if (!stored) return null;
      const parsed = JSON.parse(stored) as Partial<AxessCacheEntry>;
      if (!parsed.fetchedAt || !Array.isArray(parsed.days)) return null;
      return {
        fetchedAt: parsed.fetchedAt,
        days: parsed.days,
        overviewRecordCount: parsed.overviewRecordCount ?? 0,
        truncated: parsed.truncated ?? false
      };
    } catch {
      return null;
    }
  }

  private writeCache(parts: string[], entry: AxessCacheEntry): void {
    try {
      localStorage.setItem(this.cacheStorageKey(parts), JSON.stringify(entry));
      this.hasCachedResult = true;
    } catch {
      this.hasCachedResult = false;
    }
  }

  private updateCacheAvailability(): void {
    const parts = this.wtpCombined.trim().split(/[-–—/|\\s]+/).filter(Boolean);
    this.hasCachedResult = parts.length === 3 && this.readCache(parts) !== null;
  }

  private applyCache(entry: AxessCacheEntry, source: 'cache' | 'axess'): void {
    this.days = entry.days;
    this.overviewRecordCount = entry.overviewRecordCount;
    this.truncated = entry.truncated;
    this.fetchedAt = entry.fetchedAt;
    this.dataSource = source;
    this.activeCacheKey = this.cacheKeyPrefix + this.wtpCombined.trim().split(/[-–—/|\\s]+/).filter(Boolean).join('-');
    this.details = `${this.days.filter(day => day.detailStatus === 'parsed').length} von ${this.days.length} Tagesdetailseiten vollständig ausgewertet.`;
    this.response = '';
  }

  formatFetchedAt(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('de-AT', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(date);
  }

  private async requestAxess(wtpParts: string[]): Promise<void> {
    const requestedCacheKey = this.cacheStorageKey(wtpParts);
    if (this.activeCacheKey !== requestedCacheKey) {
      this.days = [];
      this.overviewRecordCount = 0;
      this.truncated = false;
      this.fetchedAt = '';
      this.dataSource = '';
      this.activeCacheKey = requestedCacheKey;
      this.details = '';
      this.response = '';
    }
    this.loading = true;
    this.status = 'Suche bei Axess läuft ...';
    this.details = '';
    this.response = '';
    this.errorMessage = '';
    try {
      const result = await fetch(`${this.workerUrl}/api/axess/golm/search`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ chipId: wtpParts[0], chipIdCrc: wtpParts[1], acceptId: wtpParts[2] })
      });
      let payload: AxessProxyResponse;
      try {
        payload = await result.json() as AxessProxyResponse;
      } catch {
        throw new Error(`Backend lieferte keine gültige JSON-Antwort (HTTP ${result.status}, Content-Type: ${result.headers.get('content-type') ?? 'unbekannt'}).`);
      }
      if (!result.ok) throw new Error(payload.error ?? `Backend HTTP ${result.status}`);
      if (!Array.isArray(payload.days)) throw new Error(payload.error ?? 'Keine Skitage vom Backend erhalten.');
      const cacheEntry: AxessCacheEntry = {
        fetchedAt: new Date().toISOString(),
        days: payload.days,
        overviewRecordCount: payload.overviewRecordCount ?? 0,
        truncated: payload.truncated ?? false
      };
      this.writeCache(wtpParts, cacheEntry);
      this.applyCache(cacheEntry, 'axess');
      this.saveSuccessfulWtp(wtpParts);
      const rideCount = this.days.reduce((sum, day) => sum + day.rides.length, 0);
      this.status = `Axess erfolgreich gelesen · HTTP ${payload.upstreamStatus ?? 'unbekannt'} · ${this.days.length} Skitage · ${rideCount} Fahrten`;
      const parsedDays = this.days.filter(day => day.detailStatus === 'parsed').length;
      const failedDetailDays = this.days.filter(day => day.detailStatus === 'fetch-failed').length;
      if (this.days.length === 0) {
        this.errorMessage = 'Axess hat geantwortet, aber keine Skitage geliefert.';
      } else if (parsedDays === 0) {
        this.errorMessage = 'Die Skitage wurden erkannt, aber keine Detailseite konnte vollständig ausgewertet werden.';
      } else if (failedDetailDays > 0) {
        this.errorMessage = `${failedDetailDays} von ${this.days.length} Tagesdetailseiten konnten nicht geladen werden. Die Auswertung kann an diesen Tagen unvollständig sein.`;
      }
      if (this.errorMessage) {
        this.response = payload.error ?? this.errorMessage;
      }
    } catch (error) {
      const technicalMessage = error instanceof Error ? error.message : String(error);
      this.status = this.days.length > 0
        ? 'Aktualisierung fehlgeschlagen – bisherige Auswertung bleibt erhalten.'
        : 'Abruf fehlgeschlagen';
      this.errorMessage = this.days.length > 0
        ? 'Die Aktualisierung ist fehlgeschlagen. Die zuletzt geladene Auswertung wird weiterhin angezeigt.'
        : 'Die Auswertung konnte nicht geladen werden. Bitte prüfe die Verbindung und versuche es erneut.';
      this.response = technicalMessage;
      console.error('Saisy: Axess request failed', error);
    } finally { this.loading = false; }
  }
}
