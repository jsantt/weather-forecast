import { css, html, LitElement, svg } from 'lit';
import { classMap } from 'lit/directives/class-map.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import '../../common-components/error-notification.js';
import '../../common-components/wind-icon.ts';
import { isNight } from './sun-calculations.ts';
import { property, state } from 'lit/decorators.js';
import { Station } from '../../backend-calls/observation-data/observation-data.ts';
import { getWeatherObservation } from '../../backend-calls/observation-data/weather-symbol-name.ts';

// TODO: move to source once it is converted into TS
type LocationCoordinates = {
  lon: number;
  lat: number;
  city: string;
  coordinates: string;
};

class StationMap extends LitElement {
  private static readonly minimumZoom = 0.1;
  private static readonly zoomStep = 1.25;
  private static readonly initialZoom = 0.5;
  private static readonly maximumZoom =
    StationMap.initialZoom * Math.pow(StationMap.zoomStep, 3);

  static get is() {
    return 'station-map';
  }

  @property({ type: Object })
  location?: LocationCoordinates;

  @property({ type: Array })
  observationData?: Station[];

  @property({ type: Boolean })
  observationError: boolean = false;

  @property({ type: Boolean, reflect: true })
  showFeelsLike: boolean = false;

  @property({ type: Boolean, reflect: true })
  showWind: boolean = false;

  @state()
  selectedIndex: number = 0;

  @state()
  hundredIfNight: number = 0;

  @state()
  private zoomLevel = StationMap.maximumZoom;

  @state()
  private mapMarkup?: string;

  static get styles() {
    return css`
      :host {
        display: block;
        position: relative;
      }

      .heading {
        position: absolute;
        z-index: 1;
        top: 0;
        right: 0;
        left: 0;

        font-size: var(--font-size-m);
        text-wrap: pretty;
        font-weight: 400;

        text-align: center;
        margin: 0;
        padding: var(--space-xl) var(--space-l) 0 var(--space-l);
        pointer-events: none;
      }

      svg {
        background: var(--map-water);
        display: block;
        border-radius: var(--border-radius);

        aspect-ratio: 2.2 / 3.3;
        width: 100%;
      }

      .zoom-controls {
        position: absolute;
        right: var(--space-m);
        top: var(--space-m);
        z-index: 1;

        display: grid;
        gap: 6px;
      }

      button {
        background: var(--background-middle);
        color: var(--color-dark-and-light);
        border: 0;
        border-radius: var(--border-radius);

        width: 2.5rem;
        height: 2.5rem;
        padding: 0;

        font: inherit;
        font-size: var(--font-size-l);
        touch-action: manipulation;
        cursor: pointer;
      }

      button:focus-visible {
        outline: 2px solid currentColor;
        outline-offset: 2px;
      }

      button:disabled {
        cursor: not-allowed;
        opacity: 0.3;
      }

      @media only screen and (max-width: 799px) {
        button {
          border-radius: 50%;
        }
      }

      .heading-forecast {
        font-size: var(--font-size-xs);
        color: var(--color-dark-and-light);
      }

      .temperature {
        font-size: 0.13px;

        text-rendering: optimizeLegibility;
      }
      .temperature.home-station {
        font-size: 0.3px;
      }

      circle {
        stroke: var(--background-station);
        fill: var(--background-station);
      }
      /* for debugging
      circle.collides {
        stroke: red;
  
      */

      text {
        fill: var(--color-dark-and-light);
        font-weight: 600;
      }

      text.selected-station {
        font-synthesis: style;
      }

      circle.selected-station {
        fill: var(--background-selected-station);
        stroke: var(--background-selected-station);
      }

      circle.original-location {
        stroke: black;
      }

      circle.original-location.original-location--corrected {
        stroke: red;
      }

      use,
      .temperature {
        pointer-events: none;
      }

      .feels-like {
        font-style: italic;
      }

      error-notification {
        padding: var(--space-l) var(--space-m) var(--space-xl) var(--space-m);
        --color: var(--color-gray-100);
      }
    `;
  }

  render() {
    if (!this.location) {
      return;
    }
    if (isNight(new Date(), this.location)) {
      this.hundredIfNight = 100;
    } else {
      this.hundredIfNight = 0;
    }
    if (this.observationError) {
      return html`<error-notification
        errorText="Sääasemien tietojen haku epäonnistui."
      >
      </error-notification>`;
    }

    const mapCenter = this.location;
    const mapWidthKm = 1.8 * Math.cos((mapCenter.lat * Math.PI) / 180) * 111.32;
    const backgroundZoom = mapWidthKm / 40;
    const mapTransform = StationMap.createMapTransform(
      mapCenter.lon,
      -mapCenter.lat,
      backgroundZoom,
      mapCenter.lon,
      -mapCenter.lat
    );

    return html`
      <h3 class="heading">
        ${this.observationData?.at(this.selectedIndex)?.wawaCode !== undefined
          ? getWeatherObservation(
              this.observationData?.at(this.selectedIndex)?.wawaCode,
              this.observationData?.at(this.selectedIndex)?.cloudiness
            )
          : ''}
      </h3>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        xmlns:xlink="http://www.w3.org/1999/xlink"
        viewBox="${StationMap._viewBox(mapCenter, this.zoomLevel)}"
      >
        <g transform="${mapTransform}" pointer-events="none">
          ${unsafeSVG(this.mapMarkup ?? '')}
        </g>

        <g>
          ${this.observationData?.map((observation: Station, index) => {
            if (
              observation.latForMap === undefined ||
              observation.lonForMap === undefined
            ) {
              return svg`<g></g>`;
            }

            return svg`
            <g>
              <circle
              class="${classMap({
                'selected-station': observation.selectedStation === true,
                'home-station': observation.calculated === true,
                collides: observation.collision === true,
              })}"
                @click="${() => this._stationClicked(index)}"
                cx="${observation.lonForMap}"
                cy="${-1 * observation.latForMap}"
                r="${observation.calculated ? 0.26 : 0.11}"

                stroke-width="0.013"
                stroke="transparent"
              ></circle>

              <use
                x="${
                  observation.calculated
                    ? observation.lonForMap - 0.29
                    : observation.lonForMap - 0.12
                }"
                y="${
                  observation.calculated
                    ? -1 * observation.latForMap - 0.13
                    : -1 * observation.latForMap - 0.06
                }"
                width="${observation.calculated ? 0.4 : 0.2}"
                height="${observation.calculated ? 0.4 : 0.2}"
                href=${`assets/image/smart/light/${
                  (observation.smartSymbol || 0) + this.hundredIfNight
                }.svg#smartSymbol${
                  (observation.smartSymbol || 0) + this.hundredIfNight
                }`}
              ></use>



              ${
                this.showFeelsLike === true &&
                (observation.feelsLike === undefined ||
                  Number.isNaN(observation.feelsLike))
                  ? ''
                  : svg`
                  <text class=${classMap({
                    temperature: true,
                    'selected-station': observation.selectedStation === true,
                    'home-station': observation.calculated === true,
                  })}
                  paint-order="stroke"
                  stroke-width="0.02"
                  text-anchor="end" 
                  x="${
                    observation.calculated
                      ? observation.lonForMap + 0.16
                      : observation.lonForMap + 0.07
                  }"
                    y="${
                      observation.calculated
                        ? -1 * observation.latForMap + 0.0
                        : -1 * observation.latForMap - 0
                    }">${
                      this.showFeelsLike === true
                        ? svg`<tspan class="feels-like">${observation.feelsLike}`
                        : svg`${Math.round(observation.temperature)}`
                    }</text>`
              }
          </g>
            `;
          })}
        </g>
      </svg>
      <div class="zoom-controls" aria-label="Kartan zoomaus">
        <button
          type="button"
          aria-label="Lähennä karttaa"
          ?disabled=${this.zoomLevel >= StationMap.maximumZoom}
          @click=${() => this.zoomIn()}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Loitonna karttaa"
          ?disabled=${this.zoomLevel <= StationMap.minimumZoom}
          @click=${() => this.zoomOut()}
        >
          −
        </button>
      </div>
    `;
  }

  private zoomIn() {
    this.zoomLevel = Math.min(
      this.zoomLevel * StationMap.zoomStep,
      StationMap.maximumZoom
    );
  }

  private zoomOut() {
    this.zoomLevel = Math.max(
      this.zoomLevel / StationMap.zoomStep,
      StationMap.minimumZoom
    );
  }

  connectedCallback() {
    super.connectedCallback();
    void this._loadMap();
  }

  private async _loadMap() {
    if (this.mapMarkup !== undefined) {
      return;
    }

    try {
      const response = await fetch('/assets/map/northern-europe.svg');
      if (!response.ok) {
        console.error(
          `Failed to load the map SVG: ${response.status} ${response.statusText}`
        );
        return;
      }

      const mapDocument = new DOMParser().parseFromString(
        await response.text(),
        'image/svg+xml'
      );
      const mapRoot = mapDocument.documentElement;
      if (
        mapRoot.localName !== 'svg' ||
        mapDocument.querySelector('parsererror')
      ) {
        console.error('Failed to parse assets/map/northern-europe.svg');
        return;
      }

      const serializer = new XMLSerializer();
      this.mapMarkup = Array.from(mapRoot.children)
        .filter((element) => element.localName !== 'style')
        .map((element) => serializer.serializeToString(element))
        .join('');
    } catch (error) {
      console.error('Failed to load assets/map/northern-europe.svg', error);
    }
  }

  /**
   * Create a uniform map transform while keeping the SVG viewBox fixed.
   */
  private static createMapTransform(
    viewCenterX: number,
    viewCenterY: number,
    zoom: number,
    mapCenterX: number,
    mapCenterY: number
  ) {
    return `translate(${viewCenterX} ${viewCenterY}) scale(${zoom}) translate(${-mapCenterX} ${-mapCenterY})`;
  }

  static _viewBox(location?: { lon: number; lat: number }, zoomLevel = 1) {
    const width = 2.2 / zoomLevel;
    const height = 3.3 / zoomLevel;

    if (location === undefined) {
      return '23.749041100000003 -61.4063682 1.8 2';
    }

    return `${location.lon - width / 2} -${
      location.lat + height / 2
    } ${width} ${height}`;
  }

  _stationClicked(index) {
    this.selectedIndex = index;
    this._dispatch('station-map.selected', index);
  }

  _dispatch(eventName: string, message: any) {
    const event = new CustomEvent(eventName, {
      detail: message,
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }
}

window.customElements.define(StationMap.is, StationMap);

export type { LocationCoordinates };
