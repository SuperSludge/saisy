import type { SkiAreaVisit, SkiDay } from '../models/lift-ride';
import type { TariffQuote } from './price-calculator';

export interface SkiAreaVisitResult {
  readonly skiAreaId: string;
  readonly supported: boolean;
  readonly quotes: readonly TariffQuote[];
  readonly cheapest: TariffQuote | null;
}

export interface SkiDayResult {
  readonly date: string;
  readonly visits: readonly SkiAreaVisitResult[];
  /** Null if at least one visit has no supported, calculable ticket option. */
  readonly totalPrice: number | null;
  readonly currency: string;
}

export interface SkiAreaTariffCalculator {
  readonly skiAreaId: string;
  calculate(date: string, visit: SkiAreaVisit): SkiAreaVisitResult;
}

/** Multi-provider token: each ski-area calculator is registered through Angular DI. */
import { InjectionToken } from '@angular/core';

export const SKI_AREA_TARIFF_CALCULATORS =
  new InjectionToken<readonly SkiAreaTariffCalculator[]>('SKI_AREA_TARIFF_CALCULATORS');
