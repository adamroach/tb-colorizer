// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

import { test } from "node:test";
import assert from "node:assert/strict";
import { PALETTE } from "../../addon/shared/palette.js";

/** WCAG 2 relative luminance of "#rrggbb". */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test("the palette has 16 colors", () => {
  assert.equal(Object.keys(PALETTE).length, 16);
});

test("each color reads well: contrast of at least 4.5:1 (WCAG AA) in light mode and 6:1 in dark mode", () => {
  const minimum = { light: 4.5, dark: 6 };
  for (const [name, color] of Object.entries(PALETTE)) {
    for (const mode of ["light", "dark"]) {
      const { bg, fg } = color[mode];
      assert.match(bg, /^#[0-9a-f]{6}$/);
      assert.match(fg, /^#[0-9a-f]{6}$/);
      assert.ok(contrast(bg, fg) >= minimum[mode], `${name} ${mode}: ${contrast(bg, fg).toFixed(2)}`);
    }
  }
});

test("light backgrounds are light and dark backgrounds are dark", () => {
  for (const [name, { light, dark }] of Object.entries(PALETTE)) {
    assert.ok(luminance(light.bg) > 0.5, `${name} light`);
    assert.ok(luminance(dark.bg) < 0.1, `${name} dark`);
  }
});

test("there is a message for the name of each color", async () => {
  const { readFile } = await import("node:fs/promises");
  const messages = JSON.parse(await readFile(new URL("../../addon/_locales/en_US/messages.json", import.meta.url)));
  for (const name of Object.keys(PALETTE)) {
    assert.ok(messages[`color_${name}`], name);
  }
});
