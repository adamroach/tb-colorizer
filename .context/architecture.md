# Architecture

```
options page → storage.local {colors: {accountId: colorName}} → background (storage.onChanged)
  → styles.js buildStyleSheet() → uiStyles.setStyleSheet(css), then dataAccountId.setEnabled(css != "")
    (folder pane, message list, message header, compose and message windows)
```
Two Experiments, generic and unlinked (the maintainer): neither knows colors or the other. Both are no-ops when called
with the current value (the background calls them on every wake); each cleans up and invalidates the startup cache on
shutdown.
- `experiments/uiStyles`: one user sheet through nsIStyleSheetService, wrapped in `@-moz-document` for the mail
  documents; the CSS is parsed (CSSStyleSheet in an open window) and re-serialized first so it can't escape the
  wrapper; `@import`, `url()`, `image-set()` refused.
- `experiments/dataAccountId`: while enabled, sets `data-account-id` on folder rows and message rows (table and cards)
  with MutationObservers, on the root of about:message and of message windows (capturing `MsgLoaded`), and on the root
  of compose windows (identity events). Enabled only while some account has a color.
- Sheet before attributes: rows marked before the sheet exists fade in (TB transitions row backgrounds).
- `background/main.js`: wiring. Applies colors at top level (runs on every start/wake); `runtime.onStartup` only
  makes Thunderbird start the event page with it. Permissions: accountsRead, storage.
- `background/styles.js`: CSS from PALETTE only; account ids must match `^[\w-]+$`. Light/dark via
  `@media (prefers-color-scheme)`, which follows the Thunderbird theme in chrome documents.
- `shared/palette.js` (16 colors, light and dark pairs), `shared/settings.js` (storage).
- `ui/options`: radio group of swatches per account, saved at once.

## Design Decisions
- Opinionated and simple: 16 colors, one per account or none. No other settings.
- Every message row of a colored account is tinted, not only in mixed views.
- Compose and message windows are colored by the style sheet (toolbars, header block), not the theme API (the
  maintainer, after the theme API failed the disable test; see quirks). The user's theme stays underneath.
- Colors follow the light/dark theme.
- Selected and hovered rows keep Thunderbird's colors. Colored rows set `--unread-color`, `--new-subject-color` and
  `--new-folder-color` to the account's text color: TB's accent colors were unreadable on dark tints.
- Tags: our text color hides TB's tag-colored text, so tagged rows of colored accounts show TB's `--tag-color` as a
  dot (table) or a 6 px stripe on the card's leading edge (cards). One color per row, as in TB. The dot is out of the
  flow, in the spot of TB's 16 px state icon, so subjects don't shift; under an icon (new, replied, ...) it becomes a
  16 px rounded square behind it, so both show (the maintainer).
- Palette: pale tint + vivid text (≥ 4.5:1) in light mode, deep tint + vivid light text (≥ 6:1) in dark mode;
  modeled on the maintainer's Account Colors setup.
- Minimum version 148; maximum: nightly's, see [max-version.md](max-version.md). MPL 2.0 with a header in each file;
  at most 120 columns.

## Thunderbird quirks (148)
- Theme API (why it's not used): `theme.reset(windowId)` shows the default theme, not the user's, and flips the
  background page's prefers-color-scheme to the system's for good; ext-theme keeps overrides of closed windows, and
  on disable unloading them fails (suspected: windowTracker.getWindow throws), so open windows keep their colors.
- Compose windows: `gCurrentIdentity`; events `compose-startup-done` and `compose-from-changed` on the window.
- Message rows: `gDBView.getMsgHdrAt(index).folder`; `getFolderForViewIndex` is gone in 153.
- Constructed sheets drop `@import` silently, so uiStyles checks the CSS both as given and as parsed.
- The Experiments' sandbox has no `CSSStyleSheet`: parse in an open window (hidden window only at early startup).
- USER_SHEET from a `data:` URI with `@-moz-document url("about:3pane")` works and needs `!important`.
- Events of documents in tabs (DOMContentLoaded, MsgLoaded, folderURIChanged) reach the top chrome window; capturing
  there runs before about:3pane's own DOMContentLoaded handler. DOMContentLoaded also fires for each message body.
- `MailServices.accounts.findAccountForServer(server)`; there is no getFirstAccountForServer.
- The smart (unified) folders only display after `folderPane.activeModes` includes "smart".
- On far jumps the message list creates new row elements; each needs the attribute once.
- Message tabs in the main window also have tab type "messageDisplay": check the window type before theming.
