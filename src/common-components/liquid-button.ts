import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('liquid-button')
export class LiquidButton extends LitElement {
  @property({ type: String })
  label = '';

  @property({ type: Boolean, reflect: true })
  active = false;

  @property({ type: Boolean, reflect: true })
  locating = false;

  static styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    button {
      position: relative;
      display: flex;
      width: 100%;
      height: 100%;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      margin: 0;
      padding: var(--space-s);
      border: 0;
      border-radius: 1.25rem;
      background: transparent;
      color: var(--color-dark-and-light);
      font: inherit;
      font-size: var(--font-size-s);
      text-align: center;
      touch-action: manipulation;
      cursor: pointer;
    }

    button:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 2px;
    }

    :host([active]) button {
      border-radius: 1.8rem;
      background: var(--background-toggle);
    }

    .icon {
      position: relative;
      display: flex;
      min-height: 1.5rem;
      align-items: center;
      justify-content: center;
    }

    .label {
      line-height: normal;
    }

    ::slotted(.locate-icon) {
      position: absolute;
      bottom: 0.3rem;
      filter: drop-shadow(0 3px 4px rgba(0, 0, 0, 0.3));
      transition: all var(--transition-time) var(--transition-cubic-bezier);
    }

    button:active ::slotted(.locate-icon) {
      filter: none;
    }

    ::slotted([slot='badge']) {
      position: absolute;
      top: 0;
      right: -0.35rem;
    }

    :host([locating]) ::slotted(.locate-icon) {
      top: -100px;
      transform: scale(2);
    }

    @media only screen and (min-width: 400px) {
      button {
        padding-bottom: 0;
      }
    }
  `;

  render() {
    return html`
      <button type="button" aria-label=${this.label}>
        <span class="icon">
          <slot name="icon"></slot>
          <slot name="badge"></slot>
        </span>
        <span class="label">${this.label}</span>
      </button>
    `;
  }
}
