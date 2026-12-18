import { inject, Injectable } from '@angular/core';
import type { SkiDay } from '../models/lift-ride';
import { cheapestVisitPrice } from './price-calculator';
import { SKI_AREA_TARIFF_CALCULATORS, type SkiDayResult, type SkiAreaVisitResult } from './ski-area-tariff-calculator';

@Injectable({ providedIn: 'root' })
export class SkiTariffService {
  private readonly calculators = inject(SKI_AREA_TARIFF_CALCULATORS);
  private readonly calculatorsByArea = new Map(
    this.calculators.map(calculator => [calculator.skiAreaId, calculator])
  );

  calculateDay(day: SkiDay): SkiDayResult {
    const visits: SkiAreaVisitResult[] = day.visits.map(visit => {
      const calculator = this.calculatorsByArea.get(visit.skiAreaId);
      if (!calculator) {
        return { skiAreaId: visit.skiAreaId, supported: false, quotes: [], cheapest: null };
      }

      const result = calculator.calculate(day.date, visit);
      return { ...result, cheapest: result.cheapest ?? cheapestVisitPrice(result.quotes) };
    });

    const canTotal = visits.every(visit => visit.supported && visit.cheapest !== null);
    const totalPrice = canTotal
      ? visits.reduce((sum, visit) => sum + visit.cheapest!.totalPrice, 0)
      : null;

    return { date: day.date, visits, totalPrice, currency: 'EUR' };
  }
}
