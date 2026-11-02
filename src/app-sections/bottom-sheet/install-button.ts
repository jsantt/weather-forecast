import { css, html, LitElement } from 'lit';

import '../../common-components/svg-icon.js';
import '../../common-components/liquid-container';

class InstallButton extends LitElement {
  static get is() {
    return 'install-button';
  }

  static get styles() {
    return css`
      :host {
        display: block;
        width: 100%;
        margin: 0 auto var(--space-m);
      }

      liquid-container {
        display: block;
        width: min(100%, 12rem);
        margin-inline: auto;
      }

      button {
        border: 0;
        border-radius: inherit;
        background: transparent;
        color: var(--color-dark-and-light);

        font-family: inherit;
        font-optical-sizing: inherit;
        font-style: inherit;
        font-variation-settings: inherit;

        font-size: var(--font-size-s);
        font-weight: var(--font-weight-bold);

        margin: 0;
        padding: var(--space-m) var(--space-l);

        text-align: center;
        width: 100%;
        cursor: pointer;
      }

      button:focus-visible {
        outline: 2px solid currentColor;
        outline-offset: 2px;
      }
    `;
  }

  render() {
    return html`
      <liquid-container>
        <button type="button" @click="${() => this._dispatchEvent('clicked')}">
          <slot></slot>
        </button>
      </liquid-container>
    `;
  }

  _dispatchEvent(name: string) {
    const event = new CustomEvent(`${InstallButton.is}.${name}`, {
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }
}

window.customElements.define(InstallButton.is, InstallButton);
