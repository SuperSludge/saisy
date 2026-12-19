import { Injectable } from '@angular/core';
import type { LiftRide, SkiAreaVisit } from '../../../models/lift-ride';
import type { Tariff } from '../../tariff';
import {
  cheapestApplicableTariff,
  type TariffCandidate,
  type TariffQuote
} from '../../price-calculator';
import type { SkiAreaTariffCalculator, SkiAreaVisitResult } from '../../ski-area-tariff-calculator';

const CURRENCY = 'EUR';

const skiArea = {
  id: 'brandnertal',
  name: 'Brandnertal',
  countryCode: 'AT',
  currency: CURRENCY
};

const PRICES = {
  day: 64.75,
  from1100: 55.25,
  from1200: 50.50,
  from1300: 44.75,
  morning3Hours: 58.25,
  feederOneRide: 13.00,
  feederTwoRides: 25.00,
  feederThreeOrMoreRides: 32.50
} as const;

// Exact Axess identifiers/names only; no fuzzy name matching.
// Dorfbahn and Panoramabahn have confirmed IDs. Palüdb is currently matched
// by its confirmed exact Axess lift name because its liftId is not confirmed.
const FEEDER_LIFT_IDS = new Set(['180-TE', '184-TE']);
const FEEDER_LIFT_NAMES = new Set([
  'BRA-Palüdb',
  'BRA-Dorfbahn',
  'BRA-Panoramab.'
]);

function timestamp(ride: LiftRide): number | null {
  const value = Date.parse(ride.timestamp);
  return Number.isFinite(value) ? value : null;
}

function clockMinutes(ride: LiftRide): number | null {
  const match = ride.timestamp.match(/T(\\d{2}):(\\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function makeTariff(id: string, name: string, kind: Tariff['kind'], price: number, durationMinutes: number | null = null): Tariff {
  return {
    id: 'brandnertal-' + id,
    skiArea,
    name,
    kind,
    price,
    currency: CURRENCY,
    validFrom: null,
    validTo: null,
    durationMinutes,
    validFromTime: null,
    validToTime: null,
    coveredLiftIds: null
  };
}

function candidate(
  tariff: Tariff,
  isApplicable: (visit: SkiAreaVisit) => boolean,
  reason: (visit: SkiAreaVisit) => string | null = () => null
): TariffCandidate {
  return {
    tariff,
    isApplicable,
    createQuote: (visit): TariffQuote => ({
      tariff,
      totalPrice: tariff.price,
      currency: CURRENCY,
      eligible: true,
      reason: reason(visit)
    })
  };
}

function isFeederRide(ride: LiftRide): boolean {
  return (ride.liftId !== null && FEEDER_LIFT_IDS.has(ride.liftId)) ||
    (ride.liftName !== null && FEEDER_LIFT_NAMES.has(ride.liftName));
}

function allRidesWithinMinutes(visit: SkiAreaVisit, minutes: number): boolean {
  const times = visit.rides.map(timestamp);
  if (times.length === 0 || times.some(value => value === null)) return false;
  const validTimes = times as number[];
  return Math.max(...validTimes) - Math.min(...validTimes) <= minutes * 60_000;
}

@Injectable()
export class BrandnertalTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'brandnertal';

  calculate(_date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const hasRides = visit.rides.length > 0;
    const firstRideTime = visit.rides.length
      ? Math.min(...visit.rides.map(ride => clockMinutes(ride) ?? Number.POSITIVE_INFINITY))
      : Number.POSITIVE_INFINITY;
    const onlyFeederLifts = hasRides && visit.rides.every(isFeederRide);
    const feederPrice = visit.rides.length === 1
      ? PRICES.feederOneRide
      : visit.rides.length === 2
        ? PRICES.feederTwoRides
        : PRICES.feederThreeOrMoreRides;

    const candidates: TariffCandidate[] = [
      candidate(
        makeTariff('day', 'Brandnertal – Tageskarte (Modellpreis)', 'day', PRICES.day),
        () => hasRides
      ),
      candidate(
        makeTariff('from-1100', 'Brandnertal – Tageskarte ab 11:00 (Modellpreis)', 'half-day', PRICES.from1100),
        () => hasRides && firstRideTime >= 11 * 60
      ),
      candidate(
        makeTariff('from-1200', 'Brandnertal – Tageskarte ab 12:00 (Modellpreis)', 'half-day', PRICES.from1200),
        () => hasRides && firstRideTime >= 12 * 60
      ),
      candidate(
        makeTariff('from-1300', 'Brandnertal – Tageskarte ab 13:00 (Modellpreis)', 'half-day', PRICES.from1300),
        () => hasRides && firstRideTime >= 13 * 60
      ),
      candidate(
        makeTariff('morning-3-hours', 'Brandnertal – Morgenkarte 3 Stunden (Modellpreis)', 'hourly', PRICES.morning3Hours, 180),
        () => hasRides && allRidesWithinMinutes(visit, 180),
        () => 'Alle erfassten Axess-Einträge liegen innerhalb von 3 Stunden.'
      ),
      candidate(
        makeTariff('feeder-ride', 'Brandnertal – Zubringer, 1 Fahrt', 'single-ride', PRICES.feederOneRide),
        () => onlyFeederLifts && visit.rides.length === 1,
        () => '1 Fahrt auf Palüdbahn, Dorfbahn oder Panoramabahn.'
      ),
      candidate(
        makeTariff('feeder-two-rides', 'Brandnertal – Zubringer, 2 Fahrten', 'single-ride', PRICES.feederTwoRides),
        () => onlyFeederLifts && visit.rides.length === 2,
        () => '2 Fahrten ausschließlich auf Palüdbahn, Dorfbahn oder Panoramabahn.'
      ),
      candidate(
        makeTariff('feeder-three-or-more-rides', 'Brandnertal – Zubringer, 3 oder mehr Fahrten', 'single-ride', PRICES.feederThreeOrMoreRides),
        () => onlyFeederLifts && visit.rides.length >= 3,
        () => `${visit.rides.length} Fahrten ausschließlich auf Palüdbahn, Dorfbahn oder Panoramabahn.`
      )
    ];

    const cheapest = cheapestApplicableTariff(visit, candidates);
    return {
      skiAreaId: this.skiAreaId,
      supported: true,
      quotes: cheapest ? [cheapest] : [],
      cheapest
    };
  }
}
