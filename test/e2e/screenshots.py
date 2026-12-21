#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.
"""Takes the screenshots for the listing, in a scratch Thunderbird with invented accounts and mail: the main window in
the light and the dark theme, each with the message list as cards and as a table; compose windows in both themes; the
options. The server accepts images with a ratio of exactly 4:3, and scales them down to 2400x1800 at most.

Usage: [TB_ARGS=-headless] python3 test/e2e/screenshots.py [marionette port] [output dir]
"""
import base64, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import bg, check, finish, script, start, stop, wait_for, xpi  # noqa: E402

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 2879
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "submission", "screenshots"))
SIZE = (1600, 1200)
THEMES = {"light": "thunderbird-compact-light@mozilla.org", "dark": "thunderbird-compact-dark@mozilla.org"}

ACCOUNTS = [
    {"name": "Work", "email": "sam@northwind.example", "color": "blue", "messages": [
        {"from": "Priya Shah <priya@northwind.example>", "subject": "Q3 roadmap review moved to Thursday",
         "body": "Hi Sam,\n\nThe roadmap review is now on Thursday at 10:00.\n\nPriya", "hoursAgo": 1},
        {"from": "Build Server <ci@northwind.example>", "subject": "Nightly build passed", "body": "All green.",
         "hoursAgo": 5, "tags": ["$label1"], "read": True},
        {"from": "Marco Ruiz <marco@northwind.example>", "subject": "Slides for the customer visit",
         "body": "Attached are the slides.", "hoursAgo": 26, "read": True},
    ]},
    {"name": "Home", "email": "sam@homemail.example", "color": "green", "messages": [
        {"from": "Alex Kim <alex@homemail.example>", "subject": "Dinner on Saturday?",
         "body": "Are you free on Saturday? We could try the new place on Main Street.", "hoursAgo": 2},
        {"from": "City Library <notices@library.example>", "subject": "Your hold is ready for pickup",
         "body": "The book you reserved is ready.", "hoursAgo": 30,
         "tags": ["$label4"]},
    ]},
    {"name": "Choir", "email": "sam@choir.example", "color": "amber", "messages": [
        {"from": "Dana Lee <dana@choir.example>", "subject": "Rehearsal schedule for December",
         "body": "Rehearsals are on Tuesdays at 19:30.", "hoursAgo": 3},
        {"from": "Dana Lee <dana@choir.example>", "subject": "Concert tickets", "body": "Tickets are on sale.",
         "hoursAgo": 50, "tags": ["$label3"], "read": True},
    ]},
]

SHOW = """
  win.resizeTo(arg.width, arg.height);
  Services.prefs.setIntPref("mail.threadpane.listview", arg.table ? 1 : 0);
  a3.threadPane.updateThreadView();
  a3.folderPane.activeModes = ["smart", "all"];
  await wait(300);
  a3.displayFolder(SmartMailboxUtils.getSmartMailbox().getSmartFolder("Inbox"));
  await wait(500);
  a3.threadTree.selectedIndex = 0;
  await wait(1500);
"""

# PNG of a window other than the current one (compose, options), at the given size.
SNAPSHOT = """const [needle, width, height] = arguments;
const win = [...Services.wm.getEnumerator(null)].find(w => w.location.href.includes(needle)
  || w.document.querySelector("browser")?.currentURI?.spec.includes(needle));
win.resizeTo(width, height);
await new Promise(resolve => win.setTimeout(resolve, 1500));
const bitmap = await win.browsingContext.currentWindowGlobal.drawSnapshot(null, 1, "white", true);
const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
canvas.getContext("2d").drawImage(bitmap, 0, 0);
const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
let text = "";
for (const byte of bytes) text += String.fromCharCode(byte);
return [bitmap.width, bitmap.height, btoa(text)];"""


def save(name, data, width, height):
    check(width * 3 == height * 4, f"{name}: {width}x{height} is 4:3")
    with open(os.path.join(OUT, name + ".png"), "wb") as f:
        f.write(base64.b64decode(data))


def main_window_shot(m, name):
    data = m.send("WebDriver:TakeScreenshot", {"full": False})["value"]
    import struct
    width, height = struct.unpack(">II", base64.b64decode(data)[16:24])
    save(name, data, width, height)


def window_shot(m, name, needle):
    width, height, data = m.js(SNAPSHOT, [needle, SIZE[0] // 2, SIZE[1] // 2])
    save(name, data, width, height)


def use_theme(m, theme_id):
    m.js("""const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
            await (await AddonManager.getAddonByID(arguments[0])).enable();
            await new Promise(r => setTimeout(r, 800));""", [theme_id])


def main():
    os.makedirs(OUT, exist_ok=True)
    m, _ = start(PORT, "screenshots")
    seeded = script(m, "seed-accounts.js", [{k: a[k] for k in ("name", "email", "messages")} for a in ACCOUNTS])
    m.send("Addon:Install", {"path": xpi(), "temporary": True})
    bg(m, "await browser.storage.local.set({colors: arg})",
       {s["accountId"]: a["color"] for s, a in zip(seeded, ACCOUNTS)})
    # The main window's screenshot is taken at the device pixel ratio; the window is sized so it comes out 4:3.
    ratio = m.js("return Services.wm.getMostRecentWindow('mail:3pane').devicePixelRatio")
    width, height = int(SIZE[0] / ratio), int(SIZE[1] / ratio)

    n = 1
    for mode, theme_id in THEMES.items():
        use_theme(m, theme_id)
        for table in (False, True):
            script(m, "in-3pane.js", SHOW, {"table": table, "width": width, "height": height})
            main_window_shot(m, f"{n}-{mode}-{'table' if table else 'cards'}")
            n += 1
        script(m, "windows.js", "compose", seeded[0]["identityId"])
        wait_for(lambda: script(m, "windows.js", "state", "msgcompose"), what="compose window")
        window_shot(m, f"{n}-{mode}-compose", "messengercompose")
        n += 1
        script(m, "windows.js", "close", "msgcompose")

    use_theme(m, THEMES["light"])
    bg(m, "browser.windows.create({type: 'popup', url: '/ui/options/options.html'}); return 1")
    wait_for(lambda: m.js("return [...Services.wm.getEnumerator(null)].some(w => "
                          "w.document.querySelector('browser')?.currentURI?.spec.includes('options.html'))"),
             what="options window")
    window_shot(m, f"{n}-options", "options.html")
    stop(m, PORT)
    print("screenshots in " + OUT)
    finish()


if __name__ == "__main__":
    main()
