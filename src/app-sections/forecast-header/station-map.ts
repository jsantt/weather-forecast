import { css, html, LitElement, svg, type PropertyValues } from 'lit';
import { classMap } from 'lit/directives/class-map.js';
import { unsafeSVG } from 'lit/directives/unsafe-svg.js';

import '../../common-components/error-notification.js';
import '../../common-components/segmented-control.ts';
import '../../common-components/wind-icon.js';
import { isNight } from './sun-calculations.ts';
import { property, state } from 'lit/decorators.js';
import type { Station } from '../../backend-calls/observation-data/observation-data.ts';
import type { SegmentedControlOption } from '../../common-components/segmented-control.ts';
import { windClassification } from '../weather-days/wind-helper.js';

type MapDataView =
  | 'weather'
  | 'snow'
  | 'rain'
  | 'humidity'
  | 'pressure'
  | 'visibility'
  | 'dewPoint'
  | 'cloudiness'
  | 'wind';

type WindMapMarker = {
  degrees: number;
  gust: number;
  rating: number;
  speed: number;
  xPercent: number;
  yPercent: number;
};

type AutomaticMapSelection = {
  view: MapDataView;
  reason: string;
};

const MAP_DATA_OPTIONS: Array<SegmentedControlOption & { value: MapDataView }> =
  [
    { label: 'Lämpötila', value: 'weather' },
    { label: 'Tuuli', value: 'wind' },
    { label: 'Lumi', value: 'snow' },
    { label: 'Sateen rankkuus', value: 'rain' },
    { label: 'Kosteus', value: 'humidity' },
    { label: 'Paine', value: 'pressure' },
    { label: 'Näkyvyys', value: 'visibility' },
    { label: 'Kastepiste', value: 'dewPoint' },
    { label: 'Pilvisyys', value: 'cloudiness' },
  ];

const AUTO_VIEW_THRESHOLDS = {
  strongWindRating: 3,
  windyRating: 2,
  heavyRainMmPerHour: 5,
  lowVisibilityKm: 1,
  snowDepthCm: 1,
  lowPressureHpa: 990,
  highPressureHpa: 1030,
  warmTemperatureC: 20,
  humidDewPointC: 16,
};

const NEARBY_STATION_OPTIONS: SegmentedControlOption[] = [
  { label: 'Sääasemat lähellä', value: 'nearby' },
];

type LocationCoordinates = {
  lon: number;
  lat: number;
  city: string;
  coordinates: string;
};

class StationMap extends LitElement {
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

  @state()
  private mapDataView: MapDataView = 'weather';

  @state()
  private mapDataReason = '';

  @state()
  private windMarkers: WindMapMarker[] = [];

  @state()
  private mapMarkup?: string;

  static get styles() {
    return css`
      :host {
        display: block;
      }

      svg {
        background: var(--map-water);
        display: block;
        border-radius: 0;
        height: 100%;
        left: 0;
        position: absolute;
        top: 0;
        width: 100%;
      }

      .map-panel {
        aspect-ratio: 2.2 / 1.85;
        background: var(--map-water);
        border-radius: var(--border-radius);
        overflow: hidden;
        position: relative;
      }

      .wind-overlays {
        height: 100%;
        left: 0;
        pointer-events: none;
        position: absolute;
        top: 0;
        width: 100%;
      }

      .wind-overlays wind-icon {
        position: absolute;
        transform: translate(-50%, -50%);
      }

      .data-selector {
        --border-radius: 0;

        box-sizing: border-box;
        padding: 0 var(--space-l) var(--space-l);
        bottom: 0;
        left: 0;
        position: absolute;
        width: 100%;
        z-index: var(--z-index-2);
      }

      .header {
        display: flex;
        justify-content: space-between;
        padding: var(--space-l) var(--space-l) 0;
        left: 0;
        position: absolute;
        right: 0;
        top: 0;
        z-index: var(--z-index-2);
      }

      h2 {
        font-size: var(--font-size-xs);
        font-weight: var(--font-weight-bold);
        margin: 0;
        padding: 0;
        background: var(--background-middle);
        padding: var(--space-s);
        border-radius: 99px;
      }

      .heading-small {
        font-size: var(--font-size-xs);
        padding-left: var(--space-s);
      }

      .nearby-selector {
        left: var(--space-l);
        position: absolute;
        top: var(--space-l);
        z-index: var(--z-index-2);
      }

      .station-value {
        font-size: 0.11px;
        text-rendering: optimizeLegibility;
      }

      .station-name {
        font-size: 0.1px;
        pointer-events: none;
        stroke: var(--background-topmost);
      }

      .station-unit {
        font-size: 0.5em;
      }

      text {
        fill: var(--color-temperature-positive);
        font-weight: 500;
      }

      text.selected-station {
        font-synthesis: style;
      }

      circle {
        fill: transparent;
        stroke: transparent;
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
      .dot {
        padding: 0 var(--space-s);
      }
    `;
  }

  render() {
    if (!this.location) {
      return;
    }
    if (this.observationError) {
      return html`<error-notification
        errorText="Sääasemien tietojen haku epäonnistui."
      >
      </error-notification>`;
    }

    const nightOffset = isNight(new Date(), this.location) ? 100 : 0;
    const mapCenter = this.location;
    const mapWidthKm = 1.8 * Math.cos((mapCenter.lat * Math.PI) / 180) * 111.32;
    const backgroundZoom = mapWidthKm / 40;
    const mapTransform = StationMap.createMapTransform(
      mapCenter.lon,
      -mapCenter.lat,
      backgroundZoom
    );

    return html`
      <div class="map-panel">
        <div class="header">
          <h2>Sääasemat lähellä</h2>
          <div class="heading-small" aria-live="polite"></div>
        </div>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          viewBox="${StationMap.createViewBox(mapCenter)}"
        >
          <g transform="${mapTransform}" pointer-events="none">
            ${unsafeSVG(this.mapMarkup ?? '')}
          </g>

          <g>
            ${this.observationData?.map((observation: Station, index) => {
              if (!this.shouldDisplayObservation(observation)) {
                return svg`<g></g>`;
              }

              if (
                observation.latForMap === undefined ||
                observation.lonForMap === undefined
              ) {
                return svg`<g></g>`;
              }

              const displayValue = this.getDisplayValue(observation);
              const mapMarker =
                this.mapDataView === 'wind'
                  ? svg``
                  : svg`<text class=${classMap({
                      'station-value': true,
                      'selected-station': observation.selectedStation === true,
                    })}
                    paint-order="stroke"
                    stroke-width="0.02"
                    text-anchor="end"
                    x="${observation.lonForMap + 0.07}"
                    y="${-1 * observation.latForMap - 0.04}">${
                      this.showFeelsLike === true &&
                      this.mapDataView === 'weather'
                        ? svg`<tspan class="feels-like">${displayValue?.value}</tspan>`
                        : svg`<tspan>${displayValue?.value}</tspan>`
                    }<tspan class="station-unit" dx="0.1em">${
                      displayValue?.unit
                    }</tspan>
                    </text>`;

              return svg`
                <g>
                  <circle
                    @click="${() => this.stationClicked(index)}"
                    cx="${observation.lonForMap}"
                    cy="${-1 * observation.latForMap}"
                    r="0.11"
                    stroke-width="0.013"
                    stroke="transparent"
                  ></circle>

                  ${
                    this.mapDataView === 'wind'
                      ? svg``
                      : svg`<use
                          x="${observation.lonForMap - 0.12}"
                          y="${-1 * observation.latForMap - 0.06}"
                          width="0.2"
                          height="0.2"
                          href=${`assets/image/smart/light/${
                            (observation.smartSymbol || 0) + nightOffset
                          }.svg#smartSymbol${
                            (observation.smartSymbol || 0) + nightOffset
                          }`}
                        ></use>`
                  }

                  ${mapMarker}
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
        
                stroke-width="0.02"
                text-anchor="middle"
                x="${observation.lonForMap}"
                y="${-1 * observation.latForMap - 0.17}"
              >${observation.name}</text>`;
            })}
          </g>
        </svg>
        ${this.mapDataView === 'wind'
          ? html`<div class="wind-overlays">
              ${this.windMarkers.map(
                (marker) => html`<wind-icon
                  style="left: ${marker.xPercent}%; top: ${marker.yPercent}%"
                  .degrees="${marker.degrees}"
                  large
                  .rating="${marker.rating}"
                  whiteGust
                  .windSpeed="${marker.speed}"
                  .windGustSpeed="${marker.gust}"
                ></wind-icon>`
              )}
            </div>`
          : ''}
        <!--segmented-control
          class="nearby-selector"
          label="Sääasemat"
          .options=${NEARBY_STATION_OPTIONS}
          .value=${'nearby'}
        ></segmented-control-->
        <segmented-control
          class="data-selector"
          label="Kartalla näytettävä tieto"
          .options=${MAP_DATA_OPTIONS}
          .value=${this.mapDataView}
          .wrap=${true}
          @segmented-control.change=${this.onMapDataViewChange}
        ></segmented-control>
      </div>
    `;
  }

  override willUpdate(changedProperties: PropertyValues<this>) {
    if (changedProperties.has('observationData')) {
      const selection = StationMap.getAutomaticMapSelection(
        this.observationData
      );
      this.mapDataView = selection.view;
      this.mapDataReason = selection.reason;
    }

    if (
      changedProperties.has('observationData') ||
      changedProperties.has('location')
    ) {
      if (!this.location) {
        this.windMarkers = [];
        return;
      }

      const mapWidth = 2.2528;
      const mapHeight = 1.6896 + 0.2048;
      const mapLeft = this.location.lon - mapWidth / 2;
      const mapTop = -this.location.lat - 1.6896 / 2 - 0.2048;
      this.windMarkers = (this.observationData ?? []).flatMap((observation) => {
        if (
          observation.latForMap === undefined ||
          observation.lonForMap === undefined ||
          !Number.isFinite(observation.wind) ||
          !Number.isFinite(observation.windGust)
        ) {
          return [];
        }

        return [
          {
            degrees: observation.windDirection,
            gust: observation.windGust,
            rating: windClassification(observation.windGust),
            speed: observation.wind,
            xPercent: ((observation.lonForMap - mapLeft) / mapWidth) * 100,
            yPercent: ((-observation.latForMap - mapTop) / mapHeight) * 100,
          },
        ];
      });
    }
  }

  private static getAutomaticMapSelection(
    observations: Station[] = []
  ): AutomaticMapSelection {
    const observation =
      observations.find((item) => item.selectedStation) ?? observations[0];

    if (!observation) {
      return {
        view: 'weather',
        reason: 'Näytetään lämpötila, kun muuta ei korostu.',
      };
    }

    if (observation.windRating >= AUTO_VIEW_THRESHOLDS.strongWindRating) {
      return { view: 'wind', reason: 'Tuuli on poikkeuksellisen voimakasta.' };
    }

    if (
      Number.isFinite(observation.rainExplanation) &&
      observation.rainExplanation >= AUTO_VIEW_THRESHOLDS.heavyRainMmPerHour
    ) {
      return { view: 'rain', reason: 'Sateen rankkuus on nyt suuri.' };
    }

    if (
      Number.isFinite(observation.visibility) &&
      observation.visibility <= AUTO_VIEW_THRESHOLDS.lowVisibilityKm
    ) {
      return { view: 'visibility', reason: 'Näkyvyys on heikko.' };
    }

    if (observation.windRating >= AUTO_VIEW_THRESHOLDS.windyRating) {
      return { view: 'wind', reason: 'Tuuli on kovaa.' };
    }

    if (
      Number.isFinite(observation.snow) &&
      observation.snow >= AUTO_VIEW_THRESHOLDS.snowDepthCm
    ) {
      return { view: 'snow', reason: 'Lumitilanne' };
    }

    if (
      Number.isFinite(observation.pressure) &&
      observation.pressure < AUTO_VIEW_THRESHOLDS.lowPressureHpa
    ) {
      return {
        view: 'pressure',
        reason: 'Ilmanpaine on poikkeuksellisen matala.',
      };
    }

    if (
      Number.isFinite(observation.pressure) &&
      observation.pressure >= AUTO_VIEW_THRESHOLDS.highPressureHpa
    ) {
      return {
        view: 'pressure',
        reason: 'Ilmanpaine on poikkeuksellisen korkea.',
      };
    }

    if (
      Number.isFinite(observation.temperature) &&
      observation.temperature >= AUTO_VIEW_THRESHOLDS.warmTemperatureC &&
      Number.isFinite(observation.dewPoint) &&
      observation.dewPoint >= AUTO_VIEW_THRESHOLDS.humidDewPointC
    ) {
      return {
        view: 'dewPoint',
        reason: 'Lämmin ja kostea ilma voi tuntua hiostavalta.',
      };
    }

    return {
      view: 'weather',
      reason: '',
    };
  }

  private onMapDataViewChange(event: CustomEvent<string>) {
    const nextView = MAP_DATA_OPTIONS.find(
      (option) => option.value === event.detail
    )?.value;
    if (nextView === undefined) {
      return;
    }

    this.mapDataView = nextView;
    this.mapDataReason = '';
  }

  private shouldDisplayObservation(observation: Station): boolean {
    if (
      observation.latForMap === undefined ||
      observation.lonForMap === undefined
    ) {
      return false;
    }

    if (this.mapDataView === 'wind') {
      return (
        Number.isFinite(observation.wind) &&
        Number.isFinite(observation.windGust)
      );
    }

    return (
      this.getDisplayValue(observation) !== undefined &&
      Number.isFinite(observation.smartSymbol)
    );
  }

  private getDisplayValue(
    observation: Station
  ): { value: string; unit: string } | undefined {
    if (this.mapDataView === 'wind') {
      return;
    }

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
      dewPoint: observation.dewPoint,
      cloudiness: observation.cloudiness,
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

    if (this.mapDataView === 'dewPoint') {
      return { value: `${Number(value.toFixed(1))}`, unit: '°C' };
    }

    if (this.mapDataView === 'cloudiness') {
      return { value: `${Math.round(value)}`, unit: '/8' };
    }

    return { value: `${Math.round(value)}`, unit: 'km' };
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

  private static createMapTransform(
    centerX: number,
    centerY: number,
    zoom: number
  ) {
    return `translate(${centerX} ${centerY}) scale(${zoom}) translate(${-centerX} ${-centerY})`;
  }

  private static createViewBox(
    location: Pick<LocationCoordinates, 'lon' | 'lat'>
  ) {
    const width = 2.2528;
    const baseHeight = 1.6896;
    const addedTopHeight = 0.2048;
    const height = baseHeight + addedTopHeight;
    const top = -location.lat - baseHeight / 2 - addedTopHeight;
    return `${location.lon - width / 2} ${top} ${width} ${height}`;
  }

  private stationClicked(index: number) {
    this.dispatchEvent(
      new CustomEvent<number>('station-map.selected', {
        detail: index,
        bubbles: true,
        composed: true,
      })
    );
  }
}

window.customElements.define(StationMap.is, StationMap);

export type { LocationCoordinates };
