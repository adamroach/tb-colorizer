# Experiment `uiStyles`: a style sheet for Thunderbird's mail windows

- **Code:** [parent.js](../addon/experiments/uiStyles/parent.js),
  [schema.json](../addon/experiments/uiStyles/schema.json)
- **Companion:** [dataAccountId](dataAccountId.md) tells which account a row belongs to, so the sheet can tell them
  apart. The two are separate: either works without the other.
- **Proposed for Thunderbird:** yes, as a way for add-ons to add a style sheet to mail windows, or better, the narrower
  API described at the end.
- **Evidence:** tested on Thunderbird 148.0.1, 153.9.0 ESR and 162.0 (macOS).

## The problem
**Add-ons can't style the folder pane, the message list or the message header.**
- The `theme` API colors whole windows (frame, toolbars, sidebars). It can't color rows. For windows that show one
  account (compose, message windows) it would fit, but on Thunderbird 148 an add-on's window themes don't always go
  away when it is disabled (overrides of closed windows are never removed, and unloading them fails), and
  `theme.reset(windowId)` shows the default theme instead of the user's.
- Message display scripts only reach the message body, not the header around it.
- No API reaches the folder pane or the rows of the message list.

The workaround people use is userChrome.css. It is global, it isn't part of any add-on, and users have to edit files
in their profile to install or remove it.

## Who needs this
- **Account colors**, as in Colorizer and Account Colors (with [dataAccountId](dataAccountId.md)).
- **Accessibility:** larger or bolder rows, more contrast, or a different selection color in the panes, without
  replacing the theme.
- **Themes and density add-ons** that need more than the colors the theme API offers.

## The API
| Member | What it does |
|---|---|
| `setStyleSheet(css)` | Replaces the add-on's style sheet for mail windows. An empty string removes it. |

The sheet applies to the main window, the folder and message tabs (about:3pane, about:message), message windows and
compose windows. It doesn't apply to web pages, message bodies or other add-ons' pages. Declarations need `!important`,
as in userChrome.css, because the sheet is a user sheet.

## How it behaves
- **One sheet, registered once,** through Thunderbird's style sheet service, wrapped in `@-moz-document` for the mail
  documents. So it applies at once to windows and tabs that are open and to those that open later. No code runs for
  each window to style it, so there is no race at startup and no window without its style.
- **The CSS is parsed and serialized first,** and only the result is wrapped. The parser returns balanced rules, so the
  CSS can't end the `@-moz-document` rule early and reach other documents.
- **Nothing can be loaded.** Sheets that use `@import`, `url()` or `image-set()` are refused, checked both as given and
  as parsed (the parser drops `@import` silently, and escapes such as `u\72l(` only become `url(` once parsed). A
  refused sheet leaves the current one in place.
- **Setting the same CSS again does nothing,** so a background page that sets it each time it wakes doesn't restyle
  every window.
- **Cleanup:** when the add-on stops, the sheet is unregistered and the startup cache is invalidated.

## Privacy and abuse
- It reveals nothing to the add-on: the API only takes CSS, and returns nothing.
- The CSS can't load anything, local or remote, so a server can't use it to see when Thunderbird is used.
- CSS could hide parts of Thunderbird. That is no different from what themes and userChrome.css can do, and ends when
  the add-on is disabled.

## What a built-in API could do differently
We understand that Thunderbird's markup and CSS can change at any time, and that a sheet written against them may
break with any release. In that respect this Experiment is no worse than userChrome.css, which is unsupported, yet
avidly used and traded by Thunderbird enthusiasts; it is better in that it comes and goes with an add-on, applies only
to mail windows, and can't load anything.

We would welcome a more narrowly scoped approach that gives add-ons a stable way to name and style account-related
parts of the window, for example:
- **A `theme`-like API for the panes** with a few properties (row background and text, per account) would be safer than
  free CSS, and wouldn't break when Thunderbird's markup changes.
- **Account colors as a feature of Thunderbird,** set in the account settings, would make add-ons like this one
  unnecessary. The theme API's `colors` could then refer to them.
- **Stable account attributes** in Thunderbird's own markup (see [dataAccountId](dataAccountId.md)), which themes and
  userChrome.css could use too.
