import { css, html, LitElement } from 'lit';
import { customElement, property } from 'lit/decorators.js';

@customElement('liquid-container')
export class LiquidContainer extends LitElement {
  @property({ type: Boolean, reflect: true })
  round = false;

  @property({ type: Boolean, reflect: true })
  solid = false;

  static styles = css`
    :host {
      display: block;
      position: relative;
      isolation: isolate;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 1.8rem;
      background: transparent;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3),
        inset 0 -1px 0 rgba(0, 0, 0, 0.1), 0 12px 30px rgba(15, 23, 42, 0.2);
    }

    :host([round]) {
      display: inline-block;
      box-sizing: border-box;
      width: max-content;
      min-width: 2.5rem;
      aspect-ratio: 1;
      border-radius: 50%;
    }

    :host([solid]) {
      border-color: rgba(255, 255, 255, 0.26);
      border-radius: 1.5rem;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.5),
        0 12px 30px rgba(15, 23, 42, 0.16);
    }

    .surface {
      position: relative;
      border-radius: inherit;
      padding: 0.2rem;
    }

    :host([round]) .surface {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
    }

    .glass {
      position: absolute;
      z-index: 0;
      inset: 0;
      overflow: hidden;
      border-radius: inherit;
      background: var(--background-topmost);
      pointer-events: none;
    }

    .content {
      position: relative;
      z-index: 1;
    }

    :host([solid]) .glass {
      background: rgba(215, 220, 228, 0.92);
    }

    :host([round]) .content {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    @supports (
      (-webkit-backdrop-filter: blur(1px)) or (backdrop-filter: blur(1px))
    ) {
      .glass {
        background: linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.2),
            rgba(255, 255, 255, 0.04) 40%,
            rgba(255, 255, 255, 0.12)
          ),
          rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(24px) saturate(190%);
        -webkit-backdrop-filter: blur(24px) saturate(190%);
      }

      :host([solid]) .glass {
        background: rgba(215, 220, 228, 0.72);
        backdrop-filter: blur(24px) saturate(180%);
        -webkit-backdrop-filter: blur(24px) saturate(180%);
      }
    }

    :host-context(body.force-dark-mode)[solid] {
      border-color: rgba(255, 255, 255, 0.14);
    }

    :host-context(body.force-dark-mode)[solid] .glass {
      background: rgba(35, 40, 50, 0.92);
    }

    @supports (
      (-webkit-backdrop-filter: blur(1px)) or (backdrop-filter: blur(1px))
    ) {
      :host-context(body.force-dark-mode) .glass {
        background: linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.14),
            rgba(255, 255, 255, 0.03) 40%,
            rgba(255, 255, 255, 0.08)
          ),
          rgba(15, 20, 30, 0.32);
      }

      :host-context(body.force-dark-mode)[solid] .glass {
        background: rgba(35, 40, 50, 0.78);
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
