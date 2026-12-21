# Idea: "Follow account color" (Thunderbird 153+)

Not started. A 17th option per account that tints with the account's built-in color (Account Settings → color),
recomputed in CSS. As the default on install, the add-on would color every account with no setup.

## Shape
- **dataAccountId** also sets a custom property, e.g. `--data-account-color`, on every element it marks. Not
  `--account-color`: Thunderbird defines that on `:root` and uses it for its card indicator.
- **styles.js** emits, for accounts set to "follow", rules that keep only the hue and use fixed lightness and chroma per
  mode, with relative color syntax, e.g. `oklch(from var(--data-account-color) 0.96 0.03 h)` for the background and
  `oklch(from var(--data-account-color) 0.45 0.12 h)` for the text; other values inside the dark media query. oklch
  keeps contrast steadier across hues than hsl.
- **The color never reaches the add-on**: the Experiment writes it into the DOM, the CSS reads it, `setEnabled` returns
  nothing. Nothing new for the privacy policy.
- **Default:** an account with no entry in `colors` means "follow"; "none" becomes an explicit choice. The options page
  shows the derived swatch.

## Thunderbird facts (read in 148.0.1, 153.9.0 ESR and 162.0 sources)
- Color per account: `FolderTreeProperties.getColor(server.rootFolder.URI)` (148+; throws until
  `FolderTreeProperties.ready` resolves). Nothing is stored while the account has the default `#1373d9`.
- Changes: `server-color-changed` observer notification (148+).
- 153+: `AccountColorUtils` sets `--server-<serverKey>-color` on the root of about:3pane only; folder rows, cards and
  the account column use it on their indicator. Not in about:message, message or compose windows, so the Experiment
  must look the color up itself (or set `var(--server-…-color)` on rows inside about:3pane, which follows changes
  without an observer).

## Why 153+
153 is where Thunderbird itself shows account colors in the message list (card indicator, bug 1882368). Below that,
hide the option (`runtime.getBrowserInfo()`) and keep "none" as the default; minimum version stays 148.

## Cost
About 30 to 40 lines in dataAccountId (import and wait for `ready`, a lookup helper, the property in `mark()`, the
observer that re-marks on change), plus schema and docs. Per row: one lookup in a cache in memory.

## Open questions
- Default-color accounts have no stored color: tint them with the default blue, or leave them plain? Plain needs the
  Experiment to omit the property and the CSS to fall back, but a fallback can't drop a rule, and
  `oklch(from transparent …)` keeps alpha 0, which would make the text invisible. Simplest: the Experiment sets
  the property only for custom colors, and styles.js puts "follow" rules behind a selector the Experiment also
  sets (e.g. `[data-account-color]`).
- Contrast: check ≥ 4.5:1 (light) and ≥ 6:1 (dark) for every hue in a unit test, as for the palette.
- Hues of near-gray colors are unstable; chroma below a threshold could map to a neutral tint.
