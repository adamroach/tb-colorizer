# Experiment `uiStyles`: style Thunderbird's mail windows, and tell which account a row belongs to

- **Code:** [parent.js](../addon/experiments/uiStyles/parent.js),
  [schema.json](../addon/experiments/uiStyles/schema.json)
- **Proposed for Thunderbird:** yes, as two pieces: account attributes in Thunderbird's own markup, and a way for
  add-ons to add a style sheet to mail windows.
- **Evidence:** tested on Thunderbird 148.0.1, 153.9.0 ESR and 162.0 (macOS). Sources below are from 148.0.1.

## The problem
**Add-ons can't style the folder pane, the message list or the message header.**
- The `theme` API colors whole windows (frame, toolbars, sidebars). It can't color rows. For windows that show one
  account (compose, message windows) it would fit, but on Thunderbird 148 an add-on's window themes don't always go
  away when it is disabled (overrides of closed windows are never removed, and unloading them fails), and
  `theme.reset(windowId)` shows the default theme instead of the user's.
- Message display scripts only reach the message body, not the header around it.
- No API reaches the folder pane or the rows of the message list.

**Even with CSS, a row doesn't say which account it belongs to.**
- Folder rows have `data-server-key`, but add-ons know accounts by their id (`account1`), not by the key of their server
  (`server1`).
- Message rows have nothing. In the Unified Inbox and saved searches, rows from different accounts look the same.
- The message header has nothing either.

The workaround people use is userChrome.css. It is global, it isn't part of any add-on, and it still can't tell rows of
different accounts apart.

## Who needs this
- **Account colors**, as in Colorizer and Account Colors, so that people who handle several accounts see at a glance
  where a message is from, or which account a folder belongs to.
- **Accessibility:** larger or bolder rows, more contrast, or a different selection color in the panes, without
  replacing the theme.
- **Themes and density add-ons** that need more than the colors the theme API offers.
- **Highlighting** of rows by account, such as dimming a shared or archive account.

## The API
| Member | What it does |
|---|---|
| `setStyleSheet(css)` | Replaces the add-on's style sheet for mail windows. An empty string removes it. |

The sheet applies to the main window, the folder and message tabs (about:3pane, about:message), message windows and
compose windows. It doesn't apply to web pages, message bodies or other add-ons' pages. Declarations need `!important`,
as in userChrome.css, because the sheet is a user sheet.

While a sheet is set, these elements have `data-account-id` with the account's id, as in the `accounts` API:
- rows of the folder pane (rows of unified folders have none);
- rows of the message list, as a table and as cards (rows that head a group have none);
- the root element of about:message, for the message it shows, and of a message window;
- the root element of a compose window, for the identity it sends from (updated when the user picks another).

## How it behaves
- **One sheet, registered once,** through Thunderbird's style sheet service, wrapped in `@-moz-document` for the mail
  documents. So it applies at once to windows and tabs that are open and to those that open later. No code runs for
  each window to style it, so there is no race at startup and no window without colors.
- **The CSS is parsed and serialized first,** and only the result is wrapped. The parser returns balanced rules, so the
  CSS can't end the `@-moz-document` rule early and reach other documents.
- **Attributes cost nothing per message.** The message list only has rows for the messages on screen (about 30). A
  MutationObserver sees when Thunderbird fills a row (it rewrites `data-properties` each time) and asks the view for the
  row's folder: one call per row. Writes only happen when the value changes. Folder rows are handled the same way, when
  they are added or get their server key.
- **No frame without colors.** MutationObservers run before the next paint, so new, moved and renamed folders and
  newly filled rows are painted with their attribute already set. Tested by checking every row in the next animation
  frame after creating and renaming folders and switching folders.
- **Cleanup:** when the add-on stops, the sheet is unregistered, the observers and listeners are removed, and so are all
  attributes. The startup cache is invalidated.

## Privacy and abuse
- It reveals nothing to the add-on: the API only takes CSS, and returns nothing.
- The CSS could load images from the web with `url()`, which a server could use to see when Thunderbird is used.
  Reviewers can see the CSS in the add-on. A built-in API could refuse remote URLs. Colorizer's CSS has no URLs; it
  only uses colors from a fixed palette.
- CSS could hide parts of Thunderbird. That is no different from what themes and userChrome.css can do, and ends when
  the add-on is disabled.

## Evidence

### Performance
Thunderbird 148.0.1, Apple M4 Pro, headless, one folder with 20,000 messages, list as a table, 300 jumps from top to
bottom with one frame each (`test/e2e/test_perf.py`):

| | Display the folder | 300 jumps |
|---|---|---|
| Without the add-on | 42 to 54 ms | 3.39 to 3.59 s |
| With the add-on | 52 to 60 ms | 3.54 to 3.63 s |

The difference is within the noise between runs. The add-on wrote 4,300 to 4,800 attributes, at most one per row put on
screen (300 jumps × 28 rows), whatever the size of the folder.

### Sources (Thunderbird 148.0.1)
| Claim | Where |
|---|---|
| Folder rows have `data-server-key` | `folder-tree-row.mjs`, `setServer()` and `setFolder()` |
| Message rows rewrite `data-properties` whenever they are filled | `thread-row.mjs` and `thread-card.mjs`, `fillRow()` |
| The view knows each row's folder, also in unified and search views | `nsIMsgDBView.getMsgHdrAt().folder` |
| `MsgLoaded` with the message bubbles up to the top window | `msgHdrView.js`; also used by `messageWindow.js` |
| Events of inner documents reach the top window | `mailWindow.js` listens for `aboutMessageLoaded`; `ext-mailTabs.js` for `folderURIChanged` |

## What a built-in API could do differently
**The smallest step:** have Thunderbird itself put `data-account-id` (or the account key) on folder rows, message rows
and the message header, next to the attributes it already sets. Then themes and userChrome.css could use them too.

Beyond that:
- **A `theme`-like API for the panes** with a few properties (row background and text, per account) would be safer than
  free CSS, and wouldn't break when Thunderbird's markup changes.
- **Account colors as a feature of Thunderbird,** set in the account settings, would make add-ons like this one
  unnecessary. The theme API's `colors` could then refer to them.
- **Refuse remote URLs** in style sheets of add-ons.
