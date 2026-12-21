/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/* Experiment: uiStyles. One style sheet for Thunderbird's mail windows, and data-account-id attributes for it to use.
 *
 * Why not a built-in API: none styles the folder pane, the message list or the message header, and none tells which
 * account a row belongs to. The theme API colors whole windows, but Thunderbird 148 doesn't remove its window themes
 * reliably when an add-on is disabled, and a reset shows the default theme instead of the user's.
 *
 * The sheet is registered once, for all documents, through the style sheet service, like userChrome.css. It is wrapped
 * in @-moz-document, so it only applies to the documents in MAIL_DOCUMENTS. Registering it styles windows and tabs that
 * are already open as well as later ones, without code for each window.
 *
 * The attributes cost nothing per message: only rows that exist get one, and the message list only has rows for the
 * messages on screen. They are set by MutationObservers, which run before the next paint, so rows never show without
 * their color. */

"use strict";

// All Experiments of an add-on share one global, so everything but the API class stays inside this function.
var uiStyles = (() => {
  const { ExtensionCommon } = ChromeUtils.importESModule("resource://gre/modules/ExtensionCommon.sys.mjs");
  const { ExtensionSupport } = ChromeUtils.importESModule("resource:///modules/ExtensionSupport.sys.mjs");
  const { ExtensionUtils } = ChromeUtils.importESModule("resource://gre/modules/ExtensionUtils.sys.mjs");
  const { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");

  const styleSheetService = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);

  const MAIN_WINDOW = "chrome://messenger/content/messenger.xhtml";
  const MESSAGE_WINDOW = "chrome://messenger/content/messageWindow.xhtml";
  const COMPOSE_WINDOW = "chrome://messenger/content/messengercompose/messengercompose.xhtml";
  /** Windows that get attributes: the main window and message windows (for their tabs), and compose windows. */
  const TOP_WINDOWS = [MAIN_WINDOW, MESSAGE_WINDOW, COMPOSE_WINDOW];
  /** Documents the sheet applies to: the top windows, and the folder and message tabs inside them. */
  const MAIL_DOCUMENTS = [...TOP_WINDOWS, "about:3pane", "about:message"];
  /** Anything that could load a file. The sheet may only use what is already in it. */
  const LOADS_FILES = /@import|url\(|image-set\(/i;

  // --- The style sheet -----------------------------------------------------------------------------------------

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
    // Both: the parser drops @import without a word, and escapes such as u\72l( are only url( once parsed.
    if (LOADS_FILES.test(css) || LOADS_FILES.test(rules)) {
      throw new ExtensionUtils.ExtensionError("The style sheet must not use @import, url() or image-set().");
    }
    const urls = MAIL_DOCUMENTS.map(url => `url("${url}")`).join(", ");
    const wrapped = `@-moz-document ${urls} {\n${rules}\n}`;
    return Services.io.newURI(`data:text/css;charset=utf-8,${encodeURIComponent(wrapped)}`);
  }

  // --- Account attributes --------------------------------------------------------------------------------------

  function accountIdOf(server) {
    return server ? MailServices.accounts.findAccountForServer(server)?.key : undefined;
  }

  /** Sets or removes data-account-id, without touching the element if it already has the right value. */
  function mark(element, accountId) {
    if (accountId) {
      if (element.dataset.accountId != accountId) {
        element.dataset.accountId = accountId;
      }
    } else if ("accountId" in element.dataset) {
      delete element.dataset.accountId;
    }
  }

  /** Folder pane rows already have data-server-key; this adds the account id. */
  function markFolderRow(row) {
    const key = row.dataset.serverKey;
    mark(row, key ? accountIdOf(MailServices.accounts.getIncomingServer(key)) : undefined);
  }

  /** Message list rows: the account of the row's folder. Rows that head a group have no folder. */
  function markMessageRow(about3Pane, row) {
    let folder = null;
    if (!row.dataset.properties?.split(" ").includes("dummy")) {
      try {
        // getMsgHdrAt, not getFolderForViewIndex: that one is gone in Thunderbird 153.
        folder = about3Pane.gDBView?.getMsgHdrAt(row.index)?.folder;
      } catch {
        // The view changed and the row is about to be filled again.
      }
    }
    mark(row, accountIdOf(folder?.server));
  }

  /** The document that shows a message, and the message window it may be in. */
  function markMessageDocument(aboutMessage) {
    const accountId = accountIdOf(aboutMessage.gMessage?.folder?.server);
    mark(aboutMessage.document.documentElement, accountId);
    const top = aboutMessage.browsingContext.topChromeWindow;
    if (top?.document.URL == MESSAGE_WINDOW) {
      mark(top.document.documentElement, accountId);
    }
  }

  /** A compose window: the account of the identity it sends from. */
  function markComposeWindow(win) {
    const identity = win.gCurrentIdentity;
    const server = identity ? MailServices.accounts.getServersForIdentity(identity)[0] : null;
    mark(win.document.documentElement, accountIdOf(server));
  }

  /**
   * Observes the folder pane and the message list of an about:3pane document; returns a function that stops this.
   * Message rows set data-properties each time they are filled with a message, also when they are reused for another.
   */
  function watch3Pane(about3Pane) {
    const doc = about3Pane.document;
    const folderTree = doc.getElementById("folderTree");
    const threadTree = doc.getElementById("threadTree");

    const folderObserver = new about3Pane.MutationObserver(records => {
      for (const { type, target, addedNodes } of records) {
        if (type == "attributes") {
          markFolderRow(target);
        }
        for (const node of addedNodes) {
          if (node.nodeType == node.ELEMENT_NODE) {
            if (node.matches("li[data-server-key]")) {
              markFolderRow(node);
            }
            node.querySelectorAll("li[data-server-key]").forEach(markFolderRow);
          }
        }
      }
    });
    folderObserver.observe(folderTree, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-server-key"],
    });

    const messageObserver = new about3Pane.MutationObserver(records => {
      for (const row of new Set(records.map(record => record.target))) {
        markMessageRow(about3Pane, row);
      }
    });
    messageObserver.observe(threadTree, { subtree: true, attributes: true, attributeFilter: ["data-properties"] });

    // Rows that were there before.
    folderTree.querySelectorAll("li[data-server-key]").forEach(markFolderRow);
    threadTree.querySelectorAll("[data-properties]").forEach(row => markMessageRow(about3Pane, row));

    return () => {
      folderObserver.disconnect();
      messageObserver.disconnect();
      doc.querySelectorAll("[data-account-id]").forEach(element => mark(element, undefined));
    };
  }

  /** The about:3pane and about:message windows that are open in a top window. */
  function* innerWindows(win) {
    const browsers = [win.document.getElementById("messageBrowser")];
    for (const tab of win.document.getElementById("tabmail")?.tabInfo ?? []) {
      browsers.push(tab.chromeBrowser);
    }
    for (const browser of browsers) {
      const inner = browser?.contentWindow;
      if (inner?.document.URL == "about:3pane") {
        yield inner;
        if (inner.messageBrowser?.contentWindow) {
          yield inner.messageBrowser.contentWindow;
        }
      } else if (inner?.document.URL == "about:message") {
        yield inner;
      }
    }
  }

  // --- API -----------------------------------------------------------------------------------------------------

  return class extends ExtensionCommon.ExtensionAPI {
    /** The CSS passed to setStyleSheet(), and the sheet registered for it, or null. */
    css = "";
    sheet = null;
    /** about:3pane window → function that stops watching it */
    watched = new Map();
    topWindows = new Set();

    get listenerId() {
      return `ext-uiStyles-${this.extension.id}`;
    }

    setStyleSheet(css) {
      // The background sets the sheet each time it starts. Registering it again would restyle every window.
      if (css == this.css) {
        return;
      }
      // Parsed before anything changes, so that a sheet that is refused leaves the current one in place. The hidden
      // window is only for early startup, when no window is open yet.
      const win = Services.wm.getMostRecentWindow(null) ?? Services.appShell.hiddenDOMWindow;
      const sheet = css.trim() ? sheetURI(win, css) : null;
      const old = this.sheet;
      this.css = css;
      this.sheet = sheet;
      // The new sheet first, so that no paint happens without either.
      if (this.sheet) {
        styleSheetService.loadAndRegisterSheet(this.sheet, styleSheetService.USER_SHEET);
      }
      if (old) {
        styleSheetService.unregisterSheet(old, styleSheetService.USER_SHEET);
      }
      if (this.sheet && !old) {
        this.startMarking();
      } else if (!this.sheet && old) {
        this.stopMarking();
      }
    }

    startMarking() {
      ExtensionSupport.registerWindowListener(this.listenerId, {
        chromeURLs: TOP_WINDOWS,
        onLoadWindow: win => {
          this.topWindows.add(win);
          if (win.document.URL == COMPOSE_WINDOW) {
            // The identity is known when the window has started, and changes when the user picks another.
            win.addEventListener("compose-startup-done", this.onIdentityChanged);
            win.addEventListener("compose-from-changed", this.onIdentityChanged);
            markComposeWindow(win);
            return;
          }
          // Events of documents in tabs and in the message pane reach the top window. Capturing comes first, before
          // about:3pane's own DOMContentLoaded handler fills the folder pane.
          win.addEventListener("DOMContentLoaded", this.onDocumentLoaded, true);
          win.addEventListener("MsgLoaded", this.onMessageLoaded, true);
          for (const inner of innerWindows(win)) {
            this.markWindow(inner);
          }
        },
        onUnloadWindow: win => this.topWindows.delete(win),
      });
    }

    stopMarking() {
      ExtensionSupport.unregisterWindowListener(this.listenerId);
      for (const win of this.topWindows) {
        win.removeEventListener("DOMContentLoaded", this.onDocumentLoaded, true);
        win.removeEventListener("MsgLoaded", this.onMessageLoaded, true);
        win.removeEventListener("compose-startup-done", this.onIdentityChanged);
        win.removeEventListener("compose-from-changed", this.onIdentityChanged);
        mark(win.document.documentElement, undefined);
        for (const inner of innerWindows(win)) {
          if (inner.document.URL == "about:message") {
            mark(inner.document.documentElement, undefined);
          }
        }
      }
      this.topWindows.clear();
      for (const stop of this.watched.values()) {
        stop();
      }
      this.watched.clear();
    }

    markWindow(inner) {
      if (inner.document.URL == "about:message") {
        markMessageDocument(inner);
      } else if (!this.watched.has(inner)) {
        const stopWatching = watch3Pane(inner);
        const onUnload = () => this.watched.delete(inner);
        inner.addEventListener("unload", onUnload, { once: true });
        this.watched.set(inner, () => {
          inner.removeEventListener("unload", onUnload);
          stopWatching();
        });
      }
    }

    // Also fires for every message body, so it returns early for anything else.
    onDocumentLoaded = ({ target }) => {
      if (target.URL == "about:3pane") {
        this.markWindow(target.defaultView);
      }
    };

    onMessageLoaded = ({ target }) => {
      if (target.document?.URL == "about:message") {
        markMessageDocument(target);
      }
    };

    onIdentityChanged = ({ currentTarget }) => markComposeWindow(currentTarget);

    onShutdown(isAppShutdown) {
      if (isAppShutdown) {
        return;
      }
      this.setStyleSheet("");
      // Covers all Experiments of this add-on: an update must not run the old version's cached scripts.
      Services.obs.notifyObservers(null, "startupcache-invalidate");
    }

    getAPI() {
      return {
        uiStyles: {
          setStyleSheet: async css => this.setStyleSheet(css),
        },
      };
    }
  };
})();
