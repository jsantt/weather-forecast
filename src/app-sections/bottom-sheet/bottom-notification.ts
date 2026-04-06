import { css, html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';

import './install-button';
import '../../common-components/svg-icon';

class BottomNotification extends LitElement {
  static get is() {
    return 'bottom-notification';
  }

  @property({ type: Boolean, reflect: true })
  fixToTop: boolean = false;

  static get styles() {
    return css`
      :host {
        display: block;
      }

      :host([fix-to-top]) .content {
        background: var(--background-topmost);
        border-radius: 1.5rem;

        position: fixed;
        top: var(--space-m);
        bottom: auto;

        left: 0.5rem;
        right: 0.5rem;
      }

      @media only screen and (min-width: 800px) {
        :host([fix-to-top]) .content {
          max-width: 40rem;
          margin-left: auto;
          margin-right: auto;
        }
      }

      .content {
        display: grid;
        grid-template-columns: auto auto;

        padding: var(--space-l) var(--space-l) var(--space-xl) var(--space-l);
      }

      section {
        color: var(--color-dark-and-light);
        font-size: var(--font-size-s);
      }

      .close {
        margin-left: auto;
        padding: 0 0 var(--space-l) var(--space-l);
      }
    `;
  }

  render() {
    return html`<div class="content">
      <section aria-live="polite">
        <slot></slot>
      </section>

      <div
        class="close"
        role="button"
        @click="${() => this._dispatchEvent('closed')}"
      >
        <svg-icon path="assets/image/icons.svg#close" small></svg-icon>
      </div>
    </div>`;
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
