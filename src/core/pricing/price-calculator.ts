import type { SkiAreaVisit, LiftRide } from '../models/lift-ride';
import type { Tariff } from './tariff';

export interface TariffQuote {
  readonly tariff: Tariff;
  readonly totalPrice: number;
  readonly currency: string;
  readonly eligible: boolean;
  readonly reason: string | null;
}

function timeOf(timestamp: string): string | null {
  const match = timestamp.match(/T(\\d{2}:\\d{2})/);
  return match?.[1] ?? null;
}

function timestampOf(ride: LiftRide): number | null {
  const value = Date.parse(ride.timestamp);
  return Number.isFinite(value) ? value : null;
}

function dateIsValid(day: string, tariff: Tariff): boolean {
  return (!tariff.validFrom || day >= tariff.validFrom) &&
    (!tariff.validTo || day <= tariff.validTo);
}

function ridesFitLifts(rides: readonly LiftRide[], tariff: Tariff): boolean {
  if (!tariff.coveredLiftIds) return true;
  return rides.every(ride => ride.liftId !== null && tariff.coveredLiftIds!.includes(ride.liftId));
}

function ridesFitTimeWindow(rides: readonly LiftRide[], tariff: Tariff): boolean {
  if (!tariff.validFromTime && !tariff.validToTime) return true;
  return rides.every(ride => {
    const time = timeOf(ride.timestamp);
    if (!time) return false;
    return (!tariff.validFromTime || time >= tariff.validFromTime) &&
      (!tariff.validToTime || time <= tariff.validToTime);
  });
}

function durationFits(rides: readonly LiftRide[], durationMinutes: number): boolean {
  const times = rides.map(timestampOf);
  if (times.some(value => value === null)) return false;
  const validTimes = times as number[];
  return Math.max(...validTimes) - Math.min(...validTimes) <= durationMinutes * 60_000;
}

/** Calculates every configured ticket option for one visit to one ski area. */
export function calculateVisitPrice(
  date: string,
  visit: SkiAreaVisit,
  tariffs: readonly Tariff[]
): readonly TariffQuote[] {
  return tariffs.map(tariff => {
    const reject = (reason: string): TariffQuote => ({
      tariff, totalPrice: 0, currency: tariff.currency, eligible: false, reason
    });

    if (!visit.rides.length) return reject('Keine Liftfahrten für diesen Skigebietsbesuch vorhanden.');
    if (!Number.isFinite(tariff.price) || tariff.price < 0) return reject('Tarifpreis ist ungültig.');
    if (!dateIsValid(date, tariff)) return reject('Tarif am Skitag nicht gültig.');
    if (!ridesFitLifts(visit.rides, tariff)) return reject('Nicht alle erfassten Lifte sind im Tarif enthalten.');
    if (!ridesFitTimeWindow(visit.rides, tariff)) return reject('Mindestens eine Liftfahrt liegt außerhalb der Tarifzeit.');

    if (tariff.kind === 'single-ride') {
      return {
        tariff,
        totalPrice: tariff.price * visit.rides.length,
        currency: tariff.currency,
        eligible: true,
        reason: `${visit.rides.length} Einzelfahrten × ${tariff.price.toFixed(2)} ${tariff.currency}`
      };
    }

    if (tariff.durationMinutes !== null && !durationFits(visit.rides, tariff.durationMinutes)) {
      return reject('Der Zeitraum zwischen erster und letzter Liftfahrt überschreitet die Ticketdauer.');
    }

    return { tariff, totalPrice: tariff.price, currency: tariff.currency, eligible: true, reason: null };
  });
}

/** Returns the cheapest eligible quote, or null if no configured tariff covers the visit. */
export function cheapestVisitPrice(quotes: readonly TariffQuote[]): TariffQuote | null {
  return quotes.filter(quote => quote.eligible)
    .sort((a, b) => a.totalPrice - b.totalPrice)[0] ?? null;
}

/** A tariff with its own visit-specific applicability rule. */
export interface TariffCandidate {
  readonly tariff: Tariff;
  isApplicable(visit: SkiAreaVisit): boolean;
  createQuote(visit: SkiAreaVisit): TariffQuote;
}

/**
 * Checks tariff candidates from cheapest to most expensive and returns the
 * first tariff that covers the complete visit. Tariffs are never combined.
 */
export function cheapestApplicableTariff(
  visit: SkiAreaVisit,
  candidates: readonly TariffCandidate[]
): TariffQuote | null {
  const ordered = [...candidates].sort((a, b) => a.tariff.price - b.tariff.price);
  for (const candidate of ordered) {
    if (candidate.isApplicable(visit)) {
      return candidate.createQuote(visit);
    }
  }
  return null;
}

