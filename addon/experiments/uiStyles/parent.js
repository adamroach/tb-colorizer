/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/* Experiment: uiStyles. One style sheet for Thunderbird's mail windows.
 *
 * Why not a built-in API: none styles the folder pane, the message list or the message header. The theme API colors
 * whole windows, but Thunderbird 148 doesn't remove its window themes reliably when an add-on is disabled, and a reset
 * shows the default theme instead of the user's.
 *
 * The sheet is registered once, for all documents, through the style sheet service, like userChrome.css. It is wrapped
 * in @-moz-document, so it only applies to the documents in MAIL_DOCUMENTS. Registering it styles windows and tabs that
 * are already open as well as later ones, without code for each window. */

"use strict";

// All Experiments of an add-on share one global, so everything but the API class stays inside this function.
var uiStyles = (() => {
  const { ExtensionCommon } = ChromeUtils.importESModule("resource://gre/modules/ExtensionCommon.sys.mjs");
  const { ExtensionUtils } = ChromeUtils.importESModule("resource://gre/modules/ExtensionUtils.sys.mjs");

  const styleSheetService = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);

  /** Documents the sheet applies to: the main, message and compose windows, and the folder and message tabs. */
  const MAIL_DOCUMENTS = [
    "chrome://messenger/content/messenger.xhtml",
    "chrome://messenger/content/messageWindow.xhtml",
    "chrome://messenger/content/messengercompose/messengercompose.xhtml",
    "about:3pane",
    "about:message",
  ];
  /** Anything that could load a file. The sheet may only use what is already in it. */
  const LOADS_FILES = /@import|url\(|image-set\(/i;

  /**
   * The data: URI of a user sheet that applies the CSS to MAIL_DOCUMENTS only. The CSS is parsed and serialized first:
   * what the parser returns has balanced braces, so nothing in it can end the @-moz-document rule early. Sheets that
   * would load files, local or remote, are refused.
   * @param {Window} win - any window, for its CSS parser
   */
  function sheetURI(win, css) {
    const sheet = new win.CSSStyleSheet();
    sheet.replaceSync(css);
    const rules = Array.from(sheet.cssRules, rule => rule.cssText).join("\n");
    // Check both: the parser drops @import without a word, and escapes such as u\72l( are only url( once parsed.
    if (LOADS_FILES.test(css) || LOADS_FILES.test(rules)) {
      throw new ExtensionUtils.ExtensionError("The style sheet must not use @import, url() or image-set().");
    }
    const urls = MAIL_DOCUMENTS.map(url => `url("${url}")`).join(", ");
    const wrapped = `@-moz-document ${urls} {\n${rules}\n}`;
    return Services.io.newURI(`data:text/css;charset=utf-8,${encodeURIComponent(wrapped)}`);
  }

  return class extends ExtensionCommon.ExtensionAPI {
    /** The CSS passed to setStyleSheet(), and the sheet registered for it, or null. */
    #css = "";
    #sheet = null;

    #setStyleSheet(css) {
      // The background sets the sheet each time it starts. Registering it again would restyle every window.
      if (css == this.#css) {
        return;
      }
      // Parsed before anything changes, so that a sheet that is refused leaves the current one in place. The hidden
      // window is only for early startup, when no window is open yet.
      const win = Services.wm.getMostRecentWindow(null) ?? Services.appShell.hiddenDOMWindow;
      const sheet = css.trim() ? sheetURI(win, css) : null;
      const old = this.#sheet;
      this.#css = css;
      this.#sheet = sheet;
      // The new sheet first, so that no paint happens without either.
      if (this.#sheet) {
        styleSheetService.loadAndRegisterSheet(this.#sheet, styleSheetService.USER_SHEET);
      }
      if (old) {
        styleSheetService.unregisterSheet(old, styleSheetService.USER_SHEET);
      }
    }

    onShutdown(isAppShutdown) {
      if (isAppShutdown) {
        return;
      }
      this.#setStyleSheet("");
      // Covers all Experiments of this add-on: an update must not run the old version's cached scripts.
      Services.obs.notifyObservers(null, "startupcache-invalidate");
    }

    getAPI() {
      return {
        uiStyles: {
          setStyleSheet: async css => this.#setStyleSheet(css),
        },
      };
    }
  };
})();
