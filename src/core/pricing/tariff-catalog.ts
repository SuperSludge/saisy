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
      { id: 'day', label: '1-Tageskarte', kind: 'day', price: null, status: 'dynamic', sourceUrl: 'https://www.silvretta-montafon.at/de/shop/tickets', note: 'Offizieller Shop: 1-Tageskarte ab € 64,00; konkrete Tagespreise variieren nach Datum und Buchungszeitpunkt. Stundenkarte ab € 70,50; Nachmittagskarten ab € 58,00 bzw. € 43,00.' },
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
      { id: 'day', label: '1-Tageskarte ab 08:30', kind: 'day', price: null, status: 'dynamic', sourceUrl: 'https://www.montafon.at/gargellen/de/besuch-planen/preise', note: 'Weitere Startzeiten 11:30, 12:30 und 13:30 im Shop.' },
      { id: 'hourly', label: 'Stundenkarte', kind: 'hourly', price: null, status: 'dynamic', sourceUrl: 'https://touren.montafon.at/gargellen/de/besuch-planen/preise', note: 'Preis erst nach Auswahl im Webshop.' }
    ]
  },
  {
    id: 'kristberg',
    name: 'Kristberg',
    note: 'Der offizielle Shop führt dynamische Tageskarten und Nachmittagskarten. Die dort angezeigten „ab“-Preise werden nicht als fixer Preis gespeichert.',
    tickets: [
      { id: 'day', label: '1-Tageskarte Kristberg', kind: 'day', price: null, status: 'dynamic', sourceUrl: 'https://shop.kristbergbahn.at/de/alle-tickets?state=winter&ticket-category=dayTicket', note: 'Der offizielle Shop zeigt die Tageskarte; ein verlässlicher fixer 2026/27-Preis wurde aus der öffentlich auslesbaren Produktübersicht nicht übernommen.' },
      { id: 'half-day-1130', label: 'Nachmittagskarte ab 11:30', kind: 'half-day', price: null, status: 'dynamic', sourceUrl: 'https://shop.kristbergbahn.at/de/alle-tickets?state=winter&ticket-category=dayTicket', note: 'Preis wird im offiziellen Shop nach Auswahl des Produkts/Datums angezeigt; hier nicht als Festpreis übernommen.' },
      { id: 'half-day-1300', label: 'Nachmittagskarte ab 13:00', kind: 'half-day', price: null, status: 'dynamic', sourceUrl: 'https://shop.kristbergbahn.at/de/alle-tickets?state=winter&ticket-category=dayTicket', note: 'Preis wird im offiziellen Shop nach Auswahl des Produkts/Datums angezeigt; hier nicht als Festpreis übernommen.' }
    ]
  },
  {
    id: 'silvretta-bielerhoehe',
    name: 'Silvretta-Bielerhöhe',
    note: 'Kein klassisches alpines Skigebiet. Es gibt aber einen Schlepplift am Silvrettasee mit eigener Preisliste; nur diese Liftprodukte sind als Skitarife erfasst.',
    tickets: [
      { id: 'single', label: 'Schlepplift Silvrettasee – Einzelfahrt', kind: 'single-ride', price: 5.20, status: 'published', sourceUrl: 'https://www.silvretta-bielerhoehe.at/de/preise-service/preise', note: 'Erwachsene, Winterpreise 2026/27.' },
      { id: 'day', label: 'Schlepplift Silvrettasee – Tageskarte', kind: 'day', price: 32.90, status: 'published', sourceUrl: 'https://www.silvretta-bielerhoehe.at/de/preise-service/preise', note: 'Erwachsene, Winterpreise 2026/27. Gilt nur für den Schlepplift, nicht für das gesamte Montafon.' },
      { id: 'silvretta-day', label: 'Silvretta Tageskarte (Vermuntbahn, Tunnelbus, Schlepplift)', kind: 'day', price: 56.00, status: 'published', sourceUrl: 'https://www.silvretta-bielerhoehe.at/de/preise-service/preise', note: 'Erwachsene, Winterpreise 2026/27. Kombiprodukt, nicht mit einer alpinen Skigebiets-Tageskarte verwechseln.' },
      { id: 'half-day', label: 'Schlepplift Silvrettasee – Nachmittagskarte ab 13:00', kind: 'half-day', price: 20.60, status: 'published', sourceUrl: 'https://www.silvretta-bielerhoehe.at/de/preise-service/preise', note: 'Erwachsene, Winterpreise 2026/27.' }
    ]
  },
  {
    id: 'muttersberg',
    name: 'Muttersberg',
    note: 'Bestätigt: keine eigene alpine Skipass-Tageskarte. Der Muttersberg akzeptiert aber den WildPass (Jahres-, Saison- und 2–14-Tage-Karte). Die regulären Berg-/Talfahrten sind Ausflugstarife und keine Einzelfahrten für die Skitag-Berechnung.',
    tickets: [
      { id: 'excursion', label: 'Berg-/Talfahrt (Ausflug, kein Skipass)', kind: null, price: null, status: 'not-applicable', sourceUrl: 'https://www.muttersberg.at/Betriebszeiten-Preise/Einzelfahrten', note: 'Keine alpine Tageskarte im offiziellen Angebot ersichtlich. Die Bahn nennt Jahres-, Saison- und Mehrtages-WildPass als gültige Partnerkarten.' }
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
      { id: 'excursion', label: 'Seilbahntarif (Ausflug, kein Skipass)', kind: null, price: null, status: 'not-applicable', sourceUrl: 'https://www.seilbahn-schnifis.at/seilbahn/tarife-und-oez', note: 'Die Bahn akzeptiert den WildPass als Partnerkarte. Eigene Tarife sind Bergbahn-Ausflugstarife, kein alpiner Skiticket-Tarif.' }
    ]
  },
  {
    id: 'gurtis',
    name: 'Gurtis',
    note: 'Die verfügbare offizielle Liftseite nennt weiterhin die Saison 2025/26: Tageskarte € 24 Erwachsene, 4-Stunden € 21, 2-Stunden € 15, 5-Punkte € 17, Einzelfahrt € 5. Für 2026/27 ist kein aktueller Tarif bestätigt; daher bleibt der Preis offen.',
    tickets: [
      { id: 'day', label: 'Skipass Gurtis', kind: 'day', price: null, status: 'unverified', sourceUrl: 'https://www.schilift-bazora.at/', note: 'Aktueller Erwachsenenpreis 2026/27 nicht verifiziert.' }
    ]
  },
  {
    id: 'bazora',
    name: 'Bazora',
    note: 'Für Gurtis/Bazora ist nur ein gemeinsamer offizieller Preisstand 2025/26 auffindbar. Diese Vorjahrespreise werden nicht als gültige 2026/27-Preise übernommen.',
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
      coveredLiftNames: null
    }));
});
