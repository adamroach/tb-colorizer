// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The style sheet for the folder pane, the message list, the message header, and compose and message windows. Colors
// only come from PALETTE; account ids are checked, so settings can't add other CSS.

import { PALETTE } from "../shared/palette.js";

const ACCOUNT_ID = /^[\w-]+$/;

/**
 * Selectors for what belongs to one account (see the uiStyles Experiment for the attribute). Selected and hovered rows
 * keep Thunderbird's colors, so selection stays visible.
 */
function selectorsFor(accountId) {
  const a = `[data-account-id="${accountId}"]`;
  return [
    `#folderTree li${a}:not(.selected) > .container:not(:hover)`,
    `#threadTree tr.table-layout${a}:not(.selected, :hover)`,
    `#threadTree tr.card-layout${a}:not(.selected) .card-container`,
    `:root${a} #messageHeader`,
    // Compose windows, and message windows (the main window never has the attribute).
    `:root${a} :is(#compose-toolbox, #compose-toolbox > toolbar, #MsgHeadersToolbar, #FormatToolbar)`,
    `:root${a} :is(#mail-toolbox, #mail-toolbox > toolbar, #status-bar)`,
  ].join(",\n");
}

/**
 * Unread and new messages, and folders with new messages, have text in accent colors that can be hard to read on a
 * tint. They get the account's text color instead, and stay bold.
 */
/**
 * Our text color hides the tag color that Thunderbird gives the text of tagged rows. Instead, tagged rows show a dot
 * before the subject (table) or a stripe on the leading edge (cards), in Thunderbird's --tag-color for the row. Rows
 * with several tags show the color Thunderbird picks, as it does for the text.
 */
function tagRules(accountId) {
  const row = `#threadTree tr[data-account-id="${accountId}"][data-properties~="tagged"]`;
  return `${row}.table-layout .subject-line::before {
  content: "" !important;
  display: inline-block !important;
  flex-shrink: 0 !important;
  width: 8px !important;
  height: 8px !important;
  margin-inline-end: 5px !important;
  border-radius: 50% !important;
  vertical-align: middle !important;
  background-color: var(--tag-color, currentColor) !important;
}
${row}.card-layout .card-container {
  box-shadow: inset 6px 0 0 var(--tag-color, currentColor) !important;
}
${row}.card-layout .card-container:dir(rtl) {
  box-shadow: inset -6px 0 0 var(--tag-color, currentColor) !important;
}`;
}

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
 * its windows. Returns "" when no account has a color.
 * @param {Object<string, string>} colors - account id → name of a color in PALETTE
 */
export function buildStyleSheet(colors) {
  const light = [];
  const dark = [];
  for (const [accountId, name] of Object.entries(colors)) {
    if (ACCOUNT_ID.test(accountId) && PALETTE[name]) {
      light.push(rule(selectorsFor(accountId), PALETTE[name].light), tagRules(accountId));
      dark.push(rule(selectorsFor(accountId), PALETTE[name].dark));
    }
  }
  if (!light.length) {
    return "";
  }
  return `${light.join("\n")}\n@media (prefers-color-scheme: dark) {\n${dark.join("\n")}\n}\n`;
}
