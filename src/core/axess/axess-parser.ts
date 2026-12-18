import type { LiftRide, SkiDay } from '../models/lift-ride';

export interface AxessOverviewRecord {
  readonly date: string;
  readonly detailUrl: string;
}

export interface AxessDayRecord {
  readonly date: string;
  readonly rides: readonly LiftRide[];
}

export interface AxessParser {
  parseOverview(html: string, baseUrl: string): readonly AxessOverviewRecord[];
  parseDayDetails(html: string, expectedDate: string): AxessDayRecord;
}

/**
 * Keep parsing independent of Angular, browser APIs, Node.js and hosting.
 * Implement concrete selectors only after saving real Axess HTML fixtures.
 */
export function toSkiDay(record: AxessDayRecord): SkiDay {
  return {
    date: record.date,
    rides: record.rides,
    totalVerticalMetres: record.rides.reduce(
      (sum, ride) => sum + (ride.verticalMetres ?? 0),
      0
    )
  };
}
