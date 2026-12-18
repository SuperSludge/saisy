/**
 * Immutable price data captured from a ski area's online shop.
 * A null price means that no date-specific price could be verified at capture time.
 */
export interface DailyTicketPrices {
  readonly date: string;
  readonly dayTicket: number | null;
  readonly afternoon1130: number | null;
  readonly afternoon1230: number | null;
  readonly hourlyTicket: number | null;
}

export interface SkiAreaPriceSnapshot {
  readonly skiAreaId: string;
  readonly season: string;
  readonly currency: string;
  readonly capturedAt: string;
  readonly sourceUrls: {
    readonly dayTicket: string;
    readonly afternoon1130: string;
    readonly afternoon1230: string;
    readonly hourlyTicket: string;
  };
  readonly notes: readonly string[];
  readonly prices: readonly DailyTicketPrices[];
}
