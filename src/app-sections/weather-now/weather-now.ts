import { css, html, LitElement } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { Station } from '../../backend-calls/observation-data/observation-data.ts';
import '../weather-section/weather-section.ts';
import '../weather-days/weather-today.ts';
import type { ForecastHour } from '../../backend-calls/forecast-data/forecast-data.ts';
import { getWeatherObservation } from '../../backend-calls/observation-data/weather-symbol-name.ts';
import { windClassification } from '../weather-days/wind-helper.js';

import '../../common-components/expand-icon.ts';
import '../../common-components/smooth-expand.js';
import '../../common-components/svg-icon.js';
import '../../common-components/wind-icon.js';
import '../forecast-header/last-updated.ts';
import '../forecast-header/station-details.ts';

class WeatherNow extends LitElement {
  @property({ type: Array })
  observationData?: Station[];

  @property({ type: Array })
  forecastHours: ForecastHour[] = [];

  @property({ type: Boolean })
  showWind: boolean = false;

  @state()
  private showStationDetails = false;

  static get styles() {
    return css`
      :host {
        display: block;
      }

      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
      }

      .left {
        display: flex;
        flex-direction: column;
        align-items: center;
        grid-column: 1;
        min-width: 0;

        line-height: 0.7;
        margin-left: -8px;
      }

      .left img {
        display: block;

        margin-top: -11px;
      }

      .right {
        grid-column: 2;
        min-width: 0;
      }

      .bottom {
        display: grid;
        grid-column: 1 / -1;
        font-size: var(--font-size-s);
        padding-top: var(--space-l);
      }

      .bottom-row {
        align-items: center;
        display: flex;
        gap: var(--space-m);
        justify-content: space-between;
      }

      .bottom-text {
        flex: 1;
      }

      .details-toggle {
        background: transparent;
        border: 0;
        color: var(--color-dark-and-light);
        cursor: pointer;
        display: grid;
        padding: var(--space-s);
      }

      .details-toggle:focus-visible {
        outline: 2px solid currentColor;
        outline-offset: 2px;
      }

      .station-info {
        display: grid;
        grid-template-areas:
          'label wind'
          'name wind'
          'details details'
          'updated updated';
        grid-template-columns: minmax(0, 1fr) auto;
        line-height: var(--line-height-dense);
      }

      .selected-label {
        color: var(--color-dark-and-light);
        font-size: var(--font-size-xs);
        grid-area: label;
      }

      .selected-name {
        font-size: var(--font-size-m);
        grid-area: name;
      }

      .selected-details {
        grid-area: details;
      }

      .station-info wind-icon {
        grid-area: wind;
        padding-left: var(--space-l);
      }

      .updated {
        grid-area: updated;
        justify-self: end;
        padding-top: var(--space-m);
      }

      .temperature {
        font-family: var(--font-family-primary);
        font-size: var(--font-size-xxxxl);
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

  override render() {
    const selectedStation = this.observationData?.find(
      (station) => station.selectedStation === true
    );

    return html`
      <div class="layout">
        <div class="left">
           <img
                        width="110"
                        height="110"
                        src="${`assets/image/smart/light/11.svg`}"
                      ></img>
          <div class="temperature">
            ${this.observationData?.at(0)?.temperature}<span class="celcius"
              >°c</span
            > <wind-icon
                  .degrees="${selectedStation?.windDirection}"
                  large
                  .rating="${
                    selectedStation?.windGust !== undefined
                      ? windClassification(selectedStation.windGust)
                      : undefined
                  }"
                  whiteGust
                  .windSpeed="${selectedStation?.wind}"
                  .windGustSpeed="${selectedStation?.windGust}"
                ></wind-icon>
          </div>
      </div>
      <div class="right">
        <weather-today
          .hours=${this.forecastHours}
          ?showWind=${this.showWind}
        ></weather-today>
      </div>
      <div class="bottom">
        <div class="bottom-row">
          <div class="bottom-text">
            ${
              this.observationData?.at(0)?.wawaCode !== undefined
                ? getWeatherObservation(
                    this.observationData?.at(0)?.wawaCode,
                    this.observationData?.at(0)?.cloudiness
                  )
                : ''
            }
          </div>
          ${
            selectedStation
              ? html`<button
                  class="details-toggle"
                  type="button"
                  aria-label="${this.showStationDetails
                    ? 'Piilota sääaseman tiedot'
                    : 'Näytä sääaseman tiedot'}"
                  aria-expanded="${this.showStationDetails}"
                  @click=${() => this.toggleStationDetails()}
                >
                  <expand-icon ?open=${this.showStationDetails}></expand-icon>
                </button>`
              : ''
          }
        </div>
        ${
          selectedStation
            ? html`<div class="station-info">
                <smooth-expand
                  class="selected-details"
                  ?expanded=${this.showStationDetails}
                >
                  <station-details
                    .station=${selectedStation}
                  ></station-details>
                </smooth-expand>
              </div>`
            : ''
        }
      </div>
      </div>
    `;
  }

  private toggleStationDetails() {
    this.showStationDetails = !this.showStationDetails;
  }
}

window.customElements.define(WeatherNow.is, WeatherNow);
