import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { GolmTariffCalculator } from './core/pricing/areas/golm/golm-tariff-calculator';
import { SKI_AREA_TARIFF_CALCULATORS } from './core/pricing/ski-area-tariff-calculator';

bootstrapApplication(AppComponent, {
  providers: [
    { provide: SKI_AREA_TARIFF_CALCULATORS, useClass: GolmTariffCalculator, multi: true }
  ]
}).catch(error => console.error(error));
