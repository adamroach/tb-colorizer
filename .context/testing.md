# Testing

**Never use the real profile.** Everything here creates a throwaway one under `$E2E_DIR` (default
`$TMPDIR/colorizer-e2e`).

- `make` lists the shortcuts (headless unless `TB_ARGS=` is given).
- ATN validation: `make lint` (`tools/lint.mjs`): builds, then runs (1) Mozilla's addons-linter at the version
  thunderbird/addons-server's package.json pins (fetched each run, via npx), with ATN's flags (`--privileged` for
  Experiments) and its filter (drops PRIVILEGED_FEATURES_REQUIRED, MOZILLA_ADDONS_PERMISSION_REQUIRED); (2)
  `tools/atn_checks.py`: ATN's own manifest checks (files/utils.py parse_addon, e.g. strict_max_version for
  Experiments), its code downloaded from master and run with Django and the database stubbed (new add-on, every app
  version exists). Fails on errors only. Expected warnings: `accountsRead` permission, `accounts.*` unsupported
  (Firefox schemas).
- Unit: `npm test` (palette contrast, CSS generation, settings).
- E2E (python3, no packages): `python3 test/e2e/test_colors.py [port]`: folder pane, cards and table, Unified Inbox,
  message header, light and dark theme, compose window (identity change, theme switch), message window, markers in the
  first frame after folder changes, the two Experiments independent, disable/enable, restart (installed permanently,
  so it starts with Thunderbird). The restart check waits for the final color: rows fade in on 153 and 162.
- Performance: `python3 test/e2e/test_perf.py [port] [messages]`: 20,000 messages, display and 300 scroll jumps with
  the add-on on and off; attribute writes ≤ rows put on screen.
- Listing screenshots: `python3 test/e2e/screenshots.py [port] [dir]`: light and dark, cards and table, compose in
  both, options (4:3).
- Other versions: set `TB` to the binary, e.g. a copy of the app from download-installer.cdn.mozilla.net in the
  scratchpad. Use `ownerDocument.defaultView` in test code: chrome elements have no `ownerGlobal` since 153.
- `test/e2e/windows.js` opens compose and message windows from chrome (the add-on has no compose permission) and
  reads their marker and color.
- `test/e2e/in-3pane.js` runs code with `a3`, `wait`, `nextFrame`, `style`; `seed-accounts.js` adds local accounts with
  identities and mail.

`marionette/` holds the tools: `start-tb.sh [port] [profile]`, `mn.py --port N js|jsfile|install|screenshot|quit`,
`bg-eval.js`, `seed-mail.js`, `window-shot.js`. How they work: [marionette.md](marionette.md).
