// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

// A stand-in for storage.local.
let stored;
globalThis.browser = {
  storage: {
    local: {
      async get(key) {
        return key in stored ? { [key]: structuredClone(stored[key]) } : {};
      },
      async set(items) {
        Object.assign(stored, structuredClone(items));
      },
    },
  },
};
const { getColors, setColor, removeAccount } = await import("../../addon/shared/settings.js");

beforeEach(() => {
  stored = {};
});

test("no settings means no colors", async () => {
  assert.deepEqual(await getColors(), {});
});

test("setting and clearing colors", async () => {
  await setColor("account1", "yellow");
  await setColor("account2", "blue");
  assert.deepEqual(await getColors(), { account1: "yellow", account2: "blue" });
  await setColor("account1", null);
  assert.deepEqual(await getColors(), { account2: "blue" });
});

test("a deleted account leaves nothing behind", async () => {
  await setColor("account3", "pink");
  await removeAccount("account3");
  assert.deepEqual(stored, { colors: {} });
});
