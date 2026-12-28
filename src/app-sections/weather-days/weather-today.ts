import { css, html, LitElement, svg } from 'lit';
import { property } from 'lit/decorators.js';

import '../../common-components/weather-symbol-small.js';
import '../../common-components/wind-icon.js';
import { getSymbolName } from '../../backend-calls/observation-data/weather-symbol-name.js';
import type { ForecastHour } from '../../backend-calls/forecast-data/forecast-data.ts';
import { windClassification } from './wind-helper.js';

class WeatherToday extends LitElement {
  static get is() {
    return 'weather-today';
  }

  @property({ type: Array })
  hours: ForecastHour[] = [];

  @property({ type: Boolean, reflect: true })
  showWind: boolean = false;

  static get styles() {
    return css`
      :host {
        --color-dayHeader: var(--color-blue-800);
        --color-dayHeader-delimiter: var(--background-middle);
        --color-dayHeader-font: var(--color-gray-100);
        --color-toggle-background: var(--color-yellow-300);

        background: var(--background-middle);
        color: var(--color-dark-and-light);
        display: block;
        padding-bottom: var(--space-s);
      }

      .weatherToday {
        min-height: 8rem;
        position: relative;
      }

      .weatherToday_grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        grid-template-rows: auto auto auto auto auto;
      }

      .hour {
        color: var(--color-dark-and-light);
        font-size: var(--font-size-s);
        grid-row: 1;
        margin-bottom: var(--space-s);
        text-align: center;
      }

      .symbol {
        grid-row: 2;
        min-width: 0;
        position: relative;
        text-align: center;
        z-index: var(--z-index-1);
      }

      .symbol img {
        height: 40px;
        width: 40px;
      }

      .rain-probability {
        color: #0a95d7;
        font-size: var(--font-size-xs);
        font-weight: 400;
        margin-top: -0.7rem;
        min-height: var(--space-m);
      }

      .temperature {
        font-size: var(--font-size-m);
        grid-row: 3;
        margin: 0.2rem 0 0;
        text-align: center;
        z-index: var(--z-index-1);
      }

      .temperature--negative {
        color: var(--color-temperature-negative);
      }

      .temperature--positive {
        color: var(--color-dark-and-light);
      }

      .wind {
        grid-row: 4;
        justify-self: center;
        margin-top: 0.8rem;
        z-index: var(--z-index-2);
        min-height: 1.5rem;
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
        grid-column: 1 / -1;
        grid-row: 5;
        height: 50px;
        margin-top: -1.5rem;
        opacity: 0.6;
        overflow: visible;
        width: 100%;
      }

      .rainBar {
        animation: growRainBars 0.3s ease-out;
        fill: var(--color-rain);
      }

      @keyframes growRainBars {
        0% {
          transform: scaleY(0);
          transform-origin: bottom;
        }
        100% {
          transform: scaleY(1);
          transform-origin: bottom;
        }
      }
    `;
  }

  override render() {
    const hours = this.hours.slice(0, 5);
    const highestWindGust = hours.reduce<ForecastHour | undefined>(
      (highest, hour) =>
        highest === undefined ||
        hour.threeHourWindMaxGust > highest.threeHourWindMaxGust
          ? hour
          : highest,
      undefined
    );

    return html`<div class="weatherToday">
      <div class="weatherToday_grid">
        ${hours.map((hour, index) => {
          const symbol = hour.smartSymbol ?? hour.smartSymbolAggregate;
          const symbolName = getSymbolName(symbol) || 'sääsymboli';
          const gridColumn = index + 1;

          return html`
            <div class="hour" style="grid-column: ${gridColumn}">
              ${hour.hour}
            </div>
            <div class="symbol" style="grid-column: ${gridColumn}">
              ${symbol
                ? html`<img
                    src="${`assets/image/smart/light/${symbol}.svg`}"
                    width="40"
                    height="40"
                    alt="${symbolName}"
                  />`
                : ''}
              <div class="rain-probability">
                ${symbol !== undefined &&
                symbol % 100 >= 10 &&
                Number.isFinite(hour.rainProbability)
                  ? `${Math.round(hour.rainProbability)}%`
                  : ''}
              </div>
              <weather-symbol-small
                class="hourly-symbols"
                .rainType="${hour.rainType}"
              ></weather-symbol-small>
            </div>
            <div
              class="temperature ${hour.temperature < 0
                ? 'temperature--negative'
                : 'temperature--positive'}"
              style="grid-column: ${gridColumn}"
            >
              ${Number.isFinite(hour.temperature)
                ? `${Math.round(hour.temperature)}°`
                : ''}
            </div>
            <wind-icon
              class="wind"
              style="grid-column: ${gridColumn}"
              .degrees="${hour.windDirection}"
              .rating="${windClassification(hour.threeHourWindMax)}"
              .windSpeed="${hour.threeHourWindMax}"
              .windGustSpeed="${hour.threeHourWindMaxGust}"
              ?minimal=${!this.showWind}
              ?isDayHighest=${hour === highestWindGust}
            ></wind-icon>
          `;
        })}
        <svg
          class="rain-chart"
          viewBox="0 0 ${Math.max(hours.length, 1) * 9.6} 50"
          preserveAspectRatio="none"
        >
          ${hours.map((hour, index) => {
            if (Number.isNaN(hour.rain)) {
              return '';
            }

            const height = WeatherToday.getRainBarHeight(hour);
            return svg`<rect
              class="rainBar ${hour.rainType ?? ''}"
              width="8"
              height="${height}"
              x="${index * 9.6}"
              y="${50 - height}"
            ></rect>`;
          })}
        </svg>
      </div>
    </div>`;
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

window.customElements.define(WeatherToday.is, WeatherToday);
