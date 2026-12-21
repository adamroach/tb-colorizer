# Driving a throwaway Thunderbird with Marionette

Tools in [marionette/](marionette/); they need only `python3` (no packages) and `nc`. Verified on TB 148.0.1, 153.9.0
ESR and 162.0 (macOS). The e2e tests (`test/e2e/lib.py`) wrap them; use them directly to debug or explore.

**Never use the user's real profile.** `start-tb.sh` creates a throwaway one; put it in the session scratchpad.

## Quick start
```sh
cd .context/marionette
TMPDIR=<scratch> TB_ARGS=-headless ./start-tb.sh 2829   # [port] [profile dir]; prints pid, profile, log
python3 -I mn.py --port 2829 js 'return Services.appinfo.version'
python3 -I mn.py --port 2829 jsfile seed-mail.js \
  '{"folders":["Archive"],"messages":[{"folder":"Inbox","raw":"From: A <a@x.com>\nSubject: hi\n\nbody\n"}]}'
python3 -I mn.py --port 2829 install /abs/path/dist/colorizer-<version>-tb.xpi   # temporary; prints the id
python3 -I mn.py --port 2829 jsfile bg-eval.js '"colorizer@roach.at"' '"return await browser.storage.local.get()"'
python3 -I mn.py --port 2829 screenshot /abs/out.png      # current window; then Read the PNG
python3 -I mn.py --port 2829 quit
```
Use a port other than 2828 if another session may be running Thunderbird. Each `mn.py` call opens a new session.

## The pieces
- **start-tb.sh**: writes `user.js`, then runs `thunderbird $TB_ARGS -profile <dir> -no-remote -marionette
  -remote-allow-system-access` (binary from `$TB`, default /Applications). 153+ also needs
  `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1` (the script sets it); without either, chrome context fails with "System access is
  required". Prefs: Marionette port; console to stdout, so add-on `console.log` and errors land in
  `<profile>/../tb-<port>.log` (grep it); `extensions.webextensions.remote=false` (`TB_EXT_REMOTE=true` for
  out-of-process, but then bg-eval.js can't reach the background); unsigned add-ons allowed; first-run, update and
  telemetry off. Thunderbird starts with no accounts; the main window still opens.
- **mn.py**: minimal Marionette client (length-prefixed JSON over TCP, `[0,id,cmd,params]` → `[1,id,error,result]`).
  Always chrome context; scripts are wrapped in an async function, so `await` works; `arguments[i]` are the JSON
  arguments; use `return`. As a library: `from mn import Marionette` (`.js()`, `.install()`, `.screenshot()`,
  `.send(cmd, params)`).
- **seed-mail.js**: creates Local Folders (`account1` in a fresh profile), folders and raw RFC 822 messages via
  `addMessage`. Pass messages without an mbox `From -` line (addMessage writes one; the script strips one). Returns
  folder URIs and counts. `test/e2e/seed-accounts.js` adds further local accounts with identities.
- **bg-eval.js**: runs an async function body in an add-on's background page with its `browser` APIs (`arg` holds
  the third argument; the result is JSON round-tripped). It evaluates in a `Cu.Sandbox` with the page as prototype,
  which the page CSP can't block. An MV3 event page may be suspended: on "no background view", trigger an event or
  reinstall.
- **window-shot.js**: PNG of a given window (compose, message window, dialog) via `drawSnapshot`; `mn.py screenshot`
  only captures the current window. `drawSnapshot` doesn't capture the message pane's content.
- **Reloading after a change**: `make build`, then `install` again with the same path replaces the temporary add-on.

## Chrome-context snippets
```js
const win = Services.wm.getMostRecentWindow("mail:3pane");
const a3 = win.document.getElementById("tabmail").currentAbout3Pane;   // folder pane + message list
a3.displayFolder(MailServices.folderLookup.getFolderForURL(uri));
a3.threadTree.selectedIndex = 0;                                       // wait ~500 ms after displayFolder
a3.messageBrowser.contentWindow;                                       // about:message (header, body)
WebExtensionPolicy.getByID(id).mozExtensionHostname;                   // moz-extension://<uuid>/
```
- With `extensions.webextensions.remote=false`, extension pages in about:addons (inline options) and content tabs get
  no WebExtension APIs; popup windows do. Open the options page with `windows.create({type: "popup"})`, and don't
  `await` it through bg-eval.
- On failure the e2e tests leave Thunderbird running; quit it with `mn.py --port N quit`.
