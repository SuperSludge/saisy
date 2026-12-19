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
  id: 'gargellen',
  name: 'Gargellen',
  countryCode: 'AT',
  currency: CURRENCY
};

const PRICES = {
  day: 75.00,
  hourly: 85.00,
  from1130: 65.00,
  from1230: 58.00,
  from1330: 50.00
} as const;

// Official adult refunds for the hourly ticket. The return time is estimated
// as 30 minutes after the last recorded Axess access; this is only an estimate.
const HOURLY_REFUNDS = [
  { maxMinutes: 150, refund: 16.50 },
  { maxMinutes: 180, refund: 14.50 },
  { maxMinutes: 210, refund: 12.50 }
] as const;

function makeTariff(id: string, name: string, kind: Tariff['kind'], price: number, durationMinutes: number | null = null): Tariff {
  return {
    id: 'gargellen-' + id,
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

function timestamp(ride: LiftRide): number | null {
  const value = Date.parse(ride.timestamp);
  return Number.isFinite(value) ? value : null;
}

function clockMinutes(ride: LiftRide): number | null {
  const match = ride.timestamp.match(/T(\d{2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function quote(tariff: Tariff, totalPrice: number, reason: string | null = null): TariffQuote {
  return { tariff, totalPrice, currency: CURRENCY, eligible: true, reason };
}

function candidate(tariff: Tariff, calculate: (visit: SkiAreaVisit) => TariffQuote | null): TariffCandidate {
  return { tariff, calculate };
}

function firstRideAtOrAfter(visit: SkiAreaVisit, minutes: number): boolean {
  if (visit.rides.length === 0) return false;
  const times = visit.rides.map(clockMinutes);
  return times.every(value => value !== null) && Math.min(...times as number[]) >= minutes;
}

@Injectable()
export class GargellenTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'gargellen';

  calculate(_date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const rides = [...visit.rides].sort((a, b) => (timestamp(a) ?? 0) - (timestamp(b) ?? 0));
    const candidates: TariffCandidate[] = [
      candidate(
        makeTariff('day', 'Gargellen – Tageskarte (Modellpreis)', 'day', PRICES.day),
        currentVisit => currentVisit.rides.length > 0
          ? quote(makeTariff('day', 'Gargellen – Tageskarte (Modellpreis)', 'day', PRICES.day), PRICES.day)
          : null
      ),
      candidate(
        makeTariff('from-1130', 'Gargellen – Halbtageskarte ab 11:30 (Modellpreis)', 'half-day', PRICES.from1130),
        currentVisit => firstRideAtOrAfter(currentVisit, 11 * 60 + 30)
          ? quote(makeTariff('from-1130', 'Gargellen – Halbtageskarte ab 11:30 (Modellpreis)', 'half-day', PRICES.from1130), PRICES.from1130)
          : null
      ),
      candidate(
        makeTariff('from-1230', 'Gargellen – Halbtageskarte ab 12:30 (Modellpreis)', 'half-day', PRICES.from1230),
        currentVisit => firstRideAtOrAfter(currentVisit, 12 * 60 + 30)
          ? quote(makeTariff('from-1230', 'Gargellen – Halbtageskarte ab 12:30 (Modellpreis)', 'half-day', PRICES.from1230), PRICES.from1230)
          : null
      ),
      candidate(
        makeTariff('from-1330', 'Gargellen – Halbtageskarte ab 13:30 (Modellpreis)', 'half-day', PRICES.from1330),
        currentVisit => firstRideAtOrAfter(currentVisit, 13 * 60 + 30)
          ? quote(makeTariff('from-1330', 'Gargellen – Halbtageskarte ab 13:30 (Modellpreis)', 'half-day', PRICES.from1330), PRICES.from1330)
          : null
      ),
      candidate(
        makeTariff('hourly', 'Gargellen – Stundenkarte inkl. geschätzter Rückerstattung', 'hourly', PRICES.hourly),
        currentVisit => {
          if (currentVisit.rides.length < 2) return null;
          const ordered = [...currentVisit.rides].sort((a, b) => (timestamp(a) ?? 0) - (timestamp(b) ?? 0));
          const first = timestamp(ordered[0]);
          const last = timestamp(ordered[ordered.length - 1]);
          if (first === null || last === null) return null;
          const estimatedUseMinutes = Math.max(0, (last + 30 * 60_000 - first) / 60_000);
          const refund = HOURLY_REFUNDS.find(bracket => estimatedUseMinutes <= bracket.maxMinutes)?.refund ?? 0;
          const netPrice = Math.max(0, PRICES.hourly - refund);
          const reason = refund > 0
            ? `geschätzte Nutzung ${estimatedUseMinutes.toFixed(0)} min; Rückerstattung ${refund.toFixed(2)} €`
            : `geschätzte Nutzung ${estimatedUseMinutes.toFixed(0)} min; keine Rückerstattung`;
          return quote(
            makeTariff('hourly', 'Gargellen – Stundenkarte inkl. geschätzter Rückerstattung', 'hourly', PRICES.hourly),
            netPrice,
            reason
          );
        }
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
