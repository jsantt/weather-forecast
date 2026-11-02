import { css, html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';

import './install-button';
import '../../common-components/svg-icon';
import '../../common-components/liquid-container';

class BottomNotification extends LitElement {
  static get is() {
    return 'bottom-notification';
  }

  @property({ type: Boolean, reflect: true })
  standalone = false;

  static get styles() {
    return css`
      :host {
        display: block;
      }

      .standalone {
        position: fixed;
        top: var(--space-m);
        left: 1rem;
        right: 1rem;
        z-index: var(--z-index-floating-1);
      }

      @media only screen and (min-width: 800px) {
        .standalone {
          max-width: 40rem;
          margin-left: auto;
          margin-right: auto;
        }
      }

      .content {
        position: relative;
      }

      liquid-container {
        display: block;
      }

      section {
        color: var(--color-dark-and-light);
        display: block;
        font-size: var(--font-size-s);
      }

      .panel {
        position: relative;
        padding: var(--space-l) var(--space-l) var(--space-xl);
      }

      .close {
        position: absolute;
        top: var(--space-l);
        right: var(--space-l);
        z-index: 1;
        padding: 0;
      }
    `;
  }

  render() {
    const panel = html`
      <div class="panel">
        <section aria-live="polite"><slot></slot></section>
        <div
          class="close"
          role="button"
          @click="${() => this._dispatchEvent('closed')}"
        >
          <svg-icon path="assets/image/icons.svg#close" small></svg-icon>
        </div>
      </div>
    `;

    return this.standalone
      ? html`<div class="standalone">
          <liquid-container solid>${panel}</liquid-container>
        </div>`
      : html`<div class="content">${panel}</div>`;
  }

  _dispatchEvent(name: string) {
    const event = new CustomEvent(`${BottomNotification.is}.${name}`, {
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }
}

window.customElements.define(BottomNotification.is, BottomNotification);

declare global {
  interface CustomEventMap {
    'bottom-notification.closed': CustomEvent<void>;
  }
}
