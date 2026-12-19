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
  id: 'golm',
  name: 'Golm',
  countryCode: 'AT',
  currency: CURRENCY
};

const PRICES = {
  day: 70.00,
  morning3Hours: 58.00,
  from1130: 65.00,
  from1230: 58.00,
  from1330: 50.00,
  point: 1.62
} as const;

// Confirmed Axess lift IDs and point values.
// 3-MB appears in current data but its point value is not yet confirmed.
const POINTS_BY_LIFT_ID: Readonly<Record<string, number>> = {
  '1-TE': 10,       // Golmerbahn I – Vandans
  '19-MT': 6,       // Golmerbahn II – Latschau
  '5-TE-Wi': 4,     // Golmerbahn III – Matschwitz
  '6-TE-Wi': 4,     // Rätikonbahn
  '65-MT': 3,       // Sesselbahn Matschwitz
  '8-TE-Wi': 3,     // Außergolmbahn
  '9-TE-Wi': 1,     // Schlepplift Sücka
  '66-TE-Wi': 1,    // Schlepplift Innerbach
  '7-TE-Wi': 4      // Hüttenkopfbahn
};

function makeTariff(id: string, name: string, kind: Tariff['kind'], price: number, durationMinutes: number | null = null): Tariff {
  return {
    id: 'golm-' + id,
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
    calculate: (visit): TariffQuote | null => isApplicable(visit)
      ? {
          tariff,
          totalPrice: tariff.price,
          currency: CURRENCY,
          eligible: true,
          reason: reason(visit)
        }
      : null
  };
}

function timestamp(ride: LiftRide): number | null {
  const value = Date.parse(ride.timestamp);
  return Number.isFinite(value) ? value : null;
}

function clockMinutes(ride: LiftRide): number | null {
  const match = ride.timestamp.match(/T(\\d{2}):(\\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function allRidesWithinMinutes(visit: SkiAreaVisit, minutes: number): boolean {
  const times = visit.rides.map(timestamp);
  if (times.length === 0 || times.some(value => value === null)) return false;
  const validTimes = times as number[];
  return Math.max(...validTimes) - Math.min(...validTimes) <= minutes * 60_000;
}

function pointCardQuote(visit: SkiAreaVisit): TariffQuote | null {
  if (visit.rides.length === 0) return null;

  const unknownIds = visit.rides
    .map(ride => ride.liftId)
    .filter((id): id is string => id === null || POINTS_BY_LIFT_ID[id] === undefined);

  if (unknownIds.length > 0) return null;

  const points = visit.rides.reduce((sum, ride) => sum + POINTS_BY_LIFT_ID[ride.liftId!], 0);
  const totalPrice = points * PRICES.point;
  const tariff = makeTariff(
    'points-card',
    'Golm – Punktekarte',
    'single-ride',
    totalPrice
  );

  return {
    tariff,
    totalPrice,
    currency: CURRENCY,
    eligible: true,
    reason: `${points} Punkte × 1,62 €.`
  };
}

@Injectable()
export class GolmTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'golm';

  calculate(_date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const hasRides = visit.rides.length > 0;
    const firstRideTime = hasRides
      ? Math.min(...visit.rides.map(ride => clockMinutes(ride) ?? Number.POSITIVE_INFINITY))
      : Number.POSITIVE_INFINITY;

    const candidates: TariffCandidate[] = [
      candidate(
        makeTariff('day', 'Golm – Tageskarte', 'day', PRICES.day),
        () => hasRides
      ),
      candidate(
        makeTariff('morning-3-hours', 'Golm – Vormittagskarte (3 Stunden)', 'hourly', PRICES.morning3Hours, 180),
        () => hasRides && allRidesWithinMinutes(visit, 180),
        () => 'Alle erfassten Axess-Einträge liegen innerhalb von 3 Stunden.'
      ),
      candidate(
        makeTariff('from-1130', 'Golm – Tageskarte ab 11:30', 'half-day', PRICES.from1130),
        () => hasRides && firstRideTime >= 11 * 60 + 30
      ),
      candidate(
        makeTariff('from-1230', 'Golm – Tageskarte ab 12:30', 'half-day', PRICES.from1230),
        () => hasRides && firstRideTime >= 12 * 60 + 30
      ),
      candidate(
        makeTariff('from-1330', 'Golm – Tageskarte ab 13:30', 'half-day', PRICES.from1330),
        () => hasRides && firstRideTime >= 13 * 60 + 30
      )
    ];

    const pointQuote = pointCardQuote(visit);
    const cheapest = cheapestApplicableTariff(visit, candidates.concat(
      pointQuote
        ? [{
            tariff: pointQuote.tariff,
            calculate: () => pointQuote
          }]
        : []
    ));

    return {
      skiAreaId: this.skiAreaId,
      supported: true,
      quotes: cheapest ? [cheapest] : [],
      cheapest
    };
  }
}
