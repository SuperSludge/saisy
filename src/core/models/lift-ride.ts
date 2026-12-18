/** One recorded lift access from the Axess usage history. */
export interface LiftRide {
  /** ISO-8601 timestamp including the local offset when known. */
  readonly timestamp: string;
  readonly liftId: string | null;
  readonly liftName: string | null;
  /** Vertical metres reported by Axess; zero is a valid value. */
  readonly verticalMetres: number | null;
  /** Ride duration in seconds when supplied by Axess. */
  readonly durationSeconds: number | null;
}

/** All recorded lift accesses belonging to one calendar ski day. */
export interface SkiDay {
  /** Local ski date in YYYY-MM-DD format. */
  readonly date: string;
  readonly rides: readonly LiftRide[];
  readonly totalVerticalMetres: number;
}
