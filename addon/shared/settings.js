// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Settings in storage.local: {colors: {accountId: name of a color in PALETTE}}. Accounts without a color aren't listed.
// Each change reads and writes the whole object. Changes come from clicks in the options and from deleted accounts,
// far enough apart that two don't overlap.

/** @returns {Promise<Object<string, string>>} account id → color name */
export async function getColors() {
  const { colors = {} } = await browser.storage.local.get("colors");
  return colors;
}

/** Sets the color of an account; null removes it. */
export async function setColor(accountId, name) {
  const colors = await getColors();
  if (name) {
    colors[accountId] = name;
  } else {
    delete colors[accountId];
  }
  await browser.storage.local.set({ colors });
}

/** Forgets a deleted account. Writes nothing if it had no color. */
export async function removeAccount(accountId) {
  if (accountId in (await getColors())) {
    await setColor(accountId, null);
  }
}
