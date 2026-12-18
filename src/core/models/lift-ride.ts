/** One recorded lift access from the Axess usage history. */
export interface LiftRide {
  /** ISO-8601 timestamp including the local offset when known. */
  readonly timestamp: string;
  readonly liftId: string | null;
  readonly liftName: string | null;
  /** Optional Axess metadata only. Never used for ticket eligibility or pricing. */
  readonly verticalMetres: number | null;
  /** Optional Axess metadata only. Never used for ticket eligibility or pricing. */
  readonly durationSeconds: number | null;
}

/** All recorded lift accesses belonging to one calendar ski day. */
export interface SkiDay {
  /** Local ski date in YYYY-MM-DD format. */
  readonly date: string;
  readonly rides: readonly LiftRide[];
  /** Sum of reported values for display only; may be incomplete or unavailable. */
  readonly totalVerticalMetres: number;
}
