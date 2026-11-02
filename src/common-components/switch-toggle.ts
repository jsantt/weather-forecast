import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('switch-toggle')
export class SwitchToggle extends LitElement {
  @property({ type: Boolean, reflect: true })
  checked = false;

  static styles = css`
    :host {
      display: inline-block;
    }

    label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      color: var(--color-dark-and-light);
      cursor: pointer;
    }

    input {
      position: relative;
      flex: 0 0 auto;
      width: 3.2rem;
      height: 1.9rem;
      margin: 0;
      padding: 0;
      appearance: none;
      border: 0;
      border-radius: 999px;
      background: var(--color-gray-500);
      cursor: pointer;
      transition: background-color 180ms ease;
      -webkit-appearance: none;
    }

    input::before {
      content: '';
      position: absolute;
      top: 0.15rem;
      left: 0.15rem;
      width: 1.6rem;
      height: 1.6rem;
      border-radius: 50%;
      background: white;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28);
      transition: transform 180ms ease;
    }

    input:checked {
      background: #34c759;
    }

    input:checked::before {
      transform: translateX(1.3rem);
    }

    input:focus-visible {
      outline: 2px solid var(--color-blue);
      outline-offset: 3px;
    }

    @media (prefers-reduced-motion: reduce) {
      input,
      input::before {
        transition: none;
      }
    }
  `;

  render() {
    return html`
      <label>
        <slot></slot>
        <input
          type="checkbox"
          role="switch"
          ?checked=${this.checked}
          aria-checked=${this.checked ? 'true' : 'false'}
          @change=${this._onChange}
        />
      </label>
    `;
  }

  private _onChange(event: Event): void {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    this.checked = input.checked;
    this.dispatchEvent(
      new CustomEvent('switch-toggle.change', {
        detail: input.checked,
        bubbles: true,
        composed: true,
      })
    );
  }
}
