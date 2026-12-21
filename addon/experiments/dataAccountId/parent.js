/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/* Experiment: dataAccountId. Puts data-account-id attributes on the parts of Thunderbird's mail windows that belong to
 * one account, for style sheets to use.
 *
 * Why not a built-in API: none tells which account a folder row, a message row or the message header belongs to.
 * Folder rows have data-server-key, but add-ons know accounts by their id; message rows have nothing.
 *
 * The attributes cost nothing per message: only rows that exist get one, and the message list only has rows for the
 * messages on screen. They are set by MutationObservers, which run before the next paint, so rows never show without
 * their attribute. */

"use strict";

// All Experiments of an add-on share one global, so everything but the API class stays inside this function.
var dataAccountId = (() => {
  const { ExtensionCommon } = ChromeUtils.importESModule("resource://gre/modules/ExtensionCommon.sys.mjs");
  const { ExtensionSupport } = ChromeUtils.importESModule("resource:///modules/ExtensionSupport.sys.mjs");
  const { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");

  const MAIN_WINDOW = "chrome://messenger/content/messenger.xhtml";
  const MESSAGE_WINDOW = "chrome://messenger/content/messageWindow.xhtml";
  const COMPOSE_WINDOW = "chrome://messenger/content/messengercompose/messengercompose.xhtml";
  /** Windows that get attributes: the main window and message windows (for their tabs), and compose windows. */
  const TOP_WINDOWS = [MAIN_WINDOW, MESSAGE_WINDOW, COMPOSE_WINDOW];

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
  function innerWindows(win) {
    // Message windows have messageBrowser; the main window has tabmail, with one browser per tab.
    const browsers = [
      win.document.getElementById("messageBrowser"),
      ...(win.document.getElementById("tabmail")?.tabInfo ?? []).map(tab => tab.chromeBrowser),
    ];
    const windows = [];
    for (const browser of browsers) {
      const inner = browser?.contentWindow;
      if (inner?.document.URL == "about:3pane") {
        windows.push(inner);
        // A folder tab shows its message in an about:message of its own.
        const messagePane = inner.messageBrowser?.contentWindow;
        if (messagePane) {
          windows.push(messagePane);
        }
      } else if (inner?.document.URL == "about:message") {
        windows.push(inner);
      }
    }
    return windows;
  }

  // --- API -----------------------------------------------------------------------------------------------------

  return class extends ExtensionCommon.ExtensionAPI {
    #enabled = false;
    /** about:3pane window → function that stops watching it */
    #watched = new Map();
    #topWindows = new Set();

    get #listenerId() {
      return `ext-dataAccountId-${this.extension.id}`;
    }

    #setEnabled(enabled) {
      // The background calls this each time it starts.
      if (enabled == this.#enabled) {
        return;
      }
      this.#enabled = enabled;
      if (enabled) {
        this.#startMarking();
      } else {
        this.#stopMarking();
      }
    }

    #startMarking() {
      ExtensionSupport.registerWindowListener(this.#listenerId, {
        chromeURLs: TOP_WINDOWS,
        onLoadWindow: win => {
          this.#topWindows.add(win);
          if (win.document.URL == COMPOSE_WINDOW) {
            // The identity is known when the window has started, and changes when the user picks another.
            win.addEventListener("compose-startup-done", this.#onIdentityChanged);
            win.addEventListener("compose-from-changed", this.#onIdentityChanged);
            markComposeWindow(win);
            return;
          }
          // Events of documents in tabs and in the message pane reach the top window. Capturing comes first, before
          // about:3pane's own DOMContentLoaded handler fills the folder pane.
          win.addEventListener("DOMContentLoaded", this.#onDocumentLoaded, true);
          win.addEventListener("MsgLoaded", this.#onMessageLoaded, true);
          for (const inner of innerWindows(win)) {
            this.#markWindow(inner);
          }
        },
        onUnloadWindow: win => this.#topWindows.delete(win),
      });
    }

    #stopMarking() {
      ExtensionSupport.unregisterWindowListener(this.#listenerId);
      for (const win of this.#topWindows) {
        win.removeEventListener("DOMContentLoaded", this.#onDocumentLoaded, true);
        win.removeEventListener("MsgLoaded", this.#onMessageLoaded, true);
        win.removeEventListener("compose-startup-done", this.#onIdentityChanged);
        win.removeEventListener("compose-from-changed", this.#onIdentityChanged);
        mark(win.document.documentElement, undefined);
        for (const inner of innerWindows(win)) {
          if (inner.document.URL == "about:message") {
            mark(inner.document.documentElement, undefined);
          }
        }
      }
      this.#topWindows.clear();
      for (const stop of this.#watched.values()) {
        stop();
      }
      this.#watched.clear();
    }

    #markWindow(inner) {
      if (inner.document.URL == "about:message") {
        markMessageDocument(inner);
      } else if (!this.#watched.has(inner)) {
        const stopWatching = watch3Pane(inner);
        const onUnload = () => this.#watched.delete(inner);
        inner.addEventListener("unload", onUnload, { once: true });
        this.#watched.set(inner, () => {
          inner.removeEventListener("unload", onUnload);
          stopWatching();
        });
      }
    }

    // Also fires for every message body, so it returns early for anything else.
    #onDocumentLoaded = ({ target }) => {
      if (target.URL == "about:3pane") {
        this.#markWindow(target.defaultView);
      }
    };

    #onMessageLoaded = ({ target }) => {
      if (target.document?.URL == "about:message") {
        markMessageDocument(target);
      }
    };

    #onIdentityChanged = ({ currentTarget }) => markComposeWindow(currentTarget);

    onShutdown(isAppShutdown) {
      if (isAppShutdown) {
        return;
      }
      this.#setEnabled(false);
      // Covers all Experiments of this add-on: an update must not run the old version's cached scripts.
      Services.obs.notifyObservers(null, "startupcache-invalidate");
    }

    getAPI() {
      return {
        dataAccountId: {
          setEnabled: async enabled => this.#setEnabled(enabled),
        },
      };
    }
  };
})();
