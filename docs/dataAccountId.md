# Experiment `dataAccountId`: tell which account a row belongs to

- **Code:** [parent.js](../addon/experiments/dataAccountId/parent.js),
  [schema.json](../addon/experiments/dataAccountId/schema.json)
- **Companion:** [uiStyles](uiStyles.md) adds a style sheet that can use the attributes. The two are separate: either
  works without the other.
- **Proposed for Thunderbird:** yes, as account attributes in Thunderbird's own markup.
- **Evidence:** tested on Thunderbird 148.0.1, 153.9.0 ESR and 162.0 (macOS). Sources below are from 148.0.1.

## The problem
**A row doesn't say which account it belongs to.**
- Folder rows have `data-server-key`, but add-ons know accounts by their id (`account1`), not by the key of their server
  (`server1`).
- Message rows have nothing. In the Unified Inbox and saved searches, rows from different accounts look the same.
- The message header and compose windows have nothing either.

So neither an add-on's style sheet nor userChrome.css can style rows of different accounts differently.

## Who needs this
- **Account colors**, as in Colorizer and Account Colors, so that people who handle several accounts see at a glance
  where a message is from, or which account a folder belongs to.
- **Highlighting** of rows by account, such as dimming a shared or archive account.
- **Any style sheet** that treats accounts differently: userChrome.css, themes, accessibility add-ons.

## The API
| Member | What it does |
|---|---|
| `setEnabled(enabled)` | Starts or stops maintaining the attributes. `false` removes them all. |

While enabled, these elements have `data-account-id` with the account's id, as in the `accounts` API:
- rows of the folder pane (rows of unified folders have none);
- rows of the message list, as a table and as cards (rows that head a group have none);
- the root element of about:message, for the message it shows, and of a message window;
- the root element of a compose window, for the identity it sends from (updated when the user picks another).

## How it behaves
- **Attributes cost nothing per message.** The message list only has rows for the messages on screen (about 30). A
  MutationObserver sees when Thunderbird fills a row (it rewrites `data-properties` each time) and asks the view for the
  row's folder: one call per row. Writes only happen when the value changes. Folder rows are handled the same way, when
  they are added or get their server key.
- **No frame without the attribute.** MutationObservers run before the next paint, so new, moved and renamed folders
  and newly filled rows are painted with their attribute already set. Tested by checking every row in the next
  animation frame after creating and renaming folders and switching folders.
- **Windows:** a window listener covers main, message and compose windows that are open and those that open later.
  Documents in tabs are caught by capturing `DOMContentLoaded` and `MsgLoaded` on the top window; compose windows by
  `compose-startup-done` and `compose-from-changed`.
- **Setting the same value again does nothing,** so a background page can call it each time it wakes.
- **Cleanup:** when disabled, or when the add-on stops, the observers and listeners are removed, and so are all
  attributes. The startup cache is invalidated.

## Privacy and abuse
- It reveals nothing to the add-on: the API only takes a boolean, and returns nothing. Account ids are already known
  to add-ons with the `accountsRead` permission.
- The attributes are only visible to style sheets in Thunderbird's own windows, not to web pages or message bodies.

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
**The smallest step:** have Thunderbird itself put `data-account-id` (or the account key) on folder rows, message rows,
the message header and compose windows, next to the attributes it already sets. Then this Experiment would be
unnecessary, and themes and userChrome.css could use them too. Thunderbird already knows the account in each of these
places, so the cost would be lower still.
