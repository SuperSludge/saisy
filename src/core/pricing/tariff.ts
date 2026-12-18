import type { SkiArea } from '../models/ski-area';

export type TariffKind = 'single-ride' | 'hourly' | 'half-day' | 'day';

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
  readonly durationMinutes: number | null;
  readonly validFromTime: string | null;
  readonly validToTime: string | null;
}
