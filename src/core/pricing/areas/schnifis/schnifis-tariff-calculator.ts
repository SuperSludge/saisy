import { Injectable } from '@angular/core';
import type { SkiAreaVisit } from '../../../models/lift-ride';
import type { Tariff } from '../../tariff';
import type { TariffQuote } from '../../price-calculator';
import type { SkiAreaTariffCalculator, SkiAreaVisitResult } from '../../ski-area-tariff-calculator';

const CURRENCY = 'EUR';
const SINGLE_FARE = 14.90;
const RETURN_FARE = 21.00;
const DAY_FARE = 23.00;

const skiArea = {
  id: 'schnifis',
  name: 'Schnifis',
  countryCode: 'AT',
  currency: CURRENCY
};

function makeTariff(id: string, name: string, kind: Tariff['kind'], price: number): Tariff {
  return {
    id: 'schnifis-' + id,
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
    coveredLiftNames: null
  };
}

function quote(tariff: Tariff, totalPrice: number, reason: string): TariffQuote {
  return {
    tariff,
    totalPrice,
    currency: CURRENCY,
    eligible: true,
    reason
  };
}

@Injectable()
export class SchnifisTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'schnifis';

  calculate(_date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const bergfahrten = visit.rides.filter(ride => ride.liftName?.trim() === 'SNI Bergfahrt').length;
    const talfahrten = visit.rides.filter(ride => ride.liftName?.trim() === 'SNI Talfahrt').length;
    const recognizedRides = bergfahrten + talfahrten;
    const hasUnknownRide = recognizedRides !== visit.rides.length;

    if (visit.rides.length === 0 || hasUnknownRide) {
      return {
        skiAreaId: this.skiAreaId,
        supported: false,
        quotes: [],
        cheapest: null
      };
    }

    const returnTrips = Math.min(bergfahrten, talfahrten);
    const singleRides = Math.abs(bergfahrten - talfahrten);
    const rideBasedPrice = returnTrips * RETURN_FARE + singleRides * SINGLE_FARE;

    const returnTariff = makeTariff(
      'return-and-single-rides',
      'Schnifis – Berg- und Talfahrt / Einzelfahrten',
      'single-ride',
      rideBasedPrice
    );
    const dayTariff = makeTariff('day', 'Schnifis – Tageskarte (24 Stunden)', 'day', DAY_FARE);

    const rideQuote = quote(
      returnTariff,
      rideBasedPrice,
      `${returnTrips} × Berg- und Talfahrt à 21,00 €; ${singleRides} einzelne Fahrt(en) à 14,90 €.`
    );
    const dayQuote = quote(
      dayTariff,
      DAY_FARE,
      'Tageskarte für die erfassten Fahrten.'
    );

    const quotes = [rideQuote, dayQuote].sort((a, b) => a.totalPrice - b.totalPrice);
    const cheapest = quotes[0];

    return {
      skiAreaId: this.skiAreaId,
      supported: true,
      quotes,
      cheapest
    };
  }
}
