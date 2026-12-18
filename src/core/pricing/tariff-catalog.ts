import type { SkiArea } from '../models/ski-area';
import type { Tariff, TariffKind } from './tariff';

export type PriceStatus = 'published' | 'dynamic' | 'unverified' | 'not-applicable';

export interface WildPassTicket {
  readonly id: string;
  readonly label: string;
  readonly kind: TariffKind | null;
  /** Null means that no fixed, verified price can safely be used. */
  readonly price: number | null;
  readonly status: PriceStatus;
  readonly sourceUrl: string;
  readonly note: string;
}

export interface WildPassAreaCatalog {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly tickets: readonly WildPassTicket[];
}

const SEASON_FROM = '2026-11-01';
const SEASON_TO = '2027-05-01';

const areas: readonly WildPassAreaCatalog[] = [
  {
    id: 'silvretta-montafon',
    name: 'Silvretta Montafon',
    note: 'Tages- und Stundenkarten sind dynamisch. Der Webshop zeigt einen datumsabhängigen Preis; ein „ab“-Preis ist kein belastbarer Tagespreis.',
    tickets: [
      { id: 'day', label: '1-Tageskarte', kind: 'day', price: null, status: 'dynamic', sourceUrl: 'https://www.silvretta-montafon.at/de/shop/1-tag-silvretta-montafon_t_633722', note: 'Offizieller Webshop: ab € 59,00; konkreter Preis abhängig vom Skitag und Buchungszeitpunkt.' },
      { id: 'hourly', label: 'Stundenkarte', kind: 'hourly', price: null, status: 'dynamic', sourceUrl: 'https://www.silvretta-montafon.at/de/shop/stundenkarte_t_29219', note: 'Offizieller Webshop: ab € 65,00; kein fixer Preis.' }
    ]
  },
  {
    id: 'golm',
    name: 'Golm',
    note: 'Skitages- und Vormittagskarten werden dynamisch verkauft. Die statischen 2025/26-Werte auf der Preisseite sind ausdrücklich nicht als 2026/27-Preise übernommen.',
    tickets: [
      { id: 'day', label: '1-Tageskarte ab 08:00', kind: 'day', price: null, status: 'dynamic', sourceUrl: 'https://www.golm.at/de/preise-service/preise', note: 'Datum und Buchungszeitpunkt bestimmen den Webshop-Preis.' },
      { id: 'day-1130', label: 'Tageskarte ab 11:30 / 12:30 / 13:30', kind: 'half-day', price: null, status: 'dynamic', sourceUrl: 'https://www.golm.at/de/preise-service/preise', note: 'Mehrere Startzeiten; konkrete Produkte und Preise im Webshop.' },
      { id: 'morning', label: 'Vormittagskarte (3 Stunden)', kind: 'hourly', price: null, status: 'dynamic', sourceUrl: 'https://www.golm.at/de/preise-service/preise', note: 'Offiziell als 3-Stunden-Karte ausgewiesen; Preis dynamisch.' }
    ]
  },
  {
    id: 'gargellen',
    name: 'Gargellen',
    note: 'Tageskarten und Stundenkarte sind im offiziellen Webshop dynamisch bepreist.',
    tickets: [
      { id: 'day', label: '1-Tageskarte ab 08:30', kind: 'day', price: null, status: 'dynamic', sourceUrl: 'https://touren.montafon.at/gargellen/de/besuch-planen/preise', note: 'Weitere Startzeiten 11:30, 12:30 und 13:30 im Shop.' },
      { id: 'hourly', label: 'Stundenkarte', kind: 'hourly', price: null, status: 'dynamic', sourceUrl: 'https://touren.montafon.at/gargellen/de/besuch-planen/preise', note: 'Preis erst nach Auswahl im Webshop.' }
    ]
  },
  {
    id: 'kristberg',
    name: 'Kristberg',
    note: 'Der offizielle Shop führt dynamische Tageskarten und Nachmittagskarten. Die dort angezeigten „ab“-Preise werden nicht als fixer Preis gespeichert.',
    tickets: [
      { id: 'day', label: '1-Tageskarte Kristberg', kind: 'day', price: null, status: 'dynamic', sourceUrl: 'https://shop.kristbergbahn.at/de/alle-tickets?state=winter&ticket-category=dayTicket', note: 'Offizieller Shop: ab € 46,00; abhängig von Datum und Buchungszeitpunkt.' },
      { id: 'half-day-1130', label: 'Nachmittagskarte ab 11:30', kind: 'half-day', price: null, status: 'dynamic', sourceUrl: 'https://shop.kristbergbahn.at/de/alle-tickets?state=winter&ticket-category=dayTicket', note: 'Offizieller Shop: ab € 41,50.' },
      { id: 'half-day-1300', label: 'Nachmittagskarte ab 13:00', kind: 'half-day', price: null, status: 'dynamic', sourceUrl: 'https://shop.kristbergbahn.at/de/alle-tickets?state=winter&ticket-category=dayTicket', note: 'Offizieller Shop: ab € 32,50.' }
    ]
  },
  {
    id: 'silvretta-bielerhoehe',
    name: 'Silvretta-Bielerhöhe',
    note: 'Kein klassisches alpines Skigebiet. Es gibt aber einen Schlepplift am Silvrettasee mit eigener Preisliste; nur diese Liftprodukte sind als Skitarife erfasst.',
    tickets: [
      { id: 'single', label: 'Schlepplift Silvrettasee – Einzelfahrt', kind: 'single-ride', price: 5.20, status: 'published', sourceUrl: 'https://www.silvretta-bielerhoehe.at/de/preise-service/preise', note: 'Erwachsene, Winterpreise 2026/27.' },
      { id: 'day', label: 'Schlepplift Silvrettasee – Tageskarte', kind: 'day', price: 32.90, status: 'published', sourceUrl: 'https://www.silvretta-bielerhoehe.at/de/preise-service/preise', note: 'Erwachsene, Winterpreise 2026/27.' },
      { id: 'half-day', label: 'Schlepplift Silvrettasee – Nachmittagskarte ab 13:00', kind: 'half-day', price: 20.60, status: 'published', sourceUrl: 'https://www.silvretta-bielerhoehe.at/de/preise-service/preise', note: 'Erwachsene, Winterpreise 2026/27.' }
    ]
  },
  {
    id: 'muttersberg',
    name: 'Muttersberg',
    note: 'Bestätigt: Ausflugs-Seilbahn mit Berg- und Talfahrten, aber keine alpine Skipass-Tageskarte. Daher kein Skitarif für die Tageskostenberechnung.',
    tickets: [
      { id: 'excursion', label: 'Berg-/Talfahrt (Ausflug, kein Skipass)', kind: null, price: null, status: 'not-applicable', sourceUrl: 'https://www.brandnertal.at/bludenz/en/muttersberg/opening-hours-prices', note: 'Erwachsene: € 13,70 einfache Fahrt bzw. € 25,00 Berg- und Talfahrt. Nicht als Skitarif verwenden.' }
    ]
  },
  {
    id: 'brandnertal',
    name: 'Brandnertal',
    note: 'Tageskarten werden über den offiziellen Webshop verkauft. Der abrufbare Shop-Inhalt lieferte hier keinen verifizierbaren Preis; deshalb bleibt der Preis offen.',
    tickets: [
      { id: 'day', label: '1-Tageskarte Brandnertal', kind: 'day', price: null, status: 'dynamic', sourceUrl: 'https://shop.bergbahnen-brandnertal.at/', note: 'Preis muss nach Auswahl des konkreten Skitags im offiziellen Shop abgerufen werden.' }
    ]
  },
  {
    id: 'schnifisberg',
    name: 'Schnifisberg',
    note: 'Die Seilbahn Schnifis ist eine Ausflugsbahn, kein alpines Skigebiet. Sie akzeptiert den WildPass; daraus folgt aber kein separat zu berechnender Skipass.',
    tickets: [
      { id: 'excursion', label: 'Seilbahntarif (Ausflug, kein Skipass)', kind: null, price: null, status: 'not-applicable', sourceUrl: 'https://www.seilbahn-schnifis.at/seilbahn/tarife-und-oez', note: 'Aktuelle Tarife sind als PDF verlinkt; kein alpiner Skitarif für saisy.' }
    ]
  },
  {
    id: 'gurtis',
    name: 'Gurtis',
    note: 'Für Winter 2026/27 wurde keine aktuelle offizielle Preisliste mit belastbaren Einzelpreisen gefunden. Ältere gemeinsame Tarife mit Bazora werden nicht fortgeschrieben.',
    tickets: [
      { id: 'day', label: 'Skipass Gurtis', kind: 'day', price: null, status: 'unverified', sourceUrl: 'https://www.schilift-bazora.at/', note: 'Aktueller Erwachsenenpreis 2026/27 nicht verifiziert.' }
    ]
  },
  {
    id: 'bazora',
    name: 'Bazora',
    note: 'Für Winter 2026/27 wurde keine aktuelle offizielle Preisliste mit belastbaren Einzelpreisen gefunden. Drittanbieter-Angaben und Vorjahrespreise werden nicht als aktuelle Preise übernommen.',
    tickets: [
      { id: 'day', label: 'Tageskarte Bazora', kind: 'day', price: null, status: 'unverified', sourceUrl: 'https://www.schilift-bazora.at/', note: 'Aktueller Erwachsenenpreis 2026/27 nicht verifiziert.' }
    ]
  }
];

export const WILD_PASS_AREAS: readonly WildPassAreaCatalog[] = areas;

export const WILD_PASS_TARIFFS: readonly Tariff[] = areas.flatMap(area => {
  const skiArea: SkiArea = { id: area.id, name: area.name, countryCode: 'AT', currency: 'EUR' };
  return area.tickets
    .filter((ticket): ticket is WildPassTicket & { kind: TariffKind; price: number } =>
      ticket.kind !== null && ticket.price !== null && ticket.status === 'published')
    .map(ticket => ({
      id: area.id + '-' + ticket.id,
      skiArea,
      name: ticket.label,
      kind: ticket.kind,
      price: ticket.price,
      currency: 'EUR',
      validFrom: SEASON_FROM,
      validTo: SEASON_TO,
      durationMinutes: ticket.kind === 'hourly' ? 180 : null,
      validFromTime: null,
      validToTime: null,
      coveredLiftIds: null
    }));
});
