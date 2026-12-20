import { Injectable } from '@angular/core';
import type { LiftRide, SkiAreaVisit } from '../../../models/lift-ride';
import type { Tariff } from '../../tariff';
import type { TariffQuote } from '../../price-calculator';
import type { SkiAreaTariffCalculator, SkiAreaVisitResult } from '../../ski-area-tariff-calculator';

const CURRENCY = 'EUR';

const skiArea = {
  id: 'silvretta-bielerhoehe',
  name: 'Silvretta Bielerhöhe',
  countryCode: 'AT',
  currency: CURRENCY
};

const PRICES = {
  skiTouring: 45.80,
  day: 53.50,
  dragLiftDay: 31.00,
  dragLiftAfternoon: 19.80
} as const;

function makeTariff(id: string, name: string, kind: Tariff['kind'], price: number): Tariff {
  return {
    id: 'silvretta-bielerhoehe-' + id,
    skiArea,
    name,
    kind,
    price,
    currency: CURRENCY,
    validFrom: '2025-11-01',
    validTo: '2026-06-30',
    durationMinutes: null,
    validFromTime: null,
    validToTime: null,
    coveredLiftNames: null
  };
}

function liftType(ride: LiftRide): 'vermuntbahn' | 'drag-lift' | 'unknown' {
  const name = `${ride.liftName ?? ''} ${ride.liftCode ?? ''}`.toUpperCase();
  if (name.includes('VEB') || name.includes('VERMUNT')) return 'vermuntbahn';
  if (name.includes('SL SILV') || name.includes('SILVRETTA') || name.includes('SILV.')) return 'drag-lift';
  return 'unknown';
}

function clockMinutes(ride: LiftRide): number | null {
  const match = ride.timestamp.match(/T(\\d{2}):(\\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function quote(tariff: Tariff, reason: string): TariffQuote {
  return { tariff, totalPrice: tariff.price, currency: CURRENCY, eligible: true, reason };
}

@Injectable()
export class SilvrettaBielerhoeheTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'silvretta-bielerhoehe';

  calculate(_date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const rides = visit.rides;
    const vermuntbahnRides = rides.filter(ride => liftType(ride) === 'vermuntbahn').length;
    const dragLiftRides = rides.filter(ride => liftType(ride) === 'drag-lift').length;
    const quotes: TariffQuote[] = [];

    // 2025/26 ski-touring ticket: Vermuntbahn + tunnel bus + one drag-lift ride.
    // The Axess record contains the Vermuntbahn and drag-lift accesses; the bus
    // transfer is not represented as a lift ride.
    if (vermuntbahnRides > 0 && dragLiftRides === 1) {
      const tariff = makeTariff('ski-touring', 'Silvretta Bielerhöhe – Skitourenkarte', 'day', PRICES.skiTouring);
      quotes.push(quote(tariff, 'Vermuntbahn und genau eine erfasste Fahrt mit dem Schlepplift Silvrettasee.'));
    }

    if (vermuntbahnRides > 0 && dragLiftRides > 1) {
      const tariff = makeTariff('day', 'Silvretta Bielerhöhe – Tageskarte', 'day', PRICES.day);
      quotes.push(quote(tariff, 'Vermuntbahn und mehrere erfasste Fahrten mit dem Schlepplift; Tageskarte.'));
    }

    if (vermuntbahnRides === 0 && dragLiftRides > 0) {
      const firstRide = [...rides]
        .filter(ride => liftType(ride) === 'drag-lift')
        .map(clockMinutes);
      if (firstRide.every(value => value !== null)) {
        const firstTime = Math.min(...firstRide as number[]);
        if (firstTime >= 13 * 60) {
          const tariff = makeTariff('drag-lift-afternoon', 'Silvrettasee – Schlepplift-Nachmittagskarte ab 13:00', 'half-day', PRICES.dragLiftAfternoon);
          quotes.push(quote(tariff, 'Nur Schlepplift-Zugänge; erster erfasster Zugang ab 13:00.'));
        }
      }
      const tariff = makeTariff('drag-lift-day', 'Silvrettasee – Schlepplift-Tageskarte', 'day', PRICES.dragLiftDay);
      quotes.push(quote(tariff, 'Nur Zugänge zum Schlepplift Silvrettasee.'));
    }

    const cheapest = quotes.reduce<TariffQuote | null>(
      (best, current) => !best || current.totalPrice < best.totalPrice ? current : best,
      null
    );

    return {
      skiAreaId: this.skiAreaId,
      supported: true,
      quotes,
      cheapest
    };
  }
}
