#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.
"""Cost in a large folder: displaying 20,000 messages and scrolling from top to bottom, with the add-on enabled and
disabled; and how many attributes the add-on writes meanwhile: at most one per row put on screen.

Usage: [TB_ARGS=-headless] python3 test/e2e/test_perf.py [marionette port] [messages]
"""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import ADDON_ID, bg, check, finish, script, start, stop, xpi  # noqa: E402

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 2875
COUNT = int(sys.argv[2]) if len(sys.argv) > 2 else 20000

MEASURE = """
  const folder = MailServices.folderLookup.getFolderForURL(arg.inbox);
  a3.displayFolder(folder.rootFolder.getChildNamed("Trash") ?? folder.rootFolder);
  await wait(500);
  Services.prefs.setIntPref("mail.threadpane.listview", 1);
  a3.threadPane.updateThreadView();

  let writes = 0;
  const counter = new a3.MutationObserver(records => (writes += records.length));
  counter.observe(a3.threadTree, { subtree: true, attributes: true, attributeFilter: ["data-account-id"] });

  let began = a3.performance.now();
  a3.displayFolder(folder);
  await nextFrame();
  const display = a3.performance.now() - began;

  // 300 jumps from top to bottom: each one shows rows of other messages, which have to be filled.
  const scroller = a3.threadTree;
  const frames = 300;
  const step = (scroller.scrollHeight - scroller.clientHeight) / frames;
  began = a3.performance.now();
  for (let i = 1; i <= frames; i++) {
    scroller.scrollTop = Math.round(i * step);
    await nextFrame();
  }
  const scroll = a3.performance.now() - began;
  counter.disconnect();
  return { display, scroll, frames, writes, rows: a3.gDBView.rowCount,
           shown: a3.threadTree.querySelectorAll("tr[data-properties]").length };
"""


def set_addon_enabled(m, enabled):
    m.js("""const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
            const addon = await AddonManager.getAddonByID(arguments[0]);
            await (arguments[1] ? addon.enable() : addon.disable());
            await new Promise(r => setTimeout(r, 1000));""", [ADDON_ID, enabled])


def main():
    m, _ = start(PORT, "perf")
    [big] = script(m, "seed-accounts.js", [{"name": "Big", "email": "me@big.example", "messages": COUNT}])
    m.send("Addon:Install", {"path": xpi(), "temporary": True})
    bg(m, "await browser.storage.local.set({colors: arg})", {big["accountId"]: "teal"})

    runs = {}
    for label, enabled in (("warm-up", True), ("disabled", False), ("enabled", True), ("disabled again", False),
                           ("enabled again", True)):
        set_addon_enabled(m, enabled)
        runs[label] = script(m, "in-3pane.js", MEASURE, {"inbox": big["inbox"]})
        r = runs[label]
        print(f"     {label:15} display {r['display']:7.1f} ms   scroll {r['scroll']:7.1f} ms over {r['frames']} frames"
              f"   attribute writes {r['writes']}   rows {r['rows']} (on screen {r['shown']})")

    on = min(runs["enabled"]["scroll"], runs["enabled again"]["scroll"])
    off = min(runs["disabled"]["scroll"], runs["disabled again"]["scroll"])
    check(runs["enabled"]["rows"] == COUNT, f"the folder has {COUNT} messages", runs["enabled"]["rows"])
    check(on <= off * 1.15 + 50, "scrolling through all messages costs at most 15% more with the add-on",
          f"{on:.0f} ms vs {off:.0f} ms")
    # Far jumps make the list create new row elements, and each new one needs the attribute once.
    r = runs["enabled"]
    rendered = (r["frames"] + 1) * r["shown"]
    check(r["writes"] <= rendered, "at most one attribute write per row put on screen, whatever the folder's size",
          f"{r['writes']} writes for {rendered} rows put on screen")
    stop(m, PORT)
    finish()


if __name__ == "__main__":
    main()
