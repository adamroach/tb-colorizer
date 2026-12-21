// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The style sheet for the folder pane, the message list, the message header, and compose and message windows. Colors
// only come from PALETTE; account ids are checked, so settings can't add other CSS.

import { PALETTE } from "../shared/palette.js";

const ACCOUNT_ID = /^[\w-]+$/;

/**
 * Selectors for what belongs to one account (see the dataAccountId Experiment for the attribute). Selected and hovered
 * rows keep Thunderbird's colors, so selection stays visible.
 */
function selectorsFor(accountId) {
  const a = `[data-account-id="${accountId}"]`;
  return [
    `#folderTree li${a}:not(.selected) > .container:not(:hover)`,
    `#threadTree tr.table-layout${a}:not(.selected, :hover)`,
    `#threadTree tr.card-layout${a}:not(.selected, :hover) .card-container`,
    `:root${a} #messageHeader`,
    // Compose windows, and message windows (the main window never has the attribute).
    `:root${a} :is(#compose-toolbox, #compose-toolbox > toolbar, #MsgHeadersToolbar, #FormatToolbar)`,
    `:root${a} :is(#mail-toolbox, #mail-toolbox > toolbar, #status-bar)`,
  ].join(",\n");
}

/**
 * Our text color hides the tag color that Thunderbird gives the text of tagged rows. Instead, tagged rows show a dot
 * (table) or a thick leading border (cards), in Thunderbird's --tag-color for the row. Rows with several tags show the
 * color Thunderbird picks, as it does for the text. The dot takes no room (out of the flow, where the line starts): it
 * sits in the spot of the 16 px state icon before the subject. When the row has an icon (new, replied, forwarded,
 * redirected), the dot becomes a rounded square the size of the icon, drawn under it.
 */
function tagRules(accountId) {
  const row = `#threadTree tr[data-account-id="${accountId}"][data-properties~="tagged"]`;
  const withIcon = `${row}.table-layout:is(${["new", "replied", "forwarded", "redirected"]
    .map(p => `[data-properties~="${p}"]`)
    .join(", ")})`;
  return `${row}.table-layout .subject-line::before {
  content: "" !important;
  position: absolute !important;
  width: 8px !important;
  height: 8px !important;
  margin-block-start: calc((1lh - 8px) / 2) !important;
  margin-inline-start: 4px !important;
  border-radius: 50% !important;
  background-color: var(--tag-color, currentColor) !important;
}
${withIcon} .subject-line::before {
  width: 16px !important;
  height: 16px !important;
  margin-block-start: calc((1lh - 16px) / 2) !important;
  margin-inline-start: 0 !important;
  border-radius: 5px !important;
}
${withIcon} .subject-line > img {
  position: relative !important;
}
${row}.card-layout .card-container {
  border-inline-start: 6px solid var(--tag-color, currentColor) !important;
}`;
}

/**
 * Unread and new messages, and folders with new messages, have text in accent colors that can be hard to read on a
 * tint. They get the account's text color instead, and stay bold.
 */
function rule(selectors, { bg, fg }) {
  return `${selectors} {
  background-color: ${bg} !important;
  color: ${fg} !important;
  --unread-color: ${fg} !important;
  --new-subject-color: ${fg} !important;
  --new-folder-color: ${fg} !important;
}`;
}

/**
 * CSS for uiStyles.setStyleSheet(). Light or dark follows the Thunderbird theme, which sets prefers-color-scheme in
 * its windows; it is always one or the other, so exactly one of the two media queries applies. Returns "" when no
 * account has a color.
 * @param {Object<string, string>} colors - account id → name of a color in PALETTE
 */
export function buildStyleSheet(colors) {
  const always = [];
  const light = [];
  const dark = [];
  for (const [accountId, name] of Object.entries(colors)) {
    if (ACCOUNT_ID.test(accountId) && Object.hasOwn(PALETTE, name)) {
      const selectors = selectorsFor(accountId);
      always.push(tagRules(accountId));
      light.push(rule(selectors, PALETTE[name].light));
      dark.push(rule(selectors, PALETTE[name].dark));
    }
  }
  if (!always.length) {
    return "";
  }
  return `${always.join("\n")}
@media (prefers-color-scheme: light) {
${light.join("\n")}
}
@media (prefers-color-scheme: dark) {
${dark.join("\n")}
}
`;
}
