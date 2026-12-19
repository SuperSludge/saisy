/** One recorded lift access from the Axess usage history. */
export interface LiftRide {
  /** ISO-8601 timestamp including the local offset when known. */
  readonly timestamp: string;
  readonly liftCode: string | null;
  readonly liftName: string | null;
  /** Optional Axess metadata only. Never used for ticket eligibility or pricing. */
  readonly verticalMetres: number | null;
  /** Optional Axess metadata only. Never used for ticket eligibility or pricing. */
  readonly durationSeconds: number | null;
}

/** One independently priced visit to a single ski area within a ski day. */
export interface SkiAreaVisit {
  readonly skiAreaId: string;
  readonly rides: readonly LiftRide[];
  /** Display-only sum; may be incomplete or unavailable. Never used for pricing. */
  readonly totalVerticalMetres: number;
}

/** A calendar day can contain one or more independently priced ski-area visits. */
export interface SkiDay {
  /** Local ski date in YYYY-MM-DD format. */
  readonly date: string;
  readonly visits: readonly SkiAreaVisit[];
}
