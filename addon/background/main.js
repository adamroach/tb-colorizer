// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Turns the settings into the style sheet. The style sheet lives in the Experiment, in Thunderbird itself, so it stays
// while this background page is suspended, and goes away when the add-on is disabled.

import { getColors, removeAccount } from "../shared/settings.js";
import { buildStyleSheet } from "./styles.js";

async function applyColors() {
  await browser.uiStyles.setStyleSheet(buildStyleSheet(await getColors()));
}

// This runs whenever the background starts: with Thunderbird, after installing, enabling or updating the add-on, and
// when an event wakes it. Setting the same style sheet again does nothing.
const started = applyColors().catch(console.error);

// The work is done above; the listener only makes Thunderbird start the background with Thunderbird.
browser.runtime.onStartup.addListener(() => started);

browser.storage.local.onChanged.addListener(changes => {
  if ("colors" in changes) {
    applyColors().catch(console.error);
  }
});

browser.accounts.onDeleted.addListener(accountId => removeAccount(accountId));
