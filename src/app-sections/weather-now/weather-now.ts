import { css, html, LitElement, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { Station } from '../../backend-calls/observation-data/observation-data.ts';
import '../weather-days/weather-today.ts';
import type { ForecastHour } from '../../backend-calls/forecast-data/forecast-data.ts';
import { getWeatherObservation } from '../../backend-calls/observation-data/weather-symbol-name.ts';
import { windClassification } from '../weather-days/wind-helper.js';

import '../../common-components/wind-icon.js';

class WeatherNow extends LitElement {
  @property({ type: Array })
  observationData?: Station[];

  @property({ type: Array })
  forecastHours: ForecastHour[] = [];

  @property({ type: Boolean })
  showWind: boolean = false;

  @state()
  private selectedStation?: Station;

  @state()
  private bottomText = '';

  @state()
  private selectedWindRating = 0;

  static get styles() {
    return css`
      :host {
        display: block;
      }

      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
        padding-top: var(--space-m);
        padding-right: var(--space-xl);
        padding-bottom: var(--space-xl);
      }

      .left {
        line-height: 0.9;
        text-align: center;
      }

      wind-icon {
        position: absolute;
        padding-left: var(--space-l);
        padding-top: var(--space-l);
      }

      .symbol {
        display: block;
        padding-top: 1.5rem;
        padding-left: var(--space-l);
      }

      .right {
        grid-column: 2;
        padding-top: var(--space-xl);
      }

      .bottom {
        display: grid;
        grid-column: 1 / -1;
        font-size: var(--font-size-s);
        padding-top: var(--space-l);
        padding-left: var(--space-xl);
      }

      .temperature {
        font-family: var(--font-family-primary);
        font-size: var(--font-size-xxxl);
        font-weight: var(--font-weight-bold);
      }

      .celcius {
        font-size: var(--font-size-xl);
        font-weight: 500;
        vertical-align: top;
      }
    `;
  }

  static get is() {
    return 'weather-now';
  }

  override willUpdate(changedProperties: PropertyValues<this>) {
    if (!changedProperties.has('observationData')) {
      return;
    }

    const selectedStation = this.observationData?.find(
      (station) => station.selectedStation === true
    );
    this.selectedStation = selectedStation;
    this.selectedWindRating =
      selectedStation?.windGust !== undefined
        ? windClassification(selectedStation.windGust)
        : 0;
    const firstObservation = this.observationData?.at(0);
    this.bottomText =
      firstObservation?.wawaCode !== undefined
        ? getWeatherObservation(
            firstObservation.wawaCode,
            firstObservation.cloudiness
          )
        : '';
  }

  override render() {
    return html`
      <div class="layout">
        <div class="left">
        <wind-icon
                  .degrees="${this.selectedStation?.windDirection}"
                  large
                  .rating="${this.selectedWindRating}"
                  whiteGust
                  .windSpeed="${this.selectedStation?.wind}"
                  .windGustSpeed="${this.selectedStation?.windGust}"
                ></wind-icon>  
         <img
              class="symbol"
              width="96"
              height="96"
              src="${`assets/image/smart/light/11.svg`}"
            ></img>
          <div class="temperature">
            ${
              this.observationData?.at(0)?.temperature
            }<span class="celcius">°c</span> 
          </div>
          
      </div>
      <div class="right">
        <weather-today
          .hours=${this.forecastHours}
          ?showWind=${this.showWind}
        ></weather-today>
      </div>
      <div class="bottom">
        ${this.bottomText}
      </div>
      </div>
    `;
  }
}

window.customElements.define(WeatherNow.is, WeatherNow);
