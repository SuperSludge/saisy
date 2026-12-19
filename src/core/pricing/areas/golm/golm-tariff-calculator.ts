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

// Lift names identify the lift; TE/BE in the Axess code identifies direction.
// The leading numeric code and suffixes such as "Wi" are intentionally ignored.
const POINTS_BY_LIFT_NAME: Readonly<Record<string, number>> = {
  'GSL-Vandans': 10,
  'GSL-Latschau': 6,
  'GSL-MAT': 3,
  'GSL-Matschwitz': 4,
  'GSL-RÄT': 4,
  'GSL-AG': 3,
  'GSL-SÜ': 1,
  'GSL-SL Innerb.': 1,
  'GSL-HKB': 4
};

// Direction-specific values take precedence over the lift-name defaults.
const POINTS_BY_LIFT_AND_DIRECTION: Readonly<Record<string, Readonly<Partial<Record<'TE' | 'BE', number>>>>> = {
  'GSL-Grüneck': { BE: 10 },
  'GSL-Latschau': { TE: 6, BE: 4 },
  'GSL-Matschwitz': { TE: 4, BE: 6 }
};

function liftDirection(liftCode: string | null): 'TE' | 'BE' | null {
  const match = liftCode?.match(/(?:^|-)(TE|BE)(?:-|$)/);
  return match ? match[1] as 'TE' | 'BE' : null;
}

function pointsForRide(ride: LiftRide): number | null {
  if (!ride.liftName) return null;

  const direction = liftDirection(ride.liftCode);
  const directionalPoints = direction
    ? POINTS_BY_LIFT_AND_DIRECTION[ride.liftName]?.[direction]
    : undefined;

  return directionalPoints ?? POINTS_BY_LIFT_NAME[ride.liftName] ?? null;
}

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
    coveredLiftNames: null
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
  const match = ride.timestamp.match(/T(\d{2}):(\d{2})/);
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

  const ridePoints = visit.rides.map(pointsForRide);
  if (ridePoints.some(points => points === null)) return null;

  const points = ridePoints.reduce<number>((sum, value) => sum + (value ?? 0), 0);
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
    const allCandidates = candidates.concat(
      pointQuote
        ? [{
            tariff: pointQuote.tariff,
            calculate: () => pointQuote
          }]
        : []
    );
    const quotes = allCandidates
      .map(item => item.calculate(visit))
      .filter((quote): quote is TariffQuote => quote !== null);
    const cheapest = cheapestApplicableTariff(visit, allCandidates);

    return {
      skiAreaId: this.skiAreaId,
      supported: true,
      quotes,
      cheapest
    };
  }
}
