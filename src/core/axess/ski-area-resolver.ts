/** Resolves Axess lift names to the ski area they belong to. */
export class SkiAreaResolver {
  private readonly prefixes: ReadonlyArray<{
    readonly prefix: string;
    readonly skiAreaId: string;
  }> = [
    { prefix: 'SM', skiAreaId: 'silvretta-montafon' },
    { prefix: 'VIW', skiAreaId: 'silvretta-bielerhoehe' },
    { prefix: 'GSL', skiAreaId: 'golm' },
    { prefix: 'GAR', skiAreaId: 'gargellen' },
    { prefix: 'BRA', skiAreaId: 'brandnertal' },
    { prefix: 'MUT', skiAreaId: 'muttersberg' },
    { prefix: 'SNI', skiAreaId: 'schnifis' }
  ];

  resolve(liftName: string | null): string | null {
    if (!liftName) return null;

    const normalized = liftName.trim().toUpperCase();
    const match = this.prefixes.find(({ prefix }) =>
      normalized === prefix || normalized.startsWith(`${prefix}-`) || normalized.startsWith(`${prefix} `)
    );

    return match?.skiAreaId ?? null;
  }
}
