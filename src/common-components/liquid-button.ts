import { css, html, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('liquid-button')
export class LiquidButton extends LitElement {
  @property({ type: Boolean, reflect: true })
  active = false;

  @property({ type: String, attribute: 'aria-label' })
  ariaLabel = '';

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

    :host(:not([has-label])) .label {
      display: none;
    }

    ::slotted([slot='icon']) {
      position: var(--liquid-button-icon-position, static);
      inset-block-start: var(--liquid-button-icon-top, auto);
      inset-block-end: var(--liquid-button-icon-bottom, auto);
      filter: var(--liquid-button-icon-filter, none);
      transform: var(--liquid-button-icon-transform, none);
      transition: var(--liquid-button-icon-transition, none);
    }

    ::slotted([slot='badge']) {
      position: absolute;
      top: 0;
      right: -0.35rem;
    }

    @media only screen and (min-width: 400px) {
      button {
        padding-bottom: 0;
      }
    }
  `;

  render() {
    return html`
      <button type="button" aria-label=${this.ariaLabel || nothing}>
        <span class="icon">
          <slot name="icon"></slot>
          <slot name="badge"></slot>
        </span>
        <span class="label"
          ><slot @slotchange=${this._updateLabelVisibility}></slot
        ></span>
      </button>
    `;
  }

  private _updateLabelVisibility(event: Event): void {
    const slot = event.currentTarget;
    if (!(slot instanceof HTMLSlotElement)) {
      return;
    }

    const hasLabel = slot
      .assignedNodes()
      .some(
        (node) =>
          node.nodeType === Node.ELEMENT_NODE ||
          Boolean(node.textContent?.trim())
      );
    this.toggleAttribute('has-label', hasLabel);
  }
}
