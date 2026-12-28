import { css, html, LitElement } from 'lit';

import './location-selector.ts';
import './station-map.ts';
import { property } from 'lit/decorators.js';
import { Station } from '../../backend-calls/observation-data/observation-data.ts';
import { LocationCoordinates } from './station-map.ts';

class ForecastHeader extends LitElement {
  static get is() {
    return 'forecast-header';
  }

  @property({ type: Boolean, reflect: true })
  showDetails?: boolean;

  @property({ type: Boolean, reflect: true })
  loading?: boolean;

  @property({ type: Object, reflect: true })
  location?: LocationCoordinates;

  @property({ type: Array })
  observationData?: Station[];

  @property({ type: Boolean, reflect: true })
  observationError?: boolean;

  @property({ type: Boolean, reflect: true })
  showFeelsLike?: boolean;

  @property({ type: Boolean, reflect: true })
  showWind?: boolean;

  static get styles() {
    return css`
      * {
        box-sizing: border-box;
      }

      :host {
        display: block;
      }

      header {
        border-radius: var(--border-radius);

        /* anchor for h2 */
        position: relative;
        display: grid;

        background: #e8eeed;
      }

      h2 {
        margin: 0;
        text-align: center;
        position: absolute;
        right: 0;
        left: 0;
        top: var(--space-xl);
      }

      station-map {
        grid-area: 1 / 1;
        z-index: 0;
        width: 100%;
        margin: 0 auto;
      }

      .visually-hidden {
        position: absolute !important;
        clip: rect(1px, 1px, 1px, 1px);
        padding: 0 !important;
        border: 0 !important;
        height: 1px !important;
        width: 1px !important;
        overflow: hidden;
      }

    `;
  }

  render() {
    return html`
      <header>
        <station-map
          ?showDetails="${this.showDetails}"
          .location="${this.location}"
          .observationData=${this.observationData}
          ?observationError=${this.observationError}
          ?showFeelsLike="${this.showFeelsLike}"
          ?showWind="${this.showWind}"
        ></station-map>
      </header>
    `;
  }
}

window.customElements.define(ForecastHeader.is, ForecastHeader);
