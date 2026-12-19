/** Resolves Axess lift identifiers to the ski area they belong to. */
export class SkiAreaResolver {
  private readonly prefixes: ReadonlyArray<{
    readonly prefix: string;
    readonly skiAreaId: string;
  }> = [
    { prefix: 'SM', skiAreaId: 'silvretta-montafon' },
    { prefix: 'GSL', skiAreaId: 'golm' },
    { prefix: 'BRA', skiAreaId: 'brandnertal' },
    { prefix: 'MUT', skiAreaId: 'muttersberg' },
    { prefix: 'SNI', skiAreaId: 'schnifis' }
  ];

  resolve(liftId: string | null): string | null {
    if (!liftId) return null;

    const normalized = liftId.trim().toUpperCase();
    const match = this.prefixes.find(({ prefix }) =>
      normalized === prefix || normalized.startsWith(`${prefix}-`) || normalized.startsWith(`${prefix} `)
    );

    return match?.skiAreaId ?? null;
  }
}
