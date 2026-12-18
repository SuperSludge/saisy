
import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  standalone: true,
  template: `
    <main class="container">
      <h1>saisy</h1>
      <p class="subtitle">Ski Cost Optimizer</p>

      <section>
        <h2>Axess WTP-Zugang</h2>

        <label>WTP-Feld 1</label>
        <input
          type="text"
          [value]="wtp1"
          (input)="wtp1 = $any($event.target).value">

        <label>WTP-Feld 2</label>
        <input
          type="text"
          [value]="wtp2"
          (input)="wtp2 = $any($event.target).value">

        <label>WTP-Feld 3</label>
        <input
          type="text"
          [value]="wtp3"
          (input)="wtp3 = $any($event.target).value">

        <button (click)="loadAxessPage()" [disabled]="loading">
          {{ loading ? 'Lade ...' : 'Axess-Seite abrufen' }}
        </button>
      </section>

      <section>
        <h2>Ergebnis</h2>
        <p>{{ status }}</p>
        <pre>{{ response }}</pre>
      </section>
    </main>
  `
})
export class AppComponent {
  wtp1 = '';
  wtp2 = '';
  wtp3 = '';

  loading = false;
  status = 'Noch keine Anfrage durchgeführt.';
  response = '';

  async loadAxessPage(): Promise<void> {
    this.loading = true;
    this.status = 'Rufe Axess-Seite ab ...';
    this.response = '';

    try {
      const result = await fetch(
        'https://kv.axess-ag.at/golm/de/search.php',
        {
          method: 'GET',
          credentials: 'include'
        }
      );

      this.status = `HTTP ${result.status} – ${result.statusText}`;
      this.response = await result.text();
    } catch (error) {
      this.status = 'Fehler beim Abruf';
      this.response = String(error);
    } finally {
      this.loading = false;
    }
  }
}
