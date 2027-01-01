import { css, html, LitElement, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';

class WeatherTemperature extends LitElement {
  @property({ type: Number })
  temperature?: number;

  @property({ type: Number })
  feelsLike?: number;

  @property({ type: Boolean, reflect: true })
  showFeelsLike: boolean = false;

  @property({ type: Boolean, reflect: true })
  large: boolean = false;

  @state()
  private displayValue = '';

  @state()
  private isNegative = false;

  @state()
  private isFeelsLike = false;

  static get is() {
    return 'w-temp';
  }

  static get styles() {
    return css`
      :host {
        display: block;
      }

      :host([large]) .value {
        font-size: var(--font-size-xxl);
      }

      :host(:not([large])) .celcius {
        display: none;
      }

      .value {
        color: var(--color-temperature-positive);
        font-size: var(--font-size-m);
        font-weight: 400;
      }

      .value--negative {
        color: var(--color-temperature-negative);
      }

      .feels-like {
        font-style: italic;
      }

      .celcius,
      .degree {
        font-size: var(--font-size-s);
        position: relative;
        top: -0.2em;
      }

      :host([large]) .degree,
      :host([large]) .celcius {
        font-size: var(--font-size-m);
        position: relative;
        top: -1.04em;
      }
    `;
  }

  override willUpdate(changedProperties: PropertyValues<this>) {
    if (
      !changedProperties.has('temperature') &&
      !changedProperties.has('feelsLike') &&
      !changedProperties.has('showFeelsLike')
    ) {
      return;
    }

    const useFeelsLike = this.showFeelsLike && Number.isFinite(this.feelsLike);
    const value = useFeelsLike ? this.feelsLike : this.temperature;
    this.isFeelsLike = useFeelsLike;
    this.isNegative = Number.isFinite(value) && value! < 0;
    this.displayValue = Number.isFinite(value) ? `${Math.round(value!)}` : '';
  }

  override render() {
    return html`<span
      class="value ${this.isNegative ? 'value--negative' : ''} ${this
        .isFeelsLike
        ? 'feels-like'
        : ''}"
      >${this.displayValue}<span class="degree">°</span
      ><span class="celcius">c</span></span
    >`;
  }
}

window.customElements.define(WeatherTemperature.is, WeatherTemperature);
