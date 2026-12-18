import type { SkiArea } from '../models/ski-area';
import type { Tariff, TariffKind } from './tariff';

export type PriceStatus = 'estimate' | 'published' | 'observed-max';

export interface WildPassTicket {
  readonly kind: TariffKind;
  readonly label: string;
  readonly price: number;
  readonly status: PriceStatus;
}

export interface WildPassAreaCatalog {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly tickets: readonly WildPassTicket[];
}

const SEASON_FROM = '2026-11-01';
const SEASON_TO = '2027-05-01';

const definitions: readonly {
  id: string; name: string; note: string;
  single: number; hourly: number; halfDay: number; day: number;
  supportsAlpineDayTickets: boolean;
}[] = [
  { id: 'silvretta-montafon', name: 'Silvretta Montafon', note: 'Großes Skigebiet; Werte sind vorläufige Saison-Schätzungen.', single: 12, hourly: 59, halfDay: 65, day: 79, supportsAlpineDayTickets: true },
  { id: 'golm', name: 'Golm', note: 'Vorläufige Schätzungen; Axess-Fahrten werden aktuell für dieses Gebiet ausgewertet.', single: 10, hourly: 49, halfDay: 55, day: 69, supportsAlpineDayTickets: true },
  { id: 'gargellen', name: 'Gargellen', note: 'Vorläufige Saison-Schätzungen.', single: 10, hourly: 49, halfDay: 55, day: 69, supportsAlpineDayTickets: true },
  { id: 'kristberg', name: 'Kristberg', note: 'Kleineres Gebiet; Ticketangebot und Betriebszeiten vor Preisvergleich verifizieren.', single: 9, hourly: 39, halfDay: 45, day: 55, supportsAlpineDayTickets: true },
  { id: 'silvretta-bielerhoehe', name: 'Silvretta-Bielerhöhe', note: 'Schwerpunkt Wintererlebnis/Langlauf; keine alpine Lift-Tageskarte angenommen.', single: 0, hourly: 0, halfDay: 0, day: 0, supportsAlpineDayTickets: false },
  { id: 'muttersberg', name: 'Muttersberg', note: 'Bergbahn-Ausflugsgebiet; kein alpines Skiticket angenommen.', single: 0, hourly: 0, halfDay: 0, day: 0, supportsAlpineDayTickets: false },
  { id: 'brandnertal', name: 'Brandnertal', note: 'Vorläufige Saison-Schätzungen für das Skigebiet Brandnertal.', single: 11, hourly: 55, halfDay: 61, day: 75, supportsAlpineDayTickets: true },
  { id: 'schnifisberg', name: 'Schnifisberg', note: 'Kleiner Liftbetrieb; vereinfachte Schätzwerte, Tarifstruktur prüfen.', single: 7, hourly: 25, halfDay: 29, day: 35, supportsAlpineDayTickets: true },
  { id: 'gurtis', name: 'Gurtis', note: 'Kleiner Liftbetrieb; vereinfachte Schätzwerte, Tarifstruktur prüfen.', single: 7, hourly: 25, halfDay: 29, day: 35, supportsAlpineDayTickets: true },
  { id: 'bazora', name: 'Bazora', note: 'Kleiner Liftbetrieb; vereinfachte Schätzwerte, Tarifstruktur prüfen.', single: 7, hourly: 25, halfDay: 29, day: 35, supportsAlpineDayTickets: true }
];

export const WILD_PASS_AREAS: readonly WildPassAreaCatalog[] = definitions.map(area => ({
  id: area.id,
  name: area.name,
  note: area.note,
  tickets: area.supportsAlpineDayTickets ? [
    { kind: 'single-ride', label: 'Einzelfahrt', price: area.single, status: 'estimate' },
    { kind: 'hourly', label: '3-Stunden-Karte', price: area.hourly, status: 'estimate' },
    { kind: 'half-day', label: 'Halbtageskarte', price: area.halfDay, status: 'estimate' },
    { kind: 'day', label: 'Tageskarte', price: area.day, status: 'estimate' }
  ] : []
}));

const areaById = new Map(definitions.map(area => [area.id, area]));

export const WILD_PASS_TARIFFS: readonly Tariff[] = definitions
  .filter(area => area.supportsAlpineDayTickets)
  .flatMap(area => {
    const skiArea: SkiArea = { id: area.id, name: area.name, countryCode: 'AT', currency: 'EUR' };
    const products: readonly { kind: TariffKind; name: string; price: number; durationMinutes: number | null }[] = [
      { kind: 'single-ride', name: 'Einzelfahrt', price: area.single, durationMinutes: null },
      { kind: 'hourly', name: '3-Stunden-Karte', price: area.hourly, durationMinutes: 180 },
      { kind: 'half-day', name: 'Halbtageskarte', price: area.halfDay, durationMinutes: 240 },
      { kind: 'day', name: 'Tageskarte', price: area.day, durationMinutes: null }
    ];
    return products.map(product => ({
      id: area.id + '-' + product.kind,
      skiArea,
      name: product.name,
      kind: product.kind,
      price: product.price,
      currency: 'EUR',
      validFrom: SEASON_FROM,
      validTo: SEASON_TO,
      durationMinutes: product.durationMinutes,
      validFromTime: null,
      validToTime: null,
      coveredLiftIds: null
    }));
  });
