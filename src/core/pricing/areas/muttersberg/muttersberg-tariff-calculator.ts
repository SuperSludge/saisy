import { Injectable } from '@angular/core';
import type { SkiAreaVisit } from '../../../models/lift-ride';
import type { Tariff } from '../../tariff';
import type { TariffQuote } from '../../price-calculator';
import type { SkiAreaTariffCalculator, SkiAreaVisitResult } from '../../ski-area-tariff-calculator';

const CURRENCY = 'EUR';
const SINGLE_FARE = 13.70;
const RETURN_FARE = 25.00;

const skiArea = {
  id: 'muttersberg',
  name: 'Muttersberg',
  countryCode: 'AT',
  currency: CURRENCY
};

@Injectable()
export class MuttersbergTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'muttersberg';

  calculate(_date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const rideCount = visit.rides.length;
    const totalPrice = rideCount === 0
      ? 0
      : rideCount === 1
        ? SINGLE_FARE
        : RETURN_FARE + (rideCount - 2) * SINGLE_FARE;

    const tariff: Tariff = {
      id: 'muttersberg-axess-entry-model',
      skiArea,
      name: rideCount === 2
        ? 'Muttersberg – Berg- und Talfahrt'
        : `Muttersberg – ${rideCount} ${rideCount === 1 ? 'Fahrt' : 'Fahrten'}`,
      kind: 'single-ride',
      price: totalPrice,
      currency: CURRENCY,
      validFrom: null,
      validTo: null,
      durationMinutes: null,
      validFromTime: null,
      validToTime: null,
      coveredLiftNames: null
    };

    const quote: TariffQuote = {
      tariff,
      totalPrice,
      currency: CURRENCY,
      eligible: true,
      reason: rideCount === 0
        ? 'Keine Axess-Einträge.'
        : rideCount === 1
          ? '1 Axess-Eintrag × 13,70 € (Berg- oder Talfahrt).'
          : `Retourfahrt 25,00 € + ${rideCount - 2} weitere Einzelfahrt(en) × 13,70 €.`
    };

    return {
      skiAreaId: this.skiAreaId,
      supported: true,
      quotes: [quote],
      cheapest: quote
    };
  }
}
