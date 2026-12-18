import { Injectable } from '@angular/core';
import type { LiftRide, SkiAreaVisit } from '../../../models/lift-ride';
import type { Tariff } from '../../tariff';
import type { TariffQuote } from '../../price-calculator';
import type { SkiAreaTariffCalculator, SkiAreaVisitResult } from '../../ski-area-tariff-calculator';

const CURRENCY = 'EUR';

// Fixed model prices: seasonal online-price means plus a flat €5 allowance.
// The historic daily snapshot is deliberately not read by this calculator.
const PRICES = {
  day: 75.60,
  afternoon1130: 73.81,
  afternoon1230: 53.16,
  hourly: 87.96
} as const;

const HOURLY_REFUNDS = [
  { maxMinutes: 120, refund: 22.50 },
  { maxMinutes: 180, refund: 15.50 },
  { maxMinutes: 240, refund: 9.50 }
] as const;

const skiArea = {
  id: 'silvretta-montafon',
  name: 'Silvretta Montafon',
  countryCode: 'AT',
  currency: CURRENCY
};

function modelTariff(id: string, name: string, kind: Tariff['kind'], price: number): Tariff {
  return {
    id: 'silvretta-montafon-' + id,
    skiArea,
    name,
    kind,
    price,
    currency: CURRENCY,
    validFrom: null,
    validTo: null,
    durationMinutes: null,
    validFromTime: null,
    validToTime: null,
    coveredLiftIds: null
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

function quote(tariff: Tariff, totalPrice: number, reason: string | null = null): TariffQuote {
  return { tariff, totalPrice, currency: CURRENCY, eligible: true, reason };
}

@Injectable()
export class SilvrettaMontafonTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'silvretta-montafon';

  calculate(_date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const rides = [...visit.rides].sort((a, b) => (timestamp(a) ?? 0) - (timestamp(b) ?? 0));
    const quotes: TariffQuote[] = [];

    if (rides.length > 0) {
      quotes.push(quote(
        modelTariff('day', 'Silvretta Montafon – Tageskarte (Modellpreis)', 'day', PRICES.day),
        PRICES.day
      ));

      const firstClock = clockMinutes(rides[0]);
      if (firstClock !== null && firstClock >= 11 * 60 + 30) {
        quotes.push(quote(
          modelTariff('afternoon-1130', 'Nachmittagskarte ab 11:30 (Modellpreis)', 'half-day', PRICES.afternoon1130),
          PRICES.afternoon1130
        ));
      }
      if (firstClock !== null && firstClock >= 12 * 60 + 30) {
        quotes.push(quote(
          modelTariff('afternoon-1230', 'Nachmittagskarte ab 12:30 (Modellpreis)', 'half-day', PRICES.afternoon1230),
          PRICES.afternoon1230
        ));
      }

      // An hourly ticket is considered only when Axess logged at least two
      // accesses. Estimate the return at 30 minutes after the last logged ride.
      // This avoids treating a lone recorded access gondola as a full ride log.
      if (rides.length >= 2) {
        const first = timestamp(rides[0]);
        const last = timestamp(rides[rides.length - 1]);
        if (first !== null && last !== null) {
          const estimatedUseMinutes = Math.max(0, (last + 30 * 60_000 - first) / 60_000);
          const refund = HOURLY_REFUNDS.find(bracket => estimatedUseMinutes <= bracket.maxMinutes)?.refund ?? 0;
          const netPrice = Math.max(0, PRICES.hourly - refund);
          const refundText = refund > 0
            ? `geschätzte Nutzung ${estimatedUseMinutes.toFixed(0)} min; Rückerstattung ${refund.toFixed(2)} €`
            : `geschätzte Nutzung ${estimatedUseMinutes.toFixed(0)} min; keine Rückerstattung ab 4 Stunden`;
          quotes.push(quote(
            modelTariff('hourly', 'Stundenkarte inkl. geschätzter Rückerstattung', 'hourly', PRICES.hourly),
            netPrice,
            refundText
          ));
        }
      }
    }

    const cheapest = quotes.reduce<TariffQuote | null>(
      (best, current) => !best || current.totalPrice < best.totalPrice ? current : best,
      null
    );

    return { skiAreaId: this.skiAreaId, supported: true, quotes, cheapest };
  }
}
