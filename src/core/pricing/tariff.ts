import type { SkiArea } from '../models/ski-area';

export type TariffKind = 'single-ride' | 'hourly' | 'half-day' | 'day';

/**
 * An explicitly configured ticket offer. Prices must come from a verified
 * price source for the relevant date; the calculator never guesses them.
 */
export interface Tariff {
  readonly id: string;
  readonly skiArea: SkiArea;
  readonly name: string;
  readonly kind: TariffKind;
  readonly price: number;
  readonly currency: string;
  /** Inclusive local calendar dates. Null means no configured boundary. */
  readonly validFrom: string | null;
  readonly validTo: string | null;
  /** Duration from the first recorded lift access; used by hourly/half-day tickets. */
  readonly durationMinutes: number | null;
  /** Optional inclusive daily time window, e.g. 08:00–12:00. */
  readonly validFromTime: string | null;
  readonly validToTime: string | null;
  /** Null means all lifts in this ski area; otherwise every ride must match. */
  readonly coveredLiftNames: readonly string[] | null;
}
