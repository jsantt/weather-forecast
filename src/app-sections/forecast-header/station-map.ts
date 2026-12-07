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
  private mapMarkup?: string;

  @state()
  private mapFullViewBox?: string;

  @state()
  private mapZoomed: boolean = false;

  private mapAnimationStarted = false;

  private animationFrame?: number;

  private animationStartCamera?: {
    centerX: number;
    centerY: number;
    zoom: number;
  };

  private currentCamera?: {
    centerX: number;
    centerY: number;
    zoom: number;
  };

  private mapHasAnimated = false;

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

      .station-markers {
        opacity: 0;
        pointer-events: none;
        transition: opacity 300ms ease;
      }

      .station-markers.visible {
        opacity: 1;
        pointer-events: auto;
      }

      @media (prefers-reduced-motion: reduce) {
        .station-markers {
          transition: none;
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
    const mapViewBox = this.mapFullViewBox
      ?.split(/\s+/)
      .map(Number);
    const mapTransform = this.mapZoomed
      ? StationMap.cameraTransform(
          mapCenter.lon,
          -mapCenter.lat,
          backgroundZoom,
          mapCenter.lon,
          -mapCenter.lat
        )
      : this.cameraTransform(mapCenter, mapViewBox);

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
        viewBox="${StationMap._viewBox(mapCenter)}"
      >
        <g
          transform="${mapTransform}"
          pointer-events="none"
        >
          ${unsafeSVG(this.mapMarkup ?? '')}
        </g>

        <g
          class="${classMap({
            'station-markers': true,
            visible: this.mapZoomed || this.mapHasAnimated,
          })}"
        >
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
    `;
  }

  updated() {
    if (
      this.mapAnimationStarted ||
      this.mapMarkup === undefined ||
      this.mapFullViewBox === undefined ||
      this.location === undefined
    ) {
      return;
    }

    this.mapAnimationStarted = true;
    void this.animateMap();
  }

  willUpdate(changedProperties: Map<string, unknown>) {
    if (
      !changedProperties.has('location') ||
      !this.mapAnimationStarted ||
      this.location === undefined
    ) {
      return;
    }

    const previousLocation = changedProperties.get(
      'location'
    ) as LocationCoordinates | undefined;
    if (
      previousLocation === undefined ||
      (previousLocation.lon === this.location.lon &&
        previousLocation.lat === this.location.lat)
    ) {
      return;
    }

    if (this.animationFrame !== undefined) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = undefined;
    }

    this.animationStartCamera = this.currentCamera ?? {
      centerX: previousLocation.lon,
      centerY: -previousLocation.lat,
      zoom: this.mapZoom(previousLocation),
    };
    this.mapZoomed = false;
    this.mapAnimationStarted = false;
  }

  connectedCallback() {
    super.connectedCallback();
    void this._loadMap();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.animationFrame !== undefined) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = undefined;
      if (!this.mapZoomed) {
        this.mapAnimationStarted = false;
      }
    }
  }

  private async animateMap() {
    await this.updateComplete;

    const svgElement = this.renderRoot.querySelector('svg');
    const mapLayer = svgElement?.querySelector('g') ?? null;
    const location = this.location;
    const fullViewBox = this.mapFullViewBox;
    if (
      svgElement === null ||
      mapLayer === null ||
      location === undefined ||
      fullViewBox === undefined
    ) {
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.currentCamera = {
        centerX: location.lon,
        centerY: -location.lat,
        zoom: this.mapZoom(location),
      };
      this.mapZoomed = true;
      return;
    }

    const mapViewBox = fullViewBox.split(/\s+/).map(Number);
    if (mapViewBox.length !== 4 || !mapViewBox.every(Number.isFinite)) {
      console.error('Invalid viewBox in assets/map/northern-europe.svg');
      this.mapZoomed = true;
      return;
    }

    const duration = 1600;
    const startedAt = performance.now();
    const targetX = location.lon;
    const targetY = -location.lat;
    const targetZoom = this.mapZoom(location);
    const [, , mapWidth, mapHeight] = mapViewBox;
    const [viewX, viewY, viewWidth, viewHeight] = StationMap._viewBox(location)
      .split(/\s+/)
      .map(Number);
    const [mapLeft, mapTop] = mapViewBox;
    const initialCamera =
      this.animationStartCamera ??
      this.currentCamera ?? {
        centerX: mapLeft + mapWidth / 2,
        centerY: mapTop + mapHeight / 2,
        zoom: Math.min(viewWidth / mapWidth, viewHeight / mapHeight),
      };
    const initialX = initialCamera.centerX;
    const initialY = initialCamera.centerY;
    const initialZoom = initialCamera.zoom;
    this.currentCamera = initialCamera;
    const viewCenterX = viewX + viewWidth / 2;
    const viewCenterY = viewY + viewHeight / 2;

    const animateFrame = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const easedProgress =
        progress * progress * progress * (progress * (progress * 6 - 15) + 10);
      const panProgress = 1 - Math.pow(1 - progress, 3);

      const zoom =
        initialZoom * Math.pow(targetZoom / initialZoom, easedProgress);
      const centerX = initialX + (targetX - initialX) * panProgress;
      const centerY = initialY + (targetY - initialY) * panProgress;
      this.currentCamera = { centerX, centerY, zoom };
      mapLayer.setAttribute(
        'transform',
        StationMap.cameraTransform(
          viewCenterX,
          viewCenterY,
          zoom,
          centerX,
          centerY
        )
      );

      if (progress === 1) {
        this.animationFrame = undefined;
        this.animationStartCamera = undefined;
        this.currentCamera = {
          centerX: targetX,
          centerY: targetY,
          zoom: targetZoom,
        };
        this.mapHasAnimated = true;
        this.mapZoomed = true;
        return;
      }

      this.animationFrame = requestAnimationFrame(animateFrame);
    };

    this.animationFrame = requestAnimationFrame(animateFrame);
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
        this.mapZoomed = true;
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
        this.mapZoomed = true;
        return;
      }

      const fullViewBox = mapRoot.getAttribute('viewBox');
      if (fullViewBox === null) {
        console.error('Missing viewBox in assets/map/northern-europe.svg');
        this.mapZoomed = true;
        return;
      }

      const serializer = new XMLSerializer();
      this.mapFullViewBox = fullViewBox;
      this.mapMarkup = Array.from(mapRoot.children)
        .filter((element) => element.localName !== 'style')
        .map((element) => serializer.serializeToString(element))
        .join('');
    } catch (error) {
      console.error('Failed to load assets/map/northern-europe.svg', error);
      this.mapZoomed = true;
    }
  }

  /**
   * Create a uniform camera transform while keeping the SVG viewBox fixed.
   */
  private static cameraTransform(
    viewCenterX: number,
    viewCenterY: number,
    zoom: number,
    mapCenterX: number,
    mapCenterY: number
  ) {
    return `translate(${viewCenterX} ${viewCenterY}) scale(${zoom}) translate(${-mapCenterX} ${-mapCenterY})`;
  }

  private static initialCameraTransform(
    location: LocationCoordinates,
    mapViewBox: number[]
  ) {
    const [mapLeft, mapTop, mapWidth, mapHeight] = mapViewBox;
    const [viewLeft, viewTop, viewWidth, viewHeight] = StationMap._viewBox(
      location
    )
      .split(/\s+/)
      .map(Number);
    const zoom = Math.min(viewWidth / mapWidth, viewHeight / mapHeight);

    return StationMap.cameraTransform(
      viewLeft + viewWidth / 2,
      viewTop + viewHeight / 2,
      zoom,
      mapLeft + mapWidth / 2,
      mapTop + mapHeight / 2
    );
  }

  private cameraTransform(
    location: LocationCoordinates,
    mapViewBox?: number[]
  ) {
    const camera = this.animationStartCamera ?? this.currentCamera;
    if (camera !== undefined) {
      return StationMap.cameraTransform(
        location.lon,
        -location.lat,
        camera.zoom,
        camera.centerX,
        camera.centerY
      );
    }

    if (
      mapViewBox === undefined ||
      mapViewBox.length !== 4 ||
      !mapViewBox.every(Number.isFinite)
    ) {
      return '';
    }

    return StationMap.initialCameraTransform(location, mapViewBox);
  }

  private mapZoom(location: LocationCoordinates) {
    return (
      (1.8 * Math.cos((location.lat * Math.PI) / 180) * 111.32) / 40
    );
  }

  static _viewBox(location?: { lon: number; lat: number }) {
    const width = 2.2;
    const height = 3.3;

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
