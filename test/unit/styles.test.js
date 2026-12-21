// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

import { test } from "node:test";
import assert from "node:assert/strict";
import { PALETTE } from "../../addon/shared/palette.js";
import { buildStyleSheet } from "../../addon/background/styles.js";

test("no colors, no style sheet", () => {
  assert.equal(buildStyleSheet({}), "");
});

test("an account's colors apply to folder rows, message rows, cards and the message header, in both modes", () => {
  const css = buildStyleSheet({ account1: "yellow" });
  for (const part of [
    '#folderTree li[data-account-id="account1"]',
    '#threadTree tr.table-layout[data-account-id="account1"]',
    '#threadTree tr.card-layout[data-account-id="account1"]',
    ':root[data-account-id="account1"] #messageHeader',
    `background-color: ${PALETTE.yellow.light.bg} !important`,
    `color: ${PALETTE.yellow.light.fg} !important`,
    `background-color: ${PALETTE.yellow.dark.bg} !important`,
  ]) {
    assert.ok(css.includes(part), part);
  }
  const lightQuery = css.indexOf("@media (prefers-color-scheme: light)");
  const darkQuery = css.indexOf("@media (prefers-color-scheme: dark)");
  assert.ok(lightQuery >= 0 && darkQuery > lightQuery, "a light query, then a dark one");
  const lightBackground = css.indexOf(`background-color: ${PALETTE.yellow.light.bg}`);
  const darkBackground = css.indexOf(`background-color: ${PALETTE.yellow.dark.bg}`);
  assert.ok(lightBackground > lightQuery && lightBackground < darkQuery, "light colors only in the light query");
  assert.ok(darkBackground > darkQuery, "dark colors only in the dark query");
});

test("selected and hovered rows keep Thunderbird's colors", () => {
  const css = buildStyleSheet({ account1: "blue" });
  assert.ok(css.includes(':not(.selected) > .container:not(:hover)'));
  assert.ok(css.includes(":not(.selected, :hover)"));
});

test("unknown colors and odd account ids add nothing", () => {
  assert.equal(buildStyleSheet({ account1: "chartreuse" }), "");
  assert.equal(buildStyleSheet({ 'a"] * { color: red } [x="': "red" }), "");
  assert.equal(buildStyleSheet({ "": "red" }), "");
  for (const name of ["constructor", "__proto__", "toString"]) {
    assert.equal(buildStyleSheet({ account1: name }), "", name);
  }
  const css = buildStyleSheet({ account1: "red", "bad id": "blue" });
  assert.ok(!css.includes("bad id") && !css.includes(PALETTE.blue.light.bg));
});

test("braces only come from the generator", () => {
  const css = buildStyleSheet({ account1: "red", account2: "teal", account3: "slate" });
  assert.equal(css.split("{").length, css.split("}").length);
});

test("compose and message windows are colored by the attribute on their root", () => {
  const css = buildStyleSheet({ account1: "teal" });
  const root = ':root[data-account-id="account1"]';
  assert.ok(css.includes(`${root} :is(#compose-toolbox, #compose-toolbox > toolbar, #MsgHeadersToolbar`));
  assert.ok(css.includes(`${root} :is(#mail-toolbox, #mail-toolbox > toolbar, #status-bar)`));
});

test("tagged rows show the tag color as a dot (table) or a stripe (cards), in light and dark mode alike", () => {
  const css = buildStyleSheet({ account1: "green" });
  const tagged = '#threadTree tr[data-account-id="account1"][data-properties~="tagged"]';
  assert.ok(css.includes(`${tagged}.table-layout .subject-line::before`));
  assert.ok(css.includes(`${tagged}.card-layout .card-container`));
  assert.ok(css.includes("border-inline-start: 6px solid var(--tag-color"));
  assert.ok(css.includes("var(--tag-color, currentColor)"));
  assert.ok(css.lastIndexOf("--tag-color") < css.indexOf("@media"), "outside the media queries");
});

test("hovered and selected rows and cards keep Thunderbird's colors", () => {
  const css = buildStyleSheet({ account1: "red" });
  assert.ok(css.includes('tr.table-layout[data-account-id="account1"]:not(.selected, :hover)'));
  assert.ok(css.includes('tr.card-layout[data-account-id="account1"]:not(.selected, :hover) .card-container'));
});
