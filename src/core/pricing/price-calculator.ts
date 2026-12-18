import type { SkiDay } from '../models/lift-ride';
import type { Tariff } from './tariff';

export interface TariffQuote {
  readonly tariff: Tariff;
  readonly totalPrice: number;
  readonly currency: string;
  readonly eligible: boolean;
  readonly reason: string | null;
}

/**
 * Pricing rules will be implemented against explicit resort tariff validity
 * data. Never infer ticket validity from first/last lift access alone.
 */
export function calculateDayPrice(
  _day: SkiDay,
  _tariffs: readonly Tariff[]
): readonly TariffQuote[] {
  throw new Error('Tariff calculation is not implemented yet.');
}
