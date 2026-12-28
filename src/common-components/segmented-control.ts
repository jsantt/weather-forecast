import { css, html, LitElement } from 'lit';
import { property } from 'lit/decorators.js';

type SegmentedControlOption = {
  label: string;
  value: string;
};

class SegmentedControl extends LitElement {
  static get is() {
    return 'segmented-control';
  }

  @property({ type: String })
  label = 'Choose a view';

  @property({ type: Array })
  options: SegmentedControlOption[] = [];

  @property({ type: String })
  value = '';

  @property({ type: Boolean, reflect: true })
  wrap = false;

  static get styles() {
    return css`
      :host {
        display: inline-block;
      }

      :host([wrap]) {
        display: block;
      }

      .control {
        background: var(--background-middle);
        border-radius: var(--border-radius);
        display: inline-flex;
        gap: var(--space-xs);
        padding: var(--space-xs);
      }

      .control.wrap {
        box-sizing: border-box;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        width: 100%;
      }

      button {
        background: transparent;
        border: 0;
        border-radius: var(--border-radius);
        color: var(--color-dark-and-light);
        cursor: pointer;
        font: inherit;
        font-size: var(--font-size-xs);
        padding: var(--space-s) var(--space-m);
        white-space: nowrap;
      }

      button[aria-pressed='true'] {
        background: var(--background-topmost);
        font-weight: var(--font-weight-bold);
        border-radius: 99px;
      }

      button:focus-visible {
        outline: 2px solid currentColor;
        outline-offset: 2px;
      }
    `;
  }

  override render() {
    return html`<div
      class="control ${this.wrap ? 'wrap' : ''}"
      role="group"
      aria-label=${this.label}
    >
      ${this.options.map(
        (option) => html`<button
          type="button"
          aria-pressed=${option.value === this.value}
          @click=${() => this.select(option.value)}
        >
          ${option.label}
        </button>`
      )}
    </div>`;
  }

  private select(value: string) {
    if (value === this.value) {
      return;
    }

    this.dispatchEvent(
      new CustomEvent('segmented-control.change', {
        detail: value,
        bubbles: true,
        composed: true,
      })
    );
  }
}

window.customElements.define(SegmentedControl.is, SegmentedControl);

export type { SegmentedControlOption };
