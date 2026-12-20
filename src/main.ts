import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { BrandnertalTariffCalculator } from './core/pricing/areas/brandnertal/brandnertal-tariff-calculator';
import { GargellenTariffCalculator } from './core/pricing/areas/gargellen/gargellen-tariff-calculator';
import { GolmTariffCalculator } from './core/pricing/areas/golm/golm-tariff-calculator';
import { MuttersbergTariffCalculator } from './core/pricing/areas/muttersberg/muttersberg-tariff-calculator';
import { SchnifisTariffCalculator } from './core/pricing/areas/schnifis/schnifis-tariff-calculator';
import { SilvrettaMontafonTariffCalculator } from './core/pricing/areas/silvretta-montafon/silvretta-montafon-tariff-calculator';
import { SilvrettaBielerhoeheTariffCalculator } from './core/pricing/areas/silvretta-bielerhoehe/silvretta-bielerhoehe-tariff-calculator';
import { SKI_AREA_TARIFF_CALCULATORS } from './core/pricing/ski-area-tariff-calculator';

bootstrapApplication(AppComponent, {
  providers: [
    { provide: SKI_AREA_TARIFF_CALCULATORS, useClass: BrandnertalTariffCalculator, multi: true },
    { provide: SKI_AREA_TARIFF_CALCULATORS, useClass: GargellenTariffCalculator, multi: true },
    { provide: SKI_AREA_TARIFF_CALCULATORS, useClass: GolmTariffCalculator, multi: true },
    { provide: SKI_AREA_TARIFF_CALCULATORS, useClass: MuttersbergTariffCalculator, multi: true },
    { provide: SKI_AREA_TARIFF_CALCULATORS, useClass: SchnifisTariffCalculator, multi: true },
    { provide: SKI_AREA_TARIFF_CALCULATORS, useClass: SilvrettaMontafonTariffCalculator, multi: true },
    { provide: SKI_AREA_TARIFF_CALCULATORS, useClass: SilvrettaBielerhoeheTariffCalculator, multi: true }
  ]
}).catch(error => console.error(error));
