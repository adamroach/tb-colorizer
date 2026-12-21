# Notes to the reviewer

**What it does.** Colorizer lets the user give accounts one of 16 colors. The account's rows in the folder pane and the
message list, the message header, and compose and message windows then show in that color, in light or dark variants
that follow the theme.

**Source.** The package contains the original source: nothing is minified, produced by a build step or from third
parties. The build (`node tools/build.mjs`) only zips the folder `addon/`. Repository:
https://github.com/adamroach/tb-colorizer

**Use of AI.** Claude, an AI assistant, was used in creating this codebase. All of the code that is part of the XPI
file (everything under `addon/`) has been reviewed by a human.

**Where to start reading.**
1. `experiments/uiStyles/parent.js` (about 100 lines): the style sheet.
2. `experiments/dataAccountId/parent.js` (about 265 lines): the account attributes.
3. `background/main.js` (about 35 lines): settings in, style sheet and attributes out.
4. `background/styles.js`: the CSS, built only from `shared/palette.js` and checked account ids.

**Why two Experiments.** No WebExtension API can style the folder pane, the message list or the message header, and none
tells which account a message row belongs to. Message display scripts only reach the body of a message. This is the
request in [bug 1695704](https://bugzilla.mozilla.org/show_bug.cgi?id=1695704) (coloring message list and folder pane
entries per account), which is still open.

For compose and message windows, which show one account each, we first used the theme API (`theme.update(windowId)`).
On Thunderbird 148 it had two problems:
- After a window with an override is closed, disabling the add-on leaves the other windows' overrides in place, so
  their colors stay.
- `theme.reset(windowId)` shows the default theme instead of the user's
  ([bug 1415267](https://bugzilla.mozilla.org/show_bug.cgi?id=1415267), open).

So these windows are colored by the same style sheet, which goes away reliably with the add-on.

We split the work into two Experiments that know nothing about each other or about colors, so that each can be
judged on its own, and each could be used by other add-ons (themes, accessibility) the same way:

- **`uiStyles`** has one function, `setStyleSheet(css)`. The sheet is registered once through `nsIStyleSheetService` as
  a user sheet, wrapped in `@-moz-document` for messenger.xhtml, about:3pane, about:message, messageWindow.xhtml and
  messengercompose.xhtml. The CSS is parsed and serialized before it is wrapped, so it can't close the wrapper and
  reach other documents. Sheets that use `@import`, `url()` or `image-set()` are refused, so a sheet can't load
  anything, local or remote. Details:
  https://github.com/adamroach/tb-colorizer/blob/main/docs/uiStyles.md
- **`dataAccountId`** has one function, `setEnabled(enabled)`. While enabled, it maintains the attribute
  `data-account-id` on folder rows, message rows, the root of about:message, and the roots of compose and message
  windows. Attributes are set by MutationObservers on the folder pane and the message list, by a `MsgLoaded` listener,
  and by Thunderbird's `compose-startup-done` and `compose-from-changed` events in compose windows. The message list
  only has rows for the messages on screen, so the cost doesn't grow with the size of a folder: with 20,000 messages,
  scrolling took as long as without the add-on. Details and measurements:
  https://github.com/adamroach/tb-colorizer/blob/main/docs/dataAccountId.md

The background enables the attributes only while some account has a color. When the add-on is disabled, removed or
updated, each Experiment cleans up after itself: the sheet is unregistered, observers and listeners are removed, all
attributes are removed, and the startup cache is invalidated.

We know that Thunderbird's markup can change with any release and break such a sheet; in that respect this is no
worse than the unsupported userChrome.css that many users rely on, and we would welcome a narrower, stable way to
name and style account-related parts of the window. Ideas for a built-in API are in both documents.

**Thunderbird's own account colors.** Since 128, account settings have a color for the account's icon in the folder pane
([bug 1482172](https://bugzilla.mozilla.org/show_bug.cgi?id=1482172)); since 129, compose windows show the identity's
color as a cue ([bug 355520](https://bugzilla.mozilla.org/show_bug.cgi?id=355520)); since 153, message cards show a
small color indicator ([bug 1882368](https://bugzilla.mozilla.org/show_bug.cgi?id=1882368)). Colorizer is separate from
these: it tints whole rows, in table and cards view, the message header and whole windows, from its own 16-color palette
with light and dark variants. The built-in color isn't available to WebExtensions, so Colorizer doesn't read it.

**Privacy.** The add-on collects nothing and makes no network connections. It stores one color name per account id in
`storage.local`. The CSS contains only colors from a fixed palette, no URLs. The manifest declares
`data_collection_permissions: none`.

**Permissions.**

| Permission | Used for |
|---|---|
| accountsRead | listing accounts in the options; removing the color of a deleted account |
| storage | the colors |

**How to test.** Two accounts with a few messages are enough, such as Local Folders and one mail account. The mail
account needs an identity for step 5, but doesn't have to connect.
1. Install the add-on and open its options. Pick yellow for one account and blue for another.
2. The folder pane shows each account's rows in its color. Open an Inbox: its messages are tinted. Open the Unified
   Inbox (folder pane menu → Unified Folders): messages of both accounts show in their colors.
3. Select a message: the header has the account's color. Selected rows keep the selection color.
4. Switch the message list between cards and table view (message list options): both are colored.
5. Write a message: the compose window has the color of the identity's account. Change the From identity to the other
   account: the color changes.
6. Switch to the dark theme (Add-ons and Themes → Themes): the colors switch to their dark variants, also in an open
   compose window.
7. Disable the add-on: all colors disappear. Enable it: they are back.

**Tested with** Thunderbird 148.0.1, 153.9.0 ESR, 162.0 and 164.0a1 (nightly) on macOS, with local accounts:
`test/e2e/test_colors.py` and `test_perf.py`. Not tested yet: Windows, Linux, IMAP accounts.
