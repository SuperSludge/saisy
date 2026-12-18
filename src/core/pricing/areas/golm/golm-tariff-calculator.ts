import { Injectable } from '@angular/core';
import type { SkiAreaVisit } from '../../../models/lift-ride';
import { calculateVisitPrice, cheapestVisitPrice } from '../../price-calculator';
import { WILD_PASS_TARIFFS } from '../../tariff-catalog';
import type { SkiAreaTariffCalculator, SkiAreaVisitResult } from '../../ski-area-tariff-calculator';

@Injectable()
export class GolmTariffCalculator implements SkiAreaTariffCalculator {
  readonly skiAreaId = 'golm';

  calculate(date: string, visit: SkiAreaVisit): SkiAreaVisitResult {
    const tariffs = WILD_PASS_TARIFFS.filter(tariff => tariff.skiArea.id === this.skiAreaId);
    const quotes = calculateVisitPrice(date, visit, tariffs);
    return {
      skiAreaId: this.skiAreaId,
      supported: true,
      quotes,
      cheapest: cheapestVisitPrice(quotes)
    };
  }
}
