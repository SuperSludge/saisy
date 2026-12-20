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

const SKI_TOURING_PRICE = 45.80;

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

function quote(tariff: Tariff): TariffQuote {
  return {
    tariff,
    totalPrice: tariff.price,
    currency: CURRENCY,
    eligible: true,
    reason: 'Vermuntbahn und genau eine erfasste Fahrt mit dem Schlepplift Silvrettasee.'
  };
}

@Injectable()
export class SilvrettaBielerhoeheTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'silvretta-bielerhoehe';

  calculate(_date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const rides = visit.rides;
    const vermuntbahnRides = rides.filter(ride => liftType(ride) === 'vermuntbahn').length;
    const dragLiftRides = rides.filter(ride => liftType(ride) === 'drag-lift').length;
    const unknownRides = rides.length - vermuntbahnRides - dragLiftRides;

    // 2025/26 ski-touring ticket covers the Vermuntbahn, tunnel bus and
    // exactly one ride on the Silvrettasee drag lift.
    const eligible =
      rides.length > 0 &&
      unknownRides === 0 &&
      vermuntbahnRides > 0 &&
      dragLiftRides === 1;

    const tariff = makeTariff(
      'ski-touring',
      'Silvretta Bielerhöhe – Skitourenkarte',
      'day',
      SKI_TOURING_PRICE
    );
    const cheapest = eligible ? quote(tariff) : null;

    return {
      skiAreaId: this.skiAreaId,
      supported: true,
      quotes: cheapest ? [cheapest] : [],
      cheapest
    };
  }
}
