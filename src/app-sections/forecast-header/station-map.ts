import { css, html, LitElement, svg } from 'lit';
import { classMap } from 'lit/directives/class-map.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import '../../common-components/error-notification.js';
import '../../common-components/wind-icon.ts';
import '../../common-components/segmented-control.ts';
import '../../common-components/smooth-expand.js';
import '../../common-components/expand-icon.js';
import { isNight } from './sun-calculations.ts';
import { property, state } from 'lit/decorators.js';
import { Station } from '../../backend-calls/observation-data/observation-data.ts';
import type { SegmentedControlOption } from '../../common-components/segmented-control.ts';

type MapView = 'Lähellä' | 'Suomi';

const MAP_VIEW_OPTIONS: SegmentedControlOption[] = [
  { label: 'Lähellä', value: 'Lähellä' },
  { label: 'Suomi', value: 'Suomi' },
];
type MapDataView =
  | 'weather'
  | 'snow'
  | 'rain'
  | 'humidity'
  | 'pressure'
  | 'visibility';
const MAP_DATA_OPTIONS: Array<SegmentedControlOption & { value: MapDataView }> =
  [
    { label: 'Lämpötila', value: 'weather' },
    { label: 'Lumi cm', value: 'snow' },
    { label: 'Sade mm/h', value: 'rain' },
    { label: 'Kosteus %', value: 'humidity' },
    { label: 'Paine hPa', value: 'pressure' },
    { label: 'Näkyvyys km', value: 'visibility' },
  ];
const FINLAND_MAP_CENTER = { lon: 25.5, lat: 64.8 };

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
  private mapView: MapView = 'Lähellä';

  @state()
  private mapDataView: MapDataView = 'weather';

  @state()
  private mapExpanded = true;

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
        border-radius: 0;

        aspect-ratio: 2.2 / 1.85;
        width: 100%;
      }

      .map-panel {
        background: var(--map-water);
        border-radius: var(--border-radius);
        min-height: 2.5rem;
        overflow: hidden;
        position: relative;
      }

      .map-controls {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        height: 2.5rem;
        margin-bottom: -2.5rem;
        position: relative;
        z-index: 1;
      }

      .view-selector {
        grid-column: 2;
        justify-self: center;
      }

      .data-selector {
        --background-middle: var(--map-water);
        --border-radius: 0;

        padding-bottom: var(--space-l);
      }

      .map-toggle {
        grid-column: 3;
        justify-self: end;
        display: flex;
        align-items: center;
        justify-content: center;

        background: transparent;
        color: var(--color-dark-and-light);
        border: 0;
        border-radius: var(--border-radius);

        width: 2.5rem;
        height: 2.5rem;
        padding: 0;
        padding-right: 2.25rem;

        cursor: pointer;
      }

      .map-toggle:focus-visible {
        outline: 2px solid currentColor;
        outline-offset: 2px;
      }

      .map-toggle expand-icon {
        display: flex;
      }

      .heading-forecast {
        font-size: var(--font-size-xs);
        color: var(--color-dark-and-light);
      }

      .station-value {
        font-size: 0.13px;

        text-rendering: optimizeLegibility;
      }

      .station-name {
        font-size: 0.1px;
        pointer-events: none;
      }

      .station-unit {
        font-size: 0.5em;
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

      circle {
        fill: transparent;
        stroke: transparent;
      }

      circle.original-location {
        stroke: black;
      }

      circle.original-location.original-location--corrected {
        stroke: red;
      }

      use,
      .station-value {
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

    const mapCenter =
      this.mapView === 'Suomi'
        ? { ...this.location, ...FINLAND_MAP_CENTER }
        : this.location;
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
      <div class="map-panel">
        <!-- div class="map-controls">
          <segmented-control
            class="view-selector"
            label="Kartan näkymä"
            .options=${MAP_VIEW_OPTIONS}
            .value=${this.mapView}
            @click=${this.showMap}
            @segmented-control.change=${this.onMapViewChange}
          ></segmented-control>
          <button
            class="map-toggle"
            type="button"
            aria-label="${this.mapExpanded ? 'Piilota kartta' : 'Näytä kartta'}"
            aria-expanded=${this.mapExpanded}
            @click=${this.toggleMap}
          >
            <expand-icon ?open=${this.mapExpanded}></expand-icon>
          </button>
        </div-->
        <smooth-expand ?expanded=${this.mapExpanded}>
          <div>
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
                  if (!this.shouldDisplayObservation(observation)) {
                    return svg`<g></g>`;
                  }

                  const displayValue = this.getDisplayValue(observation);
                  if (
                    observation.latForMap === undefined ||
                    observation.lonForMap === undefined ||
                    displayValue === undefined
                  ) {
                    return svg`<g></g>`;
                  }

                  return svg`
                <g>
                  <circle
                  class="${classMap({
                    'selected-station': observation.selectedStation === true,
                    collides: observation.collision === true,
                  })}"
                    @click="${() => this._stationClicked(index)}"
                    cx="${observation.lonForMap}"
                    cy="${-1 * observation.latForMap}"
                    r="0.11"

                    stroke-width="0.013"
                    stroke="transparent"
                  ></circle>

                  <use
                    x="${observation.lonForMap - 0.12}"
                    y="${-1 * observation.latForMap - 0.06}"
                    width="0.2"
                    height="0.2"
                    href=${`assets/image/smart/light/${
                      (observation.smartSymbol || 0) + this.hundredIfNight
                    }.svg#smartSymbol${
                      (observation.smartSymbol || 0) + this.hundredIfNight
                    }`}
                  ></use>

                  <text class=${classMap({
                    'station-value': true,
                    'selected-station': observation.selectedStation === true,
                  })}
                  paint-order="stroke"
                  stroke-width="0.02"
                  text-anchor="end"
                  x="${observation.lonForMap + 0.07}"
                  y="${-1 * observation.latForMap}">${
                    this.showFeelsLike === true &&
                    this.mapDataView === 'weather'
                      ? svg`<tspan class="feels-like">${displayValue.value}</tspan>`
                      : svg`<tspan>${displayValue.value}</tspan>`
                  }<tspan class="station-unit" dx="0.1em">${
                    displayValue.unit
                  }</tspan>
                  </text>
                </g>
                `;
                })}
              </g>
              <g>
                ${this.observationData?.map((observation) => {
                  if (
                    observation.selectedStation !== true ||
                    !observation.name ||
                    observation.latForMap === undefined ||
                    observation.lonForMap === undefined ||
                    !this.shouldDisplayObservation(observation)
                  ) {
                    return svg`<g></g>`;
                  }

                  return svg`<text
                    class="station-name selected-station"
                    paint-order="stroke"
                    stroke="white"
                    stroke-width="0.02"
                    text-anchor="middle"
                    x="${observation.lonForMap}"
                    y="${-1 * observation.latForMap - 0.11}"
                  >${observation.name}</text>`;
                })}
              </g>
            </svg>
            <segmented-control
              class="data-selector"
              label="Kartalla näytettävä tieto"
              .options=${MAP_DATA_OPTIONS}
              .value=${this.mapDataView}
              .wrap=${true}
              @segmented-control.change=${this.onMapDataViewChange}
            ></segmented-control>
          </div>
        </smooth-expand>
      </div>
    `;
  }

  private toggleMap() {
    this.mapExpanded = !this.mapExpanded;
  }

  private showMap() {
    this.mapExpanded = true;
  }

  private onMapDataViewChange(event: CustomEvent<string>) {
    const nextView = MAP_DATA_OPTIONS.find(
      (option) => option.value === event.detail
    )?.value;
    if (nextView === undefined) {
      return;
    }

    this.mapDataView = nextView;
  }

  private shouldDisplayObservation(observation: Station): boolean {
    return (
      observation.latForMap !== undefined &&
      observation.lonForMap !== undefined &&
      this.getDisplayValue(observation) !== undefined &&
      Number.isFinite(observation.smartSymbol)
    );
  }

  private getDisplayValue(
    observation: Station
  ): { value: string; unit: string } | undefined {
    const value = {
      temperature:
        this.showFeelsLike === true
          ? observation.feelsLike
          : observation.temperature,
      snow: observation.snow,
      rain: observation.rainExplanation,
      humidity: observation.humidity,
      pressure: observation.pressure,
      visibility: observation.visibility,
    }[this.mapDataView === 'weather' ? 'temperature' : this.mapDataView];
    if (value === undefined || !Number.isFinite(value)) {
      return;
    }

    if (this.mapDataView === 'weather') {
      return { value: `${Math.round(value)}`, unit: '°C' };
    }

    if (this.mapDataView === 'snow') {
      return { value: `${Number(value.toFixed(1))}`, unit: 'cm' };
    }

    if (this.mapDataView === 'rain') {
      return { value: `${Number(value.toFixed(1))}`, unit: 'mm/h' };
    }

    if (this.mapDataView === 'humidity') {
      return { value: `${Math.round(value)}`, unit: '%' };
    }

    if (this.mapDataView === 'pressure') {
      return { value: `${Number(value.toFixed(1))}`, unit: 'hPa' };
    }

    return { value: `${Math.round(value)}`, unit: 'km' };
  }

  private onMapViewChange(event: CustomEvent<string>) {
    if (event.detail !== 'Lähellä' && event.detail !== 'Suomi') {
      return;
    }

    this.mapView = event.detail;
    this.mapExpanded = true;
    this.zoomLevel =
      this.mapView === 'Suomi'
        ? StationMap.minimumZoom
        : StationMap.maximumZoom;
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
    const baseHeight = 1.65 / zoomLevel;
    const addedTopHeight = 0.2 / zoomLevel;
    const height = baseHeight + addedTopHeight;

    if (location === undefined) {
      return '23.749041100000003 -61.4063682 1.8 1';
    }

    const top = -location.lat - baseHeight / 2 - addedTopHeight;
    return `${location.lon - width / 2} ${top} ${width} ${height}`;
  }

  _stationClicked(index: number) {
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
