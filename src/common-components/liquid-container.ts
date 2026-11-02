import { css, html, LitElement } from 'lit';
import { customElement } from 'lit/decorators.js';

@customElement('liquid-container')
export class LiquidContainer extends LitElement {
  static styles = css`
    :host {
      display: block;
      position: relative;
      isolation: isolate;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 1.8rem;
      background: transparent;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.3),
        inset 0 -1px 0 rgba(0, 0, 0, 0.1),
        0 12px 30px rgba(15, 23, 42, 0.2);
    }

    .surface {
      position: relative;
      border-radius: inherit;
      padding: 0.25rem;
    }

    .glass {
      position: absolute;
      z-index: 0;
      inset: 0;
      border-radius: inherit;
      background: var(--background-topmost);
      pointer-events: none;
    }

    .content {
      position: relative;
      z-index: 1;
    }

    @supports (
      (-webkit-backdrop-filter: blur(1px)) or (backdrop-filter: blur(1px))
    ) {
      .glass {
        background:
          linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.2),
            rgba(255, 255, 255, 0.04) 40%,
            rgba(255, 255, 255, 0.12)
          ),
          rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(24px) saturate(190%);
        -webkit-backdrop-filter: blur(24px) saturate(190%);
      }
    }

    @supports (
      (-webkit-backdrop-filter: blur(1px)) or (backdrop-filter: blur(1px))
    ) {
      :host-context(body.force-dark-mode) .glass {
        background:
          linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.14),
            rgba(255, 255, 255, 0.03) 40%,
            rgba(255, 255, 255, 0.08)
          ),
          rgba(15, 20, 30, 0.32);
      }
    }
  `;

  render() {
    return html`
      <div class="surface">
        <div class="glass" aria-hidden="true"></div>
        <div class="content"><slot></slot></div>
      </div>
    `;
  }
}
