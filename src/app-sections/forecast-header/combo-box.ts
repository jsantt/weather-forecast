import { css, html, LitElement, nothing } from 'lit';

import '../../common-components/smooth-expand.js';
import '../../common-components/svg-icon.js';
import { property, query, state } from 'lit/decorators.js';

class ComboBox extends LitElement {
  static get is() {
    return 'combo-box';
  }

  @query('#comboInput')
  private combobox!: HTMLInputElement;

  @property({ type: String, reflect: true })
  currentValue?: string;

  @property({ type: Array })
  items: { city: string }[] = [];

  @property({ type: String, reflect: true })
  key?: string;

  @property({ type: Boolean, reflect: true })
  _open: boolean = false;

  @state()
  private _filteredItems: { city: string }[] = [];

  @state()
  private _focusIndex: number = -1;

  @state()
  private typedValue: string = '';

  @state()
  private _previousValue?: string;

  @state()
  private updateSmoothExpand = false;

  static get styles() {
    return css`
      :host {
        display: block;
        transition: background-color var(--transition-time);
      }

      :host * {
        box-sizing: border-box;
      }

      ::selection {
        background-color: var(--color-yellow-500);
      }

      form {
        margin: 0;
      }

      label {
        position: absolute !important;
        clip: rect(1px, 1px, 1px, 1px);
        padding: 0 !important;
        border: 0 !important;
        height: 1px !important;
        width: 1px !important;
        overflow: hidden;
      }

      .combobox {
        position: relative;
      }

      input[type='text'] {
        border: none;
        border-radius: var(--border-radius);
        background: transparent;
        color: var(--color-dark-and-light);
        font-size: var(--font-size-s);
        font-weight: var(--font-weight-bold);
        margin: 0;
        -webkit-appearance: none;
      }

      input[type='text']:focus {
        outline: none;
      }

      ul {
        list-style-type: none;
        padding: 0;
        margin: 0;
        max-height: calc(100dvh - 6rem);
        overflow-y: auto;
      }

      li {
        padding: var(--space-m) var(--space-s);
        margin: 0;
        font-size: var(--font-size-s);
      }

      li[aria-selected='true'],
      li:hover {
        background: var(--background);
      }

      li[aria-selected='true'] strong,
      li:hover strong {
        color: var(--color-gray-100);
        border-radius: 4px;
      }

      a {
        text-decoration: none;
        color: inherit;
      }

      strong {
        font-weight: var(--font-weight-bold);
      }

      smooth-expand {
        --transition: max-height var(--transition-time);
        position: absolute;
        z-index: var(--z-index-floating-2);
        top: 100%;
        left: 0;
        right: 0;
        margin-top: -3px;
        border-radius: 1.5rem;
        background: var(--background-topmost);
        color: var(--color-dark-and-light);
        transition: opacity var(--transition-time);
      }

      .close {
        color: var(--color-dark-and-light);
        fill: var(--color-dark-and-light);
        position: absolute;
        right: 3px;
        top: 10px;
        width: 30px;
        height: 30px;
        padding: var(--space-s);
      }

      @keyframes spin {
        0% {
          transform: rotate(0deg);
        }
        100% {
          transform: rotate(360deg);
        }
      }

      /* Closed combobox: size to the current text and keep the caret adjacent. */
      :host(:not([_open])) .combobox {
        align-items: center;
        display: inline-flex;
        width: fit-content;
      }

      :host(:not([_open])) input[type='text'] {
        flex: none;
        width: auto;
      }

      :host(:not([_open])) .select {
        flex: none;
        height: 16px;
        margin-left: 2px;
        width: 16px;
      }

      :host(:not([_open])) smooth-expand {
        min-width: 12rem;
      }

      /* Open combobox: use a full-width search field inside the centered overlay. */
      :host([_open]) {
        position: fixed;
        z-index: var(--z-index-floating-2);
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        max-width: 100%;
        max-height: 100%;
        padding: var(--space-m);
        background-color: rgba(0, 0, 0, 0.5);
      }

      :host([_open]) form {
        width: 100%;
        max-width: 450px;
      }

      :host([_open]) .combobox {
        align-items: center;
        display: flex;
        width: 100%;
      }

      :host([_open]) input[type='text'] {
        flex: 1 1 auto;
        min-width: 0;
        width: 100%;
        background: var(--background-topmost);
        border-radius: 2rem;
        margin-top: var(--space-m);
        margin-bottom: var(--space-l);
        padding: 0.425rem var(--space-xl) 0.425rem var(--space-l);
        transition: padding var(--transition-time);
      }

      :host([_open]) smooth-expand {
        width: 100%;
        min-width: 0;
        box-shadow: var(--box-shadow);
      }

      :host([_open]) .close {
        top: calc(var(--space-m) + 3px);
      }

      #combobox-list {
        padding: var(--space-l);
      }
    `;
  }

  render() {
    return html`
      <form autocomplete="off" spellcheck="false">
        <label id="paikka" for="comboInput">Valitse paikka</label>
        <div
          class="combobox"
          role="combobox"
          aria-owns="combobox-list"
          aria-haspopup="true"
          aria-expanded="${this._open === true ? 'true' : 'false'}"
        >
          <input
            id="comboInput"
            @click="${this.onInputClick}"
            @input=${() => this.onInput()}
            @keydown=${this.onKeyPress}
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            .value=${this.typedValue}
            size=${Math.max(this.typedValue.length, 1)}
            type="text"
            name="paikka"
            aria-label="Sää paikassa"
            aria-autocomplete="list"
          />
          ${!this._open
            ? html`<svg-icon
                @click="${this.onInputClick}"
                class="select"
                path="assets/image/icons.svg#caret-down"
              ></svg-icon>`
            : nothing}
          ${this._open
            ? html`<svg-icon
                @click="${this.close}"
                class="close"
                path="assets/image/icons.svg#close"
              ></svg-icon>`
            : nothing}
          <smooth-expand
            ?expanded="${this._open}"
            ?updateOnChange="${this.updateSmoothExpand}"
          >
            <ul
              @mouseover="${this.clearSelected}"
              id="combobox-list"
              aria-labelledBy="label"
              role="listbox"
            >
              ${this._filteredItems.map((item) => {
                return html` <li
                  tabindex="-1"
                  role="option"
                  @click="${() => this.selectItem(item.city)}"
                >
                  ${this.highlightMatch(item.city)}
                </li>`;
              })}
            </ul>
          </smooth-expand>
        </div>
      </form>
    `;
  }

  private onInput() {
    this.typedValue = this.combobox.value;
    this._filteredItems = this.filterItems(this.typedValue);
    this._focusIndex = -1;
    this.updateSmoothExpand = !this.updateSmoothExpand;
    this.openCombobox();
  }

  updated(changedProperties: Map<string, any>) {
    changedProperties.forEach((_, propName) => {
      if (propName === 'currentValue') {
        this.typedValue = this.currentValue ?? '';

        if (this.currentValue === '') {
          this._filteredItems = this.items;
          this.openCombobox();

          this._focusIndex = -1;
        } else {
          this.closeCombobox();
        }
      }
    });
  }

  onInputClick() {
    if (this._open) {
      return;
    }

    if (this.currentValue !== undefined && this.currentValue.length > 0) {
      this._previousValue = this.currentValue;
    }
    this.dispatch('combo-box.clicked');
  }

  close() {
    if (this.typedValue === '') {
      this.typedValue = this._previousValue ?? '';
    }

    if (this.currentValue === '' && this.typedValue) {
      this.currentValue = this.typedValue;
    }

    this.closeCombobox();

    this.dispatch('combo-box.new-value', this.typedValue);
  }

  private setFocus(itemIndex: number) {
    this.clearSelected();

    const list =
      this.shadowRoot?.querySelector<HTMLUListElement>('#combobox-list');
    const items = list?.querySelectorAll('li');

    if (!list || !items) {
      return;
    }

    if (items[itemIndex] === undefined) {
      this._focusIndex = -1;
    } else {
      const item = items[itemIndex];
      item.setAttribute('aria-selected', 'true');
      const itemRect = item.getBoundingClientRect();
      const listRect = list.getBoundingClientRect();
      if (itemRect.bottom > listRect.bottom) {
        list.scrollTop += itemRect.bottom - listRect.bottom;
      } else if (itemRect.top < listRect.top) {
        list.scrollTop -= listRect.top - itemRect.top;
      }
    }
  }

  private filterItems(filterText?: string): { city: string }[] {
    if (!filterText) {
      return this.items;
    }

    const filtered = this.items?.filter((item) => {
      return (
        item.city.substr(0, filterText.length).toLowerCase() ===
        filterText.toLowerCase()
      );
    });

    return filtered ?? [];
  }

  private highlightMatch(city: string) {
    const inputValue = this.typedValue;
    if (!inputValue) {
      return html`${city}`;
    }

    return html`<strong>${city.substr(0, inputValue.length)}</strong
      >${city.substr(inputValue.length)}`;
  }

  private openCombobox() {
    this._open = true;
  }

  private closeCombobox() {
    this._open = false;
    if (this.typedValue === '') {
      this.currentValue = this._previousValue;
    }
  }

  private selectItem(selectedValue: string) {
    this.currentValue = selectedValue;
    this.typedValue = selectedValue;
    this.dispatch('combo-box.new-value', selectedValue);

    this.closeCombobox();
  }

  private clearSelected() {
    this.shadowRoot?.querySelectorAll('li').forEach((item) => {
      item.removeAttribute('aria-selected');
    });
  }

  /**
   * Handle keyboard navigation
   * @param {*} event
   */
  private async onKeyPress(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();

      if (!this._open) {
        this._filteredItems = this.filterItems(this.typedValue);
        this._focusIndex = -1;
        this.updateSmoothExpand = !this.updateSmoothExpand;
        this.openCombobox();
        await this.updateComplete;
      }

      const lastIndex = this._filteredItems.length - 1;
      if (event.key === 'ArrowDown') {
        if (this._focusIndex < lastIndex) {
          this._focusIndex += 1;
        }
      } else if (this._focusIndex === -1) {
        this._focusIndex = lastIndex;
      } else if (this._focusIndex > 0) {
        this._focusIndex -= 1;
      }
      this.setFocus(this._focusIndex);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      if (this._open && this._filteredItems[this._focusIndex]) {
        this.selectItem(this._filteredItems[this._focusIndex].city);
      }
      return;
    }

    if (event.key === 'Escape' && this._open) {
      event.preventDefault();
      this.closeCombobox();
    }
  }

  private dispatch(eventName: string, message?: string) {
    const event = new CustomEvent(eventName, {
      detail: message,
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }
}

window.customElements.define(ComboBox.is, ComboBox);
