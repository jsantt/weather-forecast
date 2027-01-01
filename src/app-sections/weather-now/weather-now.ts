import { css, html, LitElement, nothing, svg, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { Station } from '../../backend-calls/observation-data/observation-data.ts';
import type { ForecastHour } from '../../backend-calls/forecast-data/forecast-data.ts';
import {
  getSymbolName,
  getWeatherObservation,
} from '../../backend-calls/observation-data/weather-symbol-name.ts';
import { windClassification } from '../weather-days/wind-helper.js';

import '../../common-components/weather-symbol-small.js';
import '../../common-components/wind-icon.js';
import '../forecast-header/last-updated.ts';

type WeatherHourDisplay = {
  hour: ForecastHour;
  hourLabel: string;
  symbol?: number;
  symbolName: string;
  gridColumn: number;
  temperature: number | undefined;
  feelsLike: number | undefined;
  windRating: number;
  isHighestWindGust: boolean;
  rainProbabilityText: string;
  rainHeight: number;
  showRainBar: boolean;
};

class WeatherNow extends LitElement {
  @property({ type: Array })
  observationData?: Station[];

  @property({ type: Array })
  forecastHours: ForecastHour[] = [];

  @property({ type: Boolean })
  showWind: boolean = false;

  @property({ type: Boolean })
  showFeelsLike: boolean = false;

  @state()
  private currentObservation?: Station;

  @state()
  private bottomText = '';

  @state()
  private weatherHours: WeatherHourDisplay[] = [];

  @state()
  private rainChartWidth = 9.6;

  static get styles() {
    return css`
      :host {
        --color-dayHeader: var(--color-blue-800);
        --color-dayHeader-delimiter: var(--background-middle);
        --color-dayHeader-font: var(--color-gray-100);
        --color-toggle-background: var(--color-yellow-300);

        color: var(--color-dark-and-light);
        display: block;
        background-color: var(--background-middle);
        border-radius: var(--border-radius);
      }

      .weatherToday {
        display: grid;
        min-height: 8rem;
        position: relative;
      }

      .weatherToday_grid {
        display: grid;
        grid-template-columns: 2fr repeat(5, minmax(0, 1fr));
        grid-template-rows: var(--space-m) auto auto auto auto auto auto;
      }

      .current-panel {
        background-color: var(--background);
        border-radius: 20px;
        grid-column: 1;
        grid-row: 1 / 6;
        z-index: 0;
      }

      .current-panel-small {
        background-color: var(--background);
        border-radius: 20px;
        grid-column: 1;
        grid-row: 6 / 6;
        z-index: 0;
        margin-top: var(--space-s);
      }
      .weatherToday_grid:not(:has(.wind--now)) .current-panel-small {
        display: none;
      }

      .hour {
        color: var(--color-dark-and-light);
        font-size: var(--font-size-s);
        grid-row: 2;
        margin-bottom: var(--space-s);
        text-align: center;
      }

      .hour-sign {
        font-size: var(--font-size-xxs);
      }

      .symbol {
        grid-row: 3;
        min-width: 0;
        position: relative;
        text-align: center;
        z-index: var(--z-index-1);
      }

      .rain-probability {
        color: #0a95d7;
        font-size: var(--font-size-xs);
        font-weight: 400;
        margin-top: -0.7rem;
        min-height: var(--space-m);
      }

      .temperature {
        grid-row: 4;
        margin: 0.2rem 0 0;
        text-align: center;
        z-index: var(--z-index-1);
      }

      .celcius {
        font-size: var(--font-size-xl);
        font-weight: 500;
        vertical-align: top;
      }

      .wind {
        grid-row: 6;
        justify-self: center;
        margin-top: 0.8rem;
        min-height: 1.5rem;
        z-index: var(--z-index-2);
      }

      :host([showwind]) .wind {
        display: block;
      }

      .hourly-symbols {
        margin-left: 0.4rem;
        margin-top: -1.5rem;
        position: absolute;
        z-index: var(--z-index-1);
      }

      .rain-chart {
        display: block;
        grid-column: 2 / -1;
        grid-row: 6;
        height: 50px;
        margin-top: -3rem;
        opacity: 0.6;
        overflow: visible;
        width: 100%;
      }

      .rainBar {
        fill: var(--color-rain);
      }

      .hour--now {
        grid-row: 1;
        justify-self: flex-start;
      }

      .symbol--now {
        grid-row: 2 / span 3;
        justify-self: center;
      }

      .temperature--now {
        grid-column: 1;
        grid-row: 4;
        line-height: 1;

        justify-self: center;
        padding-left: 8px;
        padding-bottom: var(--space-l);
      }
      .wind--now {
        grid-row: 6;
        grid-column: 1;
        justify-self: center;
      }
      .header {
        display: flex;
        justify-content: space-between;
        padding-bottom: var(--space-m);
      }
      h2 {
        font-size: var(--font-size-xs);
        font-weight: var(--font-weight-bold);
        margin: 0;
        padding: 0;
      }
      .heading-small {
        font-size: var(--font-size-xs);
        padding-left: var(--space-s);
      }
    `;
  }

  static get is() {
    return 'weather-now';
  }

  override willUpdate(changedProperties: PropertyValues<this>) {
    if (changedProperties.has('observationData')) {
      const currentObservation = this.observationData?.[0];
      this.currentObservation = currentObservation;
      this.bottomText =
        currentObservation?.wawaCode !== undefined
          ? getWeatherObservation(
              currentObservation.wawaCode,
              currentObservation.cloudiness
            )
          : '';
    }

    if (changedProperties.has('forecastHours')) {
      const hours = this.forecastHours.slice(0, 5);
      const highestWindGust = hours.reduce<ForecastHour | undefined>(
        (highest, hour) =>
          highest === undefined ||
          hour.threeHourWindMaxGust > highest.threeHourWindMaxGust
            ? hour
            : highest,
        undefined
      );

      this.rainChartWidth = Math.max(hours.length, 1) * 9.6;
      this.weatherHours = hours.map((hour, index) => {
        const symbol = hour.smartSymbol ?? hour.smartSymbolAggregate;
        const showRainBar = !Number.isNaN(hour.rain);
        return {
          hour,
          hourLabel: hour.hour < 10 ? `0${hour.hour}` : `${hour.hour}`,
          symbol,
          symbolName: getSymbolName(symbol) || 'sääsymboli',
          gridColumn: index + 2,
          temperature: hour.temperature,
          feelsLike: hour.feelsLike,
          windRating: windClassification(hour.threeHourWindMax),
          isHighestWindGust: hour === highestWindGust,
          rainProbabilityText:
            symbol !== undefined &&
            symbol % 100 >= 10 &&
            Number.isFinite(hour.rainProbability)
              ? `${Math.round(hour.rainProbability)}%`
              : '',
          rainHeight: showRainBar ? WeatherNow.getRainBarHeight(hour) : 0,
          showRainBar,
        };
      });
    }
  }

  override render() {
    return html`
      <div class="weatherToday">
        <div class="header">
          <h2>Sää nyt ja lähitunnit</h2>
          <div class="heading-small">${this.bottomText}</div>
        </div>

        <div class="weatherToday_grid">
          <div class="current-panel" aria-hidden="true"></div>
          <div class="current-panel-small" aria-hidden="true"></div>
          <div class="hour hour--now" style="grid-column: 1">
            <!--last-updated
              .lastUpdated=${this.currentObservation?.timestamp}
            ></last-updated-->
          </div>
          <div class="symbol symbol--now" style="grid-column: 1">
            <img
              width="80"
              height="80"
              src="assets/image/smart/light/${this.currentObservation
                ?.smartSymbol ?? 11}.svg"
              alt="Nykyinen sää"
            />
          </div>
          <div class="temperature temperature--now">
            <w-temp
              large
              .temperature=${this.currentObservation?.temperature}
              .feelsLike=${this.currentObservation?.feelsLike}
              ?showFeelsLike=${this.showFeelsLike}
            ></w-temp>
          </div>
          ${(this.currentObservation?.windRating ?? 0) > 1 || this.showWind
            ? html`<wind-icon
                class="wind wind--now"
                style="grid-column: 1"
                .degrees="${this.currentObservation?.windDirection}"
                .windSpeed="${this.currentObservation?.wind}"
                .windGustSpeed="${this.currentObservation?.windGust}"
                .rating="${this.currentObservation?.windRating ?? 0}"
                .isDayHighest="${true}"
                ?minimal=${!this.showWind}
              ></wind-icon>`
            : nothing}
          ${this.weatherHours.map(
            (display) => html`
              <div class="hour" style="grid-column: ${display.gridColumn}">
                ${display.hourLabel}
              </div>
              <div class="symbol" style="grid-column: ${display.gridColumn}">
                ${display.symbol
                  ? html`<img
                      src="assets/image/smart/light/${display.symbol}.svg"
                      width="40"
                      height="40"
                      alt="${display.symbolName}"
                    />`
                  : ''}
                <div class="rain-probability">
                  ${display.rainProbabilityText}
                </div>
                <weather-symbol-small
                  class="hourly-symbols"
                  .rainType="${display.hour.rainType}"
                ></weather-symbol-small>
              </div>
              <div
                class="temperature"
                style="grid-column: ${display.gridColumn}"
              >
                <w-temp
                  .temperature=${display.temperature}
                  .feelsLike=${display.feelsLike}
                  ?showFeelsLike=${this.showFeelsLike}
                ></w-temp>
              </div>
              ${display.windRating > 1 || this.showWind
                ? html`<wind-icon
                    class="wind"
                    style="grid-column: ${display.gridColumn}"
                    .degrees="${display.hour.windDirection}"
                    .rating="${display.windRating}"
                    .windSpeed="${display.hour.threeHourWindMax}"
                    .windGustSpeed="${display.hour.threeHourWindMaxGust}"
                    ?minimal=${!this.showWind}
                    ?isDayHighest=${display.isHighestWindGust}
                  ></wind-icon>`
                : nothing}
            `
          )}
          <svg
            class="rain-chart"
            viewBox="0 0 ${this.rainChartWidth} 50"
            preserveAspectRatio="none"
          >
            ${this.weatherHours.map((display, index) =>
              display.showRainBar
                ? svg`<rect
                    class="rainBar ${display.hour.rainType ?? ''}"
                    width="8"
                    rx="2"
                    height="${display.rainHeight}"
                    x="${index * 9.6}"
                    y="${50 - display.rainHeight}"
                  ></rect>`
                : ''
            )}
          </svg>
        </div>
      </div>
    `;
  }

  private static getRainBarHeight(hour: ForecastHour): number {
    if (Number.isNaN(hour.rain)) {
      return 0;
    }
    if (hour.rain === 0 && hour.rainType !== undefined) {
      return 1;
    }
    if (hour.rainType === 'snow') {
      return Math.min(hour.snow * 15, 145);
    }
    return Math.min(hour.rain * 10, 145);
  }
}

window.customElements.define(WeatherNow.is, WeatherNow);
